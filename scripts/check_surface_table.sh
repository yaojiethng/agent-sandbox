#!/usr/bin/env bash
# Test seam: SURFACE_TABLE_SCAN_ROOT points the scan at a fixture root that
# mirrors the repository layout.
#
# Exit codes: 0 = no findings, 1 = findings or the gate could not run. The
# finding count is printed, never encoded (pattern p-14).

set -uo pipefail

SECONDS=0

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCAN_MODULE="$REPO_ROOT/src/build/surface_table.mjs"
SCAN_ROOT="${SURFACE_TABLE_SCAN_ROOT:-$REPO_ROOT}"

source "$REPO_ROOT/src/libs/gate.sh"
require_node "Surface-table gate" "render the table" || exit 1
require_scanner "Surface-table gate" "$SCAN_MODULE" "render the table" || exit 1

findings="$(node "$SCAN_MODULE" check --root "$SCAN_ROOT")"
rc=$?
if (( rc == 0 )); then
  echo "Surface-table gate: clean; the reference documents cite the manifest's table"
  echo "Clean (${SECONDS}s)"
  exit 0
fi

count="$(printf '%s\n' "$findings" | grep -c . || true)"
printf '%s\n' "$findings" >&2
echo "Surface-table gate: $count finding(s)" >&2
echo "Blocking gate: cite the generated block, or run node src/build/surface_table.mjs write, rather than restating the mapping." >&2
exit 1
