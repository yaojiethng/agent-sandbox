#!/usr/bin/env bash
# scripts/check_mutation_anchors.sh
# Every mutation catalog row still anchors to text the tree holds.
#
# A row whose `old` text has moved out of its subject is stale: the runner
# reports it NO-OP only when the tier runs with MUTATION=1. This gate checks
# the anchor statically, so a code change that moves a line fails the lint
# umbrella and the agent that made the change repoints the row.
#
# Usage: bash scripts/check_mutation_anchors.sh [--update]
#   --update  rewrite the baseline from the currently stale rows
#   MUTATIONS_CATALOG  overrides the default catalog path
# Exit:  0 = clean, 1 = a finding, 2 = the baseline is missing

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

( cd "$REPO_ROOT" && node scripts/lint/mutation-anchors.mjs "$@" )
