#!/usr/bin/env bash
# shellcheck disable=SC2254  # INCLUDE and EXCLUDE are globs; quoting makes them literals
# libs/package_all_branches.sh
#
# Package every local branch that carries commits the host does not have, one
# bundle per branch. The branch point is git merge-base <host_head> <branch>,
# the same rule package_branch.sh uses, so each series applies onto a commit the
# host already holds.
#
# A branch with no commits after that point is skipped: it has nothing to send.
# The `backup/` refs are skipped by default, because a backup is a local safety
# net rather than a deliverable.
#
# Usage (library):
#   package_all_branches SANDBOX_DIR OUTPUT_DIR [NO_RENAMES] [DRY_RUN] [INCLUDE] [EXCLUDE] [ALL]
#
# Usage (direct):
#   package_all_branches.sh [--sandbox=<dir>] [--to=<dir>]
#                           [--include=<glob>] [--exclude=<glob>]
#                           [--no-renames] [--dry-run] [--all]
#
# Each bundle is written under <to>/bundles/<time>-<branch>-<session>/, the
# layout package_branch.sh produces: numbered diffs with messages, the
# all-changes diff and the changed files.

_self_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$_self_dir/package_branch.sh"

# branch_label BRANCH -- the bundle label and the draft-branch summary. Slashes
# and dots cannot appear in a ref, so they become underscores.
branch_label() {
  printf '%s' "$1" | sed -e 's#[/.]#_#g' -e 's/[^a-zA-Z0-9_]/_/g'
}

