#!/usr/bin/env bash
# tests/knowledge/knowledge_pi_extensions_fresh_install.sh
# TEST_DEADLINE: 300
#
# Knowledge test: the shipped extensions load on a clean install of the pinned
# pi artifact, not only on the container's installed copy.
#
# The unit gate (`tests/test_pi_extensions.sh`) asks the installed pi. A bump,
# a lockfile change or a missing bundled dependency can break the image path
# while that copy still passes. This test installs the registry lock into a
# fresh directory, seeds a clean agent home, and runs the same loader helper
# plus one real RPC session.
#
# It needs npm and network, so it is a knowledge test and not part of
# make test. Run before accepting an extension change or a pi bump:
#   bash tests/knowledge/knowledge_pi_extensions_fresh_install.sh

set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_TOP="$(cd "$HERE/../.." && pwd)"
# shellcheck source=../libs/test_common.sh
source "$REPO_TOP/tests/libs/test_common.sh"

test_setup

PIN_FILE="$REPO_TOP/src/reasoning/registry/pi/package.json"
REGISTRY_DIR="$REPO_TOP/src/reasoning/registry/pi"
HELPER="$REPO_TOP/tests/libs/pi_extension_load.mjs"
AGENT_TEMPLATE="$REPO_TOP/src/reasoning/agent-runtime/pi/config/agent"
EXTENSION_NAMES=(model-failover model-refresh session-title task-queue)

# test_the_pinned_lock_loads_in_a_fresh_install
#   Stages: install the lock, assert the version, load every extension through
#   the helper, then start one RPC session with no model call. A failure names
#   the stage so a reader does not have to reproduce it.
test_the_pinned_lock_loads_in_a_fresh_install() {
  local pin work registry pi_root bin agent out rc name missing=()
  if ! command -v npm >/dev/null 2>&1; then
    skip "npm is unavailable: the pinned artifact cannot be installed"
  fi
  pin="$(node -p "require('$PIN_FILE').dependencies['@earendil-works/pi-coding-agent']")"
  work="$FIXTURE_ROOT/fresh"
  registry="$work/registry"
  mkdir -p "$registry"
  cp "$PIN_FILE" "$REGISTRY_DIR/package-lock.json" "$registry/"
  if ! (cd "$registry" && npm ci --omit=dev --no-audit --no-fund) >"$work/npm.log" 2>&1; then
    tail -n 20 "$work/npm.log" >&2
    fail "npm ci installs the pinned registry lock"
    return
  fi
  pi_root="$registry/node_modules/@earendil-works/pi-coding-agent"
  bin="$registry/node_modules/.bin/pi"
  if [[ ! -f "$pi_root/dist/index.js" || ! -x "$bin" ]]; then
    fail "the pinned install carries the pi package and binary"
    return
  fi
  if [[ "$("$bin" --version)" != "$pin" ]]; then
    fail "the fresh install reports the pinned version ($pin)"
    return
  fi

  agent="$work/agent"
  cp -a "$AGENT_TEMPLATE" "$agent"
  rm -f "$agent/extensions/model-refresh/cache.json"
  out="$(PI_OFFLINE=1 MODEL_REFRESH_CACHE="$work/cache.json" node "$HELPER" --pi-root "$pi_root" --agent-dir "$agent" 2>&1)"
  rc=$?
  if [[ "$rc" -ne 0 ]] || ! jq -e '.ok == true and (.errors | length) == 0 and ([.diagnostics[] | select(.type == "error")] | length) == 0' <<<"$out" >/dev/null; then
    printf '%s\n' "$out" >&2
    fail "every shipped extension loads on the fresh pinned install (helper rc=$rc)"
    return
  fi
  for name in "${EXTENSION_NAMES[@]}"; do
    if ! jq -e --arg n "$name" '.extensions[] | select(.path | contains("/extensions/" + $n + "/"))' <<<"$out" >/dev/null; then
      missing+=("$name")
    fi
  done
  if [[ ${#missing[@]} -gt 0 ]]; then
    fail "every shipped extension loaded on the fresh install (missing: ${missing[*]})"
    return
  fi

  printf '{"id":"req-1","type":"get_state"}\n' | \
    PI_OFFLINE=1 PI_CODING_AGENT_DIR="$agent" MODEL_REFRESH_CACHE="$work/cache.json" \
    "$bin" --mode rpc --no-session >"$work/rpc.out" 2>"$work/rpc.err"
  rc=$?
  if [[ "$rc" -ne 0 ]]; then
    cat "$work/rpc.err" >&2
    fail "a fresh RPC session starts (rc=$rc)"
    return
  fi
  if grep -qE 'Failed to load extension|Extension .* error' "$work/rpc.err"; then
    grep -E 'Failed to load extension|Extension .* error' "$work/rpc.err" >&2
    fail "a fresh RPC session reports no extension load error"
    return
  fi
  if ! grep -q '"command":"get_state"' "$work/rpc.out" || ! grep -q '"success":true' "$work/rpc.out"; then
    cat "$work/rpc.out" >&2
    fail "a fresh RPC session answers get_state successfully"
    return
  fi
  pass "the pinned lock installs, all four extensions load, and RPC starts (pi $pin)"
}

run_test test_the_pinned_lock_loads_in_a_fresh_install

test_done
