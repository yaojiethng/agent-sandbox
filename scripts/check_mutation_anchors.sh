#!/usr/bin/env bash
# Usage: bash scripts/check_mutation_anchors.sh [--update]
#   --update  rewrite the baseline from the currently stale rows
#   MUTATIONS_CATALOG  overrides the default catalog path
# Exit:  0 = clean, 1 = a finding, 2 = the baseline is missing

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCAN_SCRIPT="$REPO_ROOT/scripts/lint/mutation-anchors.mjs"

source "$REPO_ROOT/src/libs/gate.sh"
require_node "Mutation anchor gate" "scan the catalog" || exit 1
require_scanner "Mutation anchor gate" "$SCAN_SCRIPT" "scan the catalog" || exit 1

( cd "$REPO_ROOT" && node "$SCAN_SCRIPT" "$@" )
