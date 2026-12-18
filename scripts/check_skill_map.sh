#!/usr/bin/env bash
# Test seam: SKILL_MAP_SCAN_ROOT points the scan at a fixture root.
#
# Exit codes: 0 = no hard finding, 1 = a hard finding or the gate could not run.
# Warnings are printed and do not fail the gate.

set -uo pipefail

SECONDS=0

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCANNER="$REPO_ROOT/scripts/skill_map.mjs"
SCAN_ROOT="${SKILL_MAP_SCAN_ROOT:-$REPO_ROOT}"

source "$REPO_ROOT/src/libs/gate.sh"
require_node "Skill layer gate" "read the layers" || exit 1
require_scanner "Skill layer gate" "$SCANNER" "run" || exit 1

node "$SCANNER" --root "$SCAN_ROOT"
rc=$?

if (( rc == 0 )); then
  echo "Clean (${SECONDS}s)"
else
  echo "Blocking gate: fix the findings above (see docs/adr/skill_layer_resolution.md)." >&2
fi
exit "$rc"
