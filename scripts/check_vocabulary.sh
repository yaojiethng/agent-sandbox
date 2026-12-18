#!/usr/bin/env bash
# Test seam: VOCABULARY_SCAN_ROOT points the scan at a fixture root that mirrors
# the repository layout, so the gate's branches run without touching the real
# tree.
#
# Exit codes: 0 = no findings, 1 = findings or the gate could not run. The
# finding count is printed, never encoded (bash-coding-conventions.md 3.2).

set -uo pipefail

SECONDS=0

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCAN_SCRIPT="$REPO_ROOT/scripts/lint/vocabulary.mjs"
SCAN_ROOT="${VOCABULARY_SCAN_ROOT:-$REPO_ROOT}"

source "$REPO_ROOT/src/libs/gate.sh"
require_node "Vocabulary gate" "scan" || exit 1
require_scanner "Vocabulary gate" "$SCAN_SCRIPT" "scan" || exit 1

node "$SCAN_SCRIPT" --root "$SCAN_ROOT"
rc=$?

if (( rc == 0 )); then
  echo "Clean (${SECONDS}s)"
fi
exit "$rc"
