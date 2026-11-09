#!/usr/bin/env bash
# Tests for libs/package_all_branches.sh  --  one bundle per session branch
#
# A session that cuts several branches must hand each one to the host: the
# bundle carries the branch-point rule of package_branch.sh, so the host can
# apply the series onto the commit it already holds.

set -uo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/libs/test_common.sh"
test_setup
source "$TEST_DIR/libs/git_fixtures.sh"

# ===================================================================
# Every branch with commits after the host head gets its own bundle
# ===================================================================

# Given: two session branches, each one commit past the host head
# When:  package_all_branches runs
# Then:  two bundles, each with one patch and the same branch point
test_packages_each_session_branch() {
  local DIR="$FIXTURE_DIR/pab_each"
  local OUT="$FIXTURE_DIR/pab_each_out"
  mkdir -p "$OUT"
  make_sandbox_fixture "$DIR" > /dev/null
  local BASE
  BASE="$(get_init_sha "$DIR")"
  cat >> "$DIR/.git/SESSION_STATE" <<EOF
session_id=testpab
host_head_sha=$BASE
output_dir=$OUT
EOF

  git -C "$DIR" checkout -q -b one
  echo one > "$DIR/one.txt"
  git -C "$DIR" add .
  git -C "$DIR" commit -qm one
  git -C "$DIR" checkout -q main
  git -C "$DIR" checkout -q -b two
  echo two > "$DIR/two.txt"
  git -C "$DIR" add .
  git -C "$DIR" commit -qm two
  git -C "$DIR" checkout -q main

  bash "$REPO_ROOT/src/libs/package_all_branches.sh" --sandbox="$DIR" --to="$OUT" >/dev/null 2>&1

  local ok=true label dir
  for label in one two; do
    dir="$(find "$OUT/bundles" -mindepth 1 -maxdepth 1 -type d -name "*-${label}-testpab")"
    [[ -n "$dir" ]] || { ok=false; continue; }
    [[ -f "$dir/.branch-point" ]] && grep -q "^BRANCH_POINT=$BASE$" "$dir/.branch-point" || ok=false
    [[ "$(find "$dir/patches" -name '*.diff' | wc -l)" -eq 1 ]] || ok=false
  done
  [[ "$(find "$OUT/bundles" -mindepth 1 -maxdepth 1 -type d | wc -l)" -eq 2 ]] || ok=false

  if [[ "$ok" == true ]]; then
    pass "package_all_branches writes one bundle per session branch, each at the host head"
  else
    fail "package_all_branches did not write the two expected bundles"
  fi
}

# ===================================================================
# A branch with no commits after the host head is skipped
# ===================================================================

# Given: a branch sitting on the host head
# When:  package_all_branches runs
# Then:  no bundle for it, and the run reports the skip
test_skips_a_branch_with_nothing_to_send() {
  local DIR="$FIXTURE_DIR/pab_empty"
  local OUT="$FIXTURE_DIR/pab_empty_out"
  mkdir -p "$OUT"
  make_sandbox_fixture "$DIR" > /dev/null
  local BASE
  BASE="$(get_init_sha "$DIR")"
  cat >> "$DIR/.git/SESSION_STATE" <<EOF
session_id=testpab
host_head_sha=$BASE
output_dir=$OUT
EOF
  git -C "$DIR" branch empty

  local REPORT
  REPORT="$(bash "$REPO_ROOT/src/libs/package_all_branches.sh" --sandbox="$DIR" --to="$OUT" 2>&1)"

  if [[ ! -d "$OUT/bundles" ]] || [[ -z "$(find "$OUT/bundles" -mindepth 1 -maxdepth 1 -type d -name '*-empty-*')" ]]; then
    if [[ "$REPORT" == *"empty"*"no commits"* ]]; then
      pass "package_all_branches skips a branch with nothing after the host head"
    else
      fail "package_all_branches skipped the branch but did not report it"
    fi
  else
    fail "package_all_branches wrote a bundle for a branch with no commits"
  fi
}

run_test test_packages_each_session_branch
run_test test_skips_a_branch_with_nothing_to_send

test_done
