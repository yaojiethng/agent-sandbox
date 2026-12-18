#!/usr/bin/env bash
set -uo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCAN="$REPO_ROOT/scripts/lint/reach_gate.mjs"

source "$REPO_ROOT/src/libs/gate.sh"
require_node "Reach gate" "scan" || exit 1
require_scanner "Reach gate" "$SCAN" "run" || exit 1

exec node "$SCAN" "$@"
