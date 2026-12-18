#!/usr/bin/env bash
# Usage: bash scripts/check_mutation_anchors.sh [--update]
#   --update  rewrite the baseline from the currently stale rows
#   MUTATIONS_CATALOG  overrides the default catalog path
# Exit:  0 = clean, 1 = a finding, 2 = the baseline is missing

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

( cd "$REPO_ROOT" && node scripts/lint/mutation-anchors.mjs "$@" )
