#!/usr/bin/env bash
# Runs the tg-bridge harnesses and prints the suite's UNIT line.
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
PASS=0
FAIL=0
for name in lock channel reload; do
  bash "$HERE/$name-test.sh" "$WORK/$name.counts" || true
  if [[ -f "$WORK/$name.counts" ]]; then
    read -r p f < "$WORK/$name.counts"
    PASS=$((PASS + p))
    FAIL=$((FAIL + f))
  else
    FAIL=$((FAIL + 1))
  fi
done
printf 'Results: %s passed, %s failed, 0 skipped\n' "$PASS" "$FAIL"
printf 'UNIT: pass=%s fail=%s skip=0\n' "$PASS" "$FAIL"
[[ "$FAIL" -eq 0 ]]
