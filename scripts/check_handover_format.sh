#!/usr/bin/env bash
# Test seam: HANDOVER_FORMAT_SCAN_ROOT points the scan at a fixture root, and
# HANDOVER_FORMAT_CUTOVER moves the cutover the default scan applies.
#
# Exit codes: 0 = no findings, 1 = findings or the gate could not run. The
# finding count is printed, never encoded in the exit code (see
# pattern p-14).

set -uo pipefail

SECONDS=0

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCAN_SCRIPT="$REPO_ROOT/scripts/lint/handover-format.mjs"
SCAN_ROOT="${HANDOVER_FORMAT_SCAN_ROOT:-$REPO_ROOT}"
CUTOVER="${HANDOVER_FORMAT_CUTOVER:-20261001}"
source "$REPO_ROOT/src/libs/gate.sh"
require_node "Handover format gate" "parse frontmatter" || exit 1
require_scanner "Handover format gate" "$SCAN_SCRIPT" "run" || exit 1

HANDOVER_ROOT="$(node "$REPO_ROOT/src/build/record-layout.mjs" path handover --root "$SCAN_ROOT")" || {
  echo "Handover format gate: record-layout.json does not declare the handover root." >&2
  exit 1
}

FILES=()
STAGED=0
while (( $# > 0 )); do
  case "$1" in
    --staged)
      STAGED=1
      while IFS= read -r -d '' file; do
        FILES+=("$file")
      done < <(git -C "$REPO_ROOT" diff --cached --name-only --diff-filter=ACMR -z -- "$HANDOVER_ROOT/*.md" ":(exclude)$HANDOVER_ROOT/archive/**")
      shift
      ;;
    *)
      FILES+=("$1")
      shift
      ;;
  esac
done

cd "$REPO_ROOT" || exit 1

if (( ${#FILES[@]} > 0 )); then
  if (( STAGED )); then
    node "$SCAN_SCRIPT" --root="$SCAN_ROOT" "${FILES[@]}"
  else
    node "$SCAN_SCRIPT" --root="$SCAN_ROOT" --force "${FILES[@]}"
  fi
  rc=$?
else
  node "$SCAN_SCRIPT" --root="$SCAN_ROOT" --cutover="$CUTOVER"
  rc=$?
fi

if (( rc == 0 )); then
  echo "Clean (${SECONDS}s)"
fi
exit "$rc"
