#!/usr/bin/env bash

require_node() {
  local label="$1" what="$2"
  if ! command -v node >/dev/null 2>&1; then
    echo "$label: node is not on PATH; cannot $what." >&2
    return 1
  fi
}

require_scanner() {
  local label="$1" scanner="$2" what="$3"
  if [[ ! -f "$scanner" ]]; then
    echo "$label: $scanner is missing; cannot $what." >&2
    return 1
  fi
}
