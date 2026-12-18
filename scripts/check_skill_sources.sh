#!/usr/bin/env bash
# Test seams: SKILL_SOURCE_ROOT points the tree at a fixture, and
# SKILL_SOURCE_STORE points the source store read elsewhere.
#
# Exit codes: 0 = clean, 1 = findings or the gate could not run. The finding
# count is printed, never encoded in the exit code.

set -uo pipefail

SECONDS=0

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCANNER="$REPO_ROOT/scripts/lint/skill_sources.mjs"

source "$REPO_ROOT/src/libs/gate.sh"
require_node "Skill source gate" "read the records" || exit 1
require_scanner "Skill source gate" "$SCANNER" "run" || exit 1

cd "$REPO_ROOT" || exit 1

node "$SCANNER" "$@"
rc=$?

if (( rc == 0 )); then
  echo "Clean (${SECONDS}s)"
else
  echo "Blocking gate: fix the findings above (see docs/adr/skill_source_catalog.md)." >&2
fi
exit "$rc"
