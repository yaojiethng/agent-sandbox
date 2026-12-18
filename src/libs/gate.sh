#!/usr/bin/env bash
# libs/gate.sh
# Shared guard for the check_*.sh gate wrappers: the runtime each wrapper
# needs is present, and the scanner it runs exists.

# require_node LABEL WHAT  --  return 1 and say so when node is not on PATH.
require_node() {
  local label="$1" what="$2"
  if ! command -v node >/dev/null 2>&1; then
    echo "$label: node is not on PATH; cannot $what." >&2
    return 1
  fi
}

# require_scanner LABEL SCANNER WHAT  --  return 1 and say so when SCANNER is absent.
require_scanner() {
  local label="$1" scanner="$2" what="$3"
  if [[ ! -f "$scanner" ]]; then
    echo "$label: $scanner is missing; cannot $what." >&2
    return 1
  fi
}

# gate_clean  --  print the wrapper's clean summary line.
gate_clean() {
  echo "Clean (${SECONDS}s)"
}
