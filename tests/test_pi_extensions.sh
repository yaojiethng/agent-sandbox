#!/usr/bin/env bash
# tests/test_pi_extensions.sh
# TEST_DEADLINE: 120
# Load gate for the shipped pi extensions
# (src/reasoning/agent-runtime/pi/config/agent/extensions/).
#
# The per-extension suites prove each module graph under jiti. This gate asks
# pi's real resource loader to load every extension in one agent home, so a
# factory throw, a rejected registration or a missing directory fails before
# acceptance. The fresh-install knowledge test runs the same helper against a
# clean install of the pinned lock.

source "$(dirname "${BASH_SOURCE[0]}")/libs/test_common.sh"

test_setup

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
EXT_DIR="$REPO_ROOT/src/reasoning/agent-runtime/pi/config/agent/extensions"
HELPER="$REPO_ROOT/tests/libs/pi_extension_load.mjs"
PIN_FILE="$REPO_ROOT/src/reasoning/registry/pi/package.json"
EXTENSION_NAMES=(model-failover model-refresh session-title task-queue)

# pi_package_root
#   The package root the `pi` on PATH belongs to, since a global install can be
#   hoisted outside /usr/local/lib/node_modules.
pi_package_root() {
  if [[ -n "${PI_PACKAGE_ROOT:-}" ]]; then
    printf '%s\n' "$PI_PACKAGE_ROOT"
    return
  fi
  local entry
  entry="$(readlink -f "$(command -v pi 2>/dev/null)" 2>/dev/null)" || return 1
  [[ -n "$entry" ]] || return 1
  printf '%s\n' "${entry%%/dist/*}"
}

# make_agent_home DIR
#   A seed with the shipped extensions and the minimum settings pi needs, so
#   the gate reads this repository's sources and nothing from the user's home.
make_agent_home() {
  local agent="$1"
  mkdir -p "$agent"
  cp -a "$EXT_DIR" "$agent/extensions"
  printf '{"lastChangelogVersion":"%s"}\n' "$(installed_pin)" > "$agent/settings.json"
}

installed_pin() {
  node -p "require('$PIN_FILE').dependencies['@earendil-works/pi-coding-agent']"
}

# assertion_ok OUTPUT
#   The helper's JSON contract: no loader errors and no runtime error
#   diagnostic.
assertion_ok() {
  jq -e '.ok == true and (.errors | length) == 0 and ([.diagnostics[] | select(.type == "error")] | length) == 0' <<<"$1" >/dev/null
}

test_every_shipped_extension_loads() {
  local root pin version fixture agent out rc name missing=()
  root="$(pi_package_root)" || true
  if [[ -z "$root" || ! -f "$root/dist/index.js" ]]; then
    skip "the pi installation is not resolvable from PATH"
  fi
  pin="$(installed_pin)"
  version="$(node -p "require('$root/package.json').version")"
  if [[ "$version" != "$pin" ]]; then
    fail "the installed pi is $version, the registry pin is $pin"
    return
  fi
  fixture="$(get_fixture_dir)"
  agent="$fixture/agent"
  make_agent_home "$agent"
  out="$(PI_OFFLINE=1 MODEL_REFRESH_CACHE="$fixture/cache.json" node "$HELPER" --pi-root "$root" --agent-dir "$agent" 2>&1)"
  rc=$?
  if [[ "$rc" -ne 0 ]] || ! assertion_ok "$out"; then
    printf '%s\n' "$out" >&2
    fail "every shipped extension loads through pi $version (helper rc=$rc)"
    return
  fi
  for name in "${EXTENSION_NAMES[@]}"; do
    if ! jq -e --arg n "$name" '.extensions[] | select(.path | contains("/extensions/" + $n + "/"))' <<<"$out" >/dev/null; then
      missing+=("$name")
    fi
  done
  if [[ ${#missing[@]} -gt 0 ]]; then
    fail "every shipped extension loaded (missing: ${missing[*]})"
    return
  fi
  pass "every shipped extension loads through pi $version (${#EXTENSION_NAMES[@]} extensions)"
}

test_the_load_gate_rejects_a_broken_extension() {
  local root fixture agent out rc
  root="$(pi_package_root)" || true
  if [[ -z "$root" || ! -f "$root/dist/index.js" ]]; then
    skip "the pi installation is not resolvable from PATH"
  fi
  fixture="$(get_fixture_dir)"
  agent="$fixture/agent"
  make_agent_home "$agent"
  mkdir -p "$agent/extensions/broken"
  cat > "$agent/extensions/broken/index.ts" <<'TS'
export default function broken(): void {
	throw new Error("broken by the load gate test");
}
TS
  out="$(PI_OFFLINE=1 MODEL_REFRESH_CACHE="$fixture/cache.json" node "$HELPER" --pi-root "$root" --agent-dir "$agent" 2>&1)"
  rc=$?
  if [[ "$rc" -eq 0 ]]; then
    fail "a throwing extension makes the load gate fail"
    return
  fi
  if ! grep -q "broken by the load gate test" <<<"$out"; then
    printf '%s\n' "$out" >&2
    fail "the load gate reports the throwing extension's message"
    return
  fi
  pass "the load gate rejects a throwing extension"
}

run_test test_every_shipped_extension_loads
run_test test_the_load_gate_rejects_a_broken_extension

test_done
