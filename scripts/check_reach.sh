#!/usr/bin/env bash
# Usage: bash scripts/check_reach.sh [--root DIR] [--scope tree|change] [--base REV]
#   --scope change   report only findings an input the check reads makes reportable
#   --base REV       the revision the change set starts from (default HEAD)
#   --manifest FILE  the manifest override; --taxonomy FILE the taxonomy override
#   --model DIR      the model directory override; --catalog FILE the catalog override
# Exit:  0 = clean, 1 = a finding

set -uo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCAN="$REPO_ROOT/scripts/lint/reach_gate.mjs"

source "$REPO_ROOT/src/libs/gate.sh"
require_node "Reach gate" "scan" || exit 1
require_scanner "Reach gate" "$SCAN" "run" || exit 1

exec node "$SCAN" "$@"
