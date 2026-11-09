#!/usr/bin/env bash
# Shared assertions for the tg-bridge harnesses. Sourced, not executed.
PASS=0
FAIL=0
ok() { PASS=$((PASS + 1)); printf 'ok   %s\n' "$1"; }
bad() { FAIL=$((FAIL + 1)); printf 'FAIL %s\n' "$1"; }
alive() { kill -0 "$1" 2>/dev/null; }
free_port() { printf '%s\n' "$((20000 + RANDOM % 20000))"; }
counts() { printf '%s %s\n' "$PASS" "$FAIL"; }
