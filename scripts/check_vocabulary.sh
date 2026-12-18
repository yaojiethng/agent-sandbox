#!/usr/bin/env bash
# scripts/check_vocabulary.sh
# Holds the shipping instruction surfaces to the reserved vocabulary.
#
# Two bans, each an entry in docs/reference/terminology.md.
#
# `thing` names no referent, so nothing in the sentence can be checked against it:
# write the artifact the sentence means (the file, the value, the clause, the
# record). The entry's own heading is the one line that states the word, and the
# gate skips that line.
#
# The two container layers name themselves: `capability layer` and
# `reasoning layer`. The pattern fails the qualifiers that stand for the other
# senses, per the reserved-terms table in
# docs/adr/coding_agent_project_bindings.md and the model in
# docs/adr/container_execution_model.md: instruction roots use "surface",
# `AGENTS.md` scope names the file, record dependency uses "class" or "record",
# agent nesting uses "levels", and Docker build keeps Docker's own term.
#
# The subject set is derived from the manifest rather than listed: the shipping
# instruction surfaces are the `image` rows whose destination is the workflow
# agent tree or the shipped docs. A surface added to the manifest is scanned
# without editing this script, so a hand-listed root cannot go stale.
#
# The scanner is scripts/lint/vocabulary.mjs.
#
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

if ! command -v node >/dev/null 2>&1; then
  echo "Vocabulary gate: node is not on PATH; cannot scan." >&2
  exit 1
fi

node "$SCAN_SCRIPT" --root "$SCAN_ROOT"
rc=$?

if (( rc == 0 )); then
  echo "Clean (${SECONDS}s)"
fi
exit "$rc"
