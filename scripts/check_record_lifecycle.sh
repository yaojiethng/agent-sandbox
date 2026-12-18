#!/usr/bin/env bash
# Test seam: RECORD_LIFECYCLE_SCAN_ROOT points the scan at a fixture root.
#
# Exit codes: 0 = no findings, 1 = findings or the gate could not run. The
# finding count is printed, never encoded in the exit code (see pattern p-14).

set -uo pipefail

SECONDS=0

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCAN_SCRIPT="$REPO_ROOT/scripts/lint/record-lifecycle.mjs"
SCAN_ROOT="${RECORD_LIFECYCLE_SCAN_ROOT:-$REPO_ROOT}"

source "$REPO_ROOT/src/libs/gate.sh"
require_node "Record lifecycle gate" "scan" || exit 1
require_scanner "Record lifecycle gate" "$SCAN_SCRIPT" "run" || exit 1

cd "$REPO_ROOT" || exit 1

node "$SCAN_SCRIPT" --root="$SCAN_ROOT"
rc=$?

if (( rc == 0 )); then
  echo "Clean (${SECONDS}s)"
fi
exit "$rc"
