#!/usr/bin/env bash
# Test seam: CONTAINER_INTERFACE_SCAN_ROOT points the scan at a fixture root
# that mirrors the repository layout, so the gate's branches run without
# touching the real tree.
#
# Exit codes: 0 = no findings, 1 = findings or the gate could not run. The
# finding count is printed, never encoded (pattern p-14).

set -uo pipefail

SECONDS=0

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCAN_MODULE="$REPO_ROOT/src/build/container-interface.mjs"
SCAN_ROOT="${CONTAINER_INTERFACE_SCAN_ROOT:-$REPO_ROOT}"
MANIFEST_REL="src/build/container-interface.json"

source "$REPO_ROOT/src/libs/gate.sh"
require_node "Container-layout gate" "read the manifest" || exit 1
require_scanner "Container-layout gate" "$SCAN_MODULE" "read the manifest" || exit 1

if [[ ! -f "$SCAN_ROOT/$MANIFEST_REL" ]]; then
  echo "Container-layout gate: $MANIFEST_REL is missing; the interface is undeclared." >&2
  exit 1
fi

findings="$(node "$SCAN_MODULE" check --root "$SCAN_ROOT")"
rc=$?
if (( rc == 0 )); then
  echo "Container-layout gate: clean; the manifest, the images and the mounts agree"
  echo "Clean (${SECONDS}s)"
  exit 0
fi

count="$(printf '%s\n' "$findings" | grep -c . || true)"
printf '%s\n' "$findings" >&2
echo "Container-layout gate: $count finding(s)" >&2
echo "Blocking gate: align $MANIFEST_REL with the provider dockerfiles, the compose overlays, the entrypoint and the settings record, or the other way round." >&2
exit 1
