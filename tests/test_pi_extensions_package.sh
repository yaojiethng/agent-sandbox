#!/usr/bin/env bash
# tests/test_pi_extensions_package.sh
# TEST_DEADLINE: 180
# Isolated package test for the shipped pi extensions.
#
# The load gate reads the source package. This test proves the package as a
# packed artifact: it runs `npm pack`, installs the tarball into a clean prefix
# with the host packages left as peer dependencies, copies the installed package
# into a clean agent home, and loads it through pi. A file missing from the
# tarball, a bad `pi.extensions` path or a broken extension fails here.

set -uo pipefail

source "$(dirname "${BASH_SOURCE[0]}")/libs/test_common.sh"

test_setup

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PACKAGE="$REPO_ROOT/src/reasoning/agent-runtime/pi/config/agent/extensions/pi-extensions"
GATE="$REPO_ROOT/src/libs/pi_extension_gate.mjs"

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

test_the_packed_package_installs_and_loads() {
  local root fixture tarball install name agent out rc
  if ! command -v npm >/dev/null 2>&1; then
    fail "npm is unavailable; the package cannot be packed"
    return
  fi
  root="$(pi_package_root)" || true
  if [[ -z "$root" || ! -f "$root/dist/core/agent-session-services.js" ]]; then
    fail "the pi installation is not resolvable; set PI_PACKAGE_ROOT"
    return
  fi
  fixture="$(get_fixture_dir)"
  if ! (cd "$PACKAGE" && npm pack --silent --pack-destination "$fixture" >"$fixture/pack.log" 2>&1); then
    cat "$fixture/pack.log" >&2
    fail "npm pack produces the extension package"
    return
  fi
  tarball="$(find "$fixture" -maxdepth 1 -name '*.tgz' -print -quit)"
  if [[ -z "$tarball" ]]; then
    fail "npm pack reports a tarball"
    return
  fi
  install="$fixture/install"
  if ! npm install --prefix "$install" --no-audit --no-fund --ignore-scripts --legacy-peer-deps "$tarball" >"$fixture/install.log" 2>&1; then
    tail -n 20 "$fixture/install.log" >&2
    fail "the packed package installs into a clean prefix"
    return
  fi
  name="$(node -p "require('$PACKAGE/package.json').name")"
  if [[ ! -d "$install/node_modules/$name" ]]; then
    fail "the installed package is present at node_modules/$name"
    return
  fi
  agent="$fixture/agent"
  mkdir -p "$agent/extensions"
  cp -a "$install/node_modules/$name" "$agent/extensions/pi-extensions"
  printf '{"lastChangelogVersion":"test"}\n' > "$agent/settings.json"
  out="$(PI_OFFLINE=1 node "$GATE" --pi-root "$root" --agent-dir "$agent" 2>&1)"
  rc=$?
  if [[ "$rc" -ne 0 ]] || ! jq -e '.ok == true' <<<"$out" >/dev/null; then
    printf '%s\n' "$out" >&2
    fail "the packed package loads through pi (rc=$rc)"
    return
  fi
  pass "the packed package installs and loads ($(jq -r '.declared | length' <<<"$out") extensions)"
}

run_test test_the_packed_package_installs_and_loads

test_done
