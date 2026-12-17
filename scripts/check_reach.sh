#!/usr/bin/env bash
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
