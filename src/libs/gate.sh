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

# run_gates GATE... -- run each gate script under scripts/ concurrently, print
# each gate's output in argument order and return 1 if any gate failed.
run_gates() {
  local dir="$1" out_dir j rc=0
  shift
  local -a pids=()
  out_dir=$(mktemp -d "${TMPDIR:-/tmp}/gates.XXXXXX") || return 1
  trap 'rm -rf "$out_dir"' RETURN
  for gate in "$@"; do
    bash "$dir/$gate" > "$out_dir/g.${#pids[@]}" 2>&1 &
    pids+=("$!")
  done
  for (( j = 0; j < ${#pids[@]}; j++ )); do
    wait "${pids[$j]}" || rc=1
    cat "$out_dir/g.$j"
  done
  return "$rc"
}
