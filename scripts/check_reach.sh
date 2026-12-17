#!/usr/bin/env bash
# scripts/check_reach.sh
# The reference gate: a reference resolves in every context its reader holds, the
# taxonomy's delivery routes equal the manifest's mounts, and the reach model's
# source agrees with the code and the rendered table.
#
# The model is `tests/model/reach/`: `model.md` states the laws, `findings.md` the
# closed finding set with a fixture and a mutation id per finding name. The rule, the
# route comparison, the model bindings and the report live in
# `scripts/lint/reach_gate.mjs`, so this script is the wrapper and nothing else.
# The Markdown gate's custom rule runs the same rule set, so an editor and this
# command give one answer.
#
# Test seam: --root, --manifest, --taxonomy, --model and --catalog point the scan
# at a fixture.
#
# Exit codes: 0 = no findings, 1 = findings or the gate could not run. The
# finding count is printed, never encoded in the exit code (see pattern p-14).

set -uo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCAN="$REPO_ROOT/scripts/lint/reach_gate.mjs"

if ! command -v node >/dev/null 2>&1; then
  echo "Reach gate: node is not on PATH; cannot scan." >&2
  exit 1
fi

if [[ ! -f "$SCAN" ]]; then
  echo "Reach gate: $SCAN is missing; cannot run." >&2
  exit 1
fi

exec node "$SCAN" "$@"
