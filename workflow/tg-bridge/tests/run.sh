#!/usr/bin/env bash
# Runs the tg-bridge harnesses and prints the suite's UNIT line.
#
#   run.sh          both implementations
#   run.sh v1       the shell harness against code/v1
#   run.sh v2       the node:test harness against code/v2
#
# The two implementations share the state directory, the request directory and
# the reload contract; each harness proves it against its own entrypoint.
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
IMPL="${1:-both}"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
PASS=0
FAIL=0

count() { # count <file>
  if [[ -f "$1" ]]; then
    local p f
    read -r p f < "$1"
    PASS=$((PASS + p))
    FAIL=$((FAIL + f))
  else
    FAIL=$((FAIL + 1))
  fi
}

run_v1() {
  local name
  for name in lock channel reload; do
    bash "$HERE/$name-test.sh" "$WORK/v1-$name.counts" >/dev/null 2>&1 || true
    count "$WORK/v1-$name.counts"
  done
}

run_v2() {
  local name counts_var
  # Effect is the one package the TypeScript door imports. The tests import it
  # directly, so a missing install is reported once with its command rather
  # than as an ERR_MODULE_NOT_FOUND for every case.
  local root
  root="$(cd "$HERE/../../.." && pwd)"
  if [[ ! -d "$root/node_modules/effect" ]]; then
    printf 'Error: effect is not installed. Run: npm ci (at %s)\n' "$root" >&2
    FAIL=$((FAIL + 1))
    return
  fi
  for name in lock channel reload load-check; do
    counts_var="$(printf '%s' "$name" | tr '[:lower:]-' '[:upper:]_')_COUNTS"
    env "$counts_var=$WORK/v2-$name.counts" env -u NODE_TEST_CONTEXT \
      node --test "$HERE/$name.test.ts" > "$WORK/v2-$name.out" 2>&1 || true
    if [[ ! -f "$WORK/v2-$name.counts" ]]; then
      cat "$WORK/v2-$name.out"
    fi
    count "$WORK/v2-$name.counts"
  done
}

case "$IMPL" in
  v1) run_v1 ;;
  v2) run_v2 ;;
  both) run_v1; run_v2 ;;
  *)
    printf 'usage: %s [v1|v2|both]\n' "$0" >&2
    exit 2
    ;;
esac

printf 'Results: %s passed, %s failed, 0 skipped\n' "$PASS" "$FAIL"
printf 'UNIT: pass=%s fail=%s skip=0\n' "$PASS" "$FAIL"
[[ "$FAIL" -eq 0 ]]
