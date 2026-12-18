#!/usr/bin/env bash
# A prompt whose frontmatter does not parse is dropped by pi at load time with no
# message in the session, so it simply never appears in the command list. That is
# why the parse is a gate rather than an authoring rule alone.
#
#
# Test seams: DOCUMENT_SHAPE_SCAN_ROOT points the tree scan at a fixture,
# DOCUMENT_SHAPE_MANIFEST_ROOT points the declaration read elsewhere, and
# DOCUMENT_SHAPE_SHIPPED_ROOTS names the shipping folders instead of deriving
# them, so the fail-closed branch is reachable.
#
# Options: none. Any argument reaches the scanner unchanged.
#
# Exit codes: 0 = no findings, 1 = findings or the gate could not run. The
# finding count is printed, never encoded in the exit code (see
# pattern p-14).

set -uo pipefail

SECONDS=0

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCAN_SCRIPT="$REPO_ROOT/scripts/lint/document-shape.mjs"
SCAN_ROOT="${DOCUMENT_SHAPE_SCAN_ROOT:-$REPO_ROOT}"

source "$REPO_ROOT/src/libs/gate.sh"
require_node "Document shape gate" "parse frontmatter" || exit 1
require_scanner "Document shape gate" "$SCAN_SCRIPT" "run" || exit 1

cd "$REPO_ROOT" || exit 1

DOCUMENT_SHAPE_SCAN_ROOT="$SCAN_ROOT" node "$SCAN_SCRIPT" "$@"
rc=$?

if (( rc == 0 )); then
  echo "Clean (${SECONDS}s)"
else
  printf '%s\n' 'Blocking gate: fix the findings above (see .agents/skills/instruction-authoring/references/skill-conventions.md and .agents/skills/project-documentation/SKILL.md).' >&2
fi
exit "$rc"