package_all_branches() {
  local SANDBOX_DIR="${1:-}"
  local OUTPUT_DIR="${2:-}"
  local NO_RENAMES="${3:-false}"
  local DRY_RUN="${4:-false}"
  local INCLUDE="${5:-*}"
  local EXCLUDE="${6:-backup/*}"
  local ALL="${7:-false}"

  if [[ -z "$SANDBOX_DIR" || -z "$OUTPUT_DIR" ]]; then
    printf 'package_all_branches: SANDBOX_DIR and OUTPUT_DIR are required\n' >&2
    return 1
  fi
  if [[ ! -d "$SANDBOX_DIR/.git" ]]; then
    printf 'package_all_branches: not a git repository: %s\n' "$SANDBOX_DIR" >&2
    return 1
  fi

  local SESSION_ID HOST_HEAD INIT SESSION_TS SESSION_EPOCH
  SESSION_ID="$(session_state_read "$SANDBOX_DIR" session_id 2>/dev/null || true)"
  INIT="$(session_state_read "$SANDBOX_DIR" init_sha 2>/dev/null || true)"
  HOST_HEAD="$(session_state_read "$SANDBOX_DIR" host_head_sha 2>/dev/null || true)"
  SESSION_TS="$(session_state_read "$SANDBOX_DIR" session_ts 2>/dev/null || true)"
  SESSION_EPOCH=""
  if [[ "$SESSION_TS" =~ ^[0-9]{8}-[0-9]{6}$ ]]; then
    SESSION_EPOCH="$(date -u -d "${SESSION_TS:0:4}-${SESSION_TS:4:2}-${SESSION_TS:6:2} ${SESSION_TS:9:2}:${SESSION_TS:11:2}:${SESSION_TS:13:2}" +%s 2>/dev/null || true)"
  fi
  [[ -n "$HOST_HEAD" ]] || HOST_HEAD="$INIT"
  if [[ -z "$SESSION_ID" || -z "$HOST_HEAD" ]]; then
    printf 'package_all_branches: SESSION_STATE needs session_id and host_head_sha in %s/.git\n' "$SANDBOX_DIR" >&2
    return 1
  fi

  local WORK
  WORK="$(mktemp -d "${TMPDIR:-/tmp}/package-all-branches.XXXXXX")" || return 1
  # The trap outlives this function's locals, so it reads a global by name.
  PACKAGE_ALL_WORK="$WORK"
  trap 'rm -rf "$PACKAGE_ALL_WORK"' EXIT

  # A clone, not a worktree: package_branch.sh checks for a .git directory, and
  # a detached checkout per branch keeps the live tree out of it. --shared keeps
  # the object store in the source repository.
  git clone -q --shared --no-checkout "$SANDBOX_DIR" "$WORK/repo" || return 1
  cp "$SANDBOX_DIR/.git/SESSION_STATE" "$WORK/repo/.git/SESSION_STATE" 2>/dev/null || true

  local failed=0 branch base count label out sha created
  printf '%-30s %-10s %-8s %s\n' "branch" "base" "commits" "bundle"
  while IFS= read -r branch; do
    if [[ -n "$EXCLUDE" ]]; then
      case "$branch" in
        $EXCLUDE) printf '%-30s %s\n' "$branch" "skipped (excluded)"; continue ;;
      esac
    fi
    case "$branch" in
      $INCLUDE) ;;
      *) continue ;;
    esac

    # A branch the session created carries a reflog whose oldest entry is at or
    # after the session start. A branch that predates the session has an older
    # reflog or none, and the host already holds it.
    if [[ "$ALL" != "true" && -n "$SESSION_EPOCH" ]]; then
      created="$(git -C "$SANDBOX_DIR" reflog show --date=unix --format='%ct' "$branch" 2>/dev/null | tail -1)"
      if [[ -z "$created" ]] || (( created < SESSION_EPOCH - 300 )); then
        printf '%-30s %s\n' "$branch" "skipped (pre-existing)"
        continue
      fi
    fi

    if ! base="$(git -C "$SANDBOX_DIR" merge-base "$HOST_HEAD" "$branch" 2>/dev/null)" || [[ -z "$base" ]]; then
      printf '%-30s %s\n' "$branch" "skipped (no common commit with the host)"
      continue
    fi
    count="$(git -C "$SANDBOX_DIR" rev-list --count "$base..$branch" 2>/dev/null || printf '0')"
    if (( count == 0 )); then
      printf '%-30s %s\n' "$branch" "skipped (no commits after $(git -C "$SANDBOX_DIR" rev-parse --short "$base"))"
      continue
    fi

    label="$(branch_label "$branch")"
    out="$(export_path "$OUTPUT_DIR" "bundles" "$SESSION_ID" "$label")" || return 1
    if [[ "$DRY_RUN" == "true" ]]; then
      printf '%-30s %-10s %-8s %s\n' "$branch" "$(git -C "$SANDBOX_DIR" rev-parse --short "$base")" "$count" "would write $out"
      continue
    fi

    sha="$(git -C "$SANDBOX_DIR" rev-parse "$branch")"
    if ! git -C "$WORK/repo" checkout -q -f "$sha"; then
      printf 'package_all_branches: could not check out %s\n' "$branch" >&2
      failed=1
      continue
    fi
    if ! package_branch "$WORK/repo" "$out" "$NO_RENAMES" "$base" >/dev/null; then
      printf 'package_all_branches: packaging %s failed\n' "$branch" >&2
      failed=1
      continue
    fi
    printf '%-30s %-10s %-8s %s\n' "$branch" "$(git -C "$SANDBOX_DIR" rev-parse --short "$base")" "$count" "$out"
  done < <(git -C "$SANDBOX_DIR" for-each-ref --format='%(refname:short)' refs/heads | sort)

  return "$failed"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  set -uo pipefail
  SANDBOX_DIR="${HOME}/sandbox"
  TO_ARG=""
  INCLUDE_ARG="*"
  EXCLUDE_ARG="backup/*"
  NO_RENAMES_ARG=false
  DRY_RUN_ARG=false
  ALL_ARG=false

  for arg in "$@"; do
    case "$arg" in
      --sandbox=*) SANDBOX_DIR="${arg#*=}" ;;
      --to=*) TO_ARG="${arg#*=}" ;;
      --include=*) INCLUDE_ARG="${arg#*=}" ;;
      --exclude=*) EXCLUDE_ARG="${arg#*=}" ;;
      --no-renames) NO_RENAMES_ARG=true ;;
      --dry-run) DRY_RUN_ARG=true ;;
      --all) ALL_ARG=true ;;
      -h|--help)
        sed -n '2,/^$/p' "${BASH_SOURCE[0]}" | sed '$d'
        exit 0
        ;;
      *)
        printf 'package_all_branches: unknown argument: %s\n' "$arg" >&2
        exit 2
        ;;
    esac
  done

  if [[ -z "$TO_ARG" ]]; then
    TO_ARG="$(session_state_read "$SANDBOX_DIR" output_dir 2>/dev/null || true)"
  fi
  [[ -n "$TO_ARG" ]] || TO_ARG="${HOME}/workspace/output"
  package_all_branches "$SANDBOX_DIR" "$TO_ARG" "$NO_RENAMES_ARG" "$DRY_RUN_ARG" "$INCLUDE_ARG" "$EXCLUDE_ARG" "$ALL_ARG"
  exit $?
fi
