#!/usr/bin/env bash
# Test seam: BUILD_CONTEXT_SCAN_ROOT points the scan at a fixture root.
#
# Exit codes: 0 = clean, 1 = findings or the gate could not run.

set -uo pipefail

SECONDS=0

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCAN_MODULE="$REPO_ROOT/src/build/build-context.mjs"
SCAN_ROOT="${BUILD_CONTEXT_SCAN_ROOT:-$REPO_ROOT}"

source "$REPO_ROOT/src/libs/gate.sh"
require_node "Build-context gate" "read the manifest" || exit 1
require_scanner "Build-context gate" "$SCAN_MODULE" "read the manifest" || exit 1

out="$(node "$SCAN_MODULE" check --root "$SCAN_ROOT")"
rc=$?
printf '%s\n' "$out"
if (( rc == 0 )); then
  echo "Build-context gate: clean; the context is the declared inputs"
  echo "Clean (${SECONDS}s)"
else
  echo "Build-context gate: the context and the declared inputs disagree"
  echo "Findings (${SECONDS}s)"
fi
exit "$rc"
