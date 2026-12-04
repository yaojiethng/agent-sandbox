#!/usr/bin/env bash
# tests/test_pi_extensions.sh
# TEST_DEADLINE: 120
# Load gate for the shipped pi extension package
# (src/reasoning/agent-runtime/pi/config/agent/extensions/pi-extensions).
#
# The package declares its extensions under `pi.extensions`; pi silently
# ignores a declared path that names nothing. This gate loads the package
# through pi's real resource loader and holds the declaration, the present
# directories and the loaded set equal. It also carries the negative controls:
# a throwing extension, a missing path, an unlisted extension, an unpackaged
# directory, an empty manifest and a duplicate path.

set -uo pipefail

source "$(dirname "${BASH_SOURCE[0]}")/libs/test_common.sh"

test_setup

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
AGENT_TEMPLATE="$REPO_ROOT/src/reasoning/agent-runtime/pi/config/agent"
GATE="$REPO_ROOT/src/libs/pi_extension_gate.mjs"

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
#   A seed with the shipped package and the minimum settings pi needs, so the
#   gate reads this repository's sources and nothing from the user's home.
make_agent_home() {
  local agent="$1"
  mkdir -p "$agent"
  cp -a "$AGENT_TEMPLATE/." "$agent/"
  printf '{"lastChangelogVersion":"test"}\n' > "$agent/settings.json"
}

# mutate_manifest DIR JQ_FILTER
#   Edits the seeded package manifest in place.
mutate_manifest() {
  local agent="$1" filter="$2" tmp
  tmp="$(mktemp)"
  jq "$filter" "$agent/extensions/pi-extensions/package.json" > "$tmp"
  mv "$tmp" "$agent/extensions/pi-extensions/package.json"
}

# run_gate PI_ROOT AGENT_DIR
run_gate() {
  PI_OFFLINE=1 node "$GATE" --pi-root "$1" --agent-dir "$2"
}

test_every_declared_extension_loads() {
  local root version fixture agent out rc count
  root="$(pi_package_root)" || true
  if [[ -z "$root" || ! -f "$root/dist/core/agent-session-services.js" ]]; then
    fail "the pi installation is not resolvable; set PI_PACKAGE_ROOT"
    return
  fi
  version="$(node -p "require('$root/package.json').version")"
  fixture="$(get_fixture_dir)"
  agent="$fixture/agent"
  make_agent_home "$agent"
  out="$(run_gate "$root" "$agent" 2>&1)"
  rc=$?
  if [[ "$rc" -ne 0 ]] || ! jq -e '.ok == true' <<<"$out" >/dev/null; then
    printf '%s\n' "$out" >&2
    fail "every extension declared by the package loads through pi $version (rc=$rc)"
    return
  fi
  count="$(jq -r '.declared | length' <<<"$out")"
  pass "every extension declared by the package loads through pi $version ($count extensions)"
}

test_the_gate_rejects_a_throwing_extension() {
  local root fixture agent out rc
  root="$(pi_package_root)" || true
  fixture="$(get_fixture_dir)"
  agent="$fixture/agent"
  make_agent_home "$agent"
  mkdir -p "$agent/extensions/pi-extensions/extensions/broken"
  cat > "$agent/extensions/pi-extensions/extensions/broken/index.ts" <<'TS'
export default function broken(): void {
	throw new Error("broken by the extension gate");
}
TS
  mutate_manifest "$agent" '.pi.extensions += ["./extensions/broken"]'
  out="$(run_gate "$root" "$agent" 2>&1)"
  rc=$?
  if [[ "$rc" -eq 0 ]]; then
    fail "a throwing extension makes the gate fail"
    return
  fi
  if ! jq -e '.errors | map(.message) | join(" ") | contains("broken by the extension gate")' <<<"$out" >/dev/null 2>&1; then
    printf '%s\n' "$out" >&2
    fail "the gate reports the throwing extension's message"
    return
  fi
  pass "the gate rejects a throwing extension"
}

test_the_gate_rejects_a_missing_declared_path() {
  local root fixture agent out rc
  root="$(pi_package_root)" || true
  fixture="$(get_fixture_dir)"
  agent="$fixture/agent"
  make_agent_home "$agent"
  mutate_manifest "$agent" '.pi.extensions += ["./extensions/absent"]'
  out="$(run_gate "$root" "$agent" 2>&1)"
  rc=$?
  if [[ "$rc" -eq 0 ]]; then
    fail "a declared path that names nothing makes the gate fail"
    return
  fi
  if ! jq -e '.missingFiles | map(.path) | index("extensions/pi-extensions/extensions/absent")' <<<"$out" >/dev/null 2>&1; then
    printf '%s\n' "$out" >&2
    fail "the gate names the missing declared path"
    return
  fi
  pass "the gate rejects a missing declared path"
}

test_the_gate_rejects_an_unlisted_extension() {
  local root fixture agent out rc
  root="$(pi_package_root)" || true
  fixture="$(get_fixture_dir)"
  agent="$fixture/agent"
  make_agent_home "$agent"
  mkdir -p "$agent/extensions/pi-extensions/extensions/stray"
  printf 'export default function stray(): void {}\n' > "$agent/extensions/pi-extensions/extensions/stray/index.ts"
  out="$(run_gate "$root" "$agent" 2>&1)"
  rc=$?
  if [[ "$rc" -eq 0 ]]; then
    fail "an extension directory the package does not declare makes the gate fail"
    return
  fi
  if ! jq -e '.unlisted | index("extensions/pi-extensions/extensions/stray")' <<<"$out" >/dev/null 2>&1; then
    printf '%s\n' "$out" >&2
    fail "the gate names the unlisted extension directory"
    return
  fi
  pass "the gate rejects an unlisted extension"
}

test_the_gate_rejects_an_unpackaged_directory() {
  local root fixture agent out rc
  root="$(pi_package_root)" || true
  fixture="$(get_fixture_dir)"
  agent="$fixture/agent"
  make_agent_home "$agent"
  mkdir -p "$agent/extensions/stray"
  printf 'export default function stray(): void {}\n' > "$agent/extensions/stray/index.ts"
  out="$(run_gate "$root" "$agent" 2>&1)"
  rc=$?
  if [[ "$rc" -eq 0 ]]; then
    fail "an extension directory outside a package makes the gate fail"
    return
  fi
  if ! jq -e '.unpackaged | index("extensions/stray")' <<<"$out" >/dev/null 2>&1; then
    printf '%s\n' "$out" >&2
    fail "the gate names the unpackaged extension directory"
    return
  fi
  pass "the gate rejects an unpackaged extension directory"
}

test_the_gate_rejects_an_empty_manifest() {
  local root fixture agent out rc
  root="$(pi_package_root)" || true
  fixture="$(get_fixture_dir)"
  agent="$fixture/agent"
  make_agent_home "$agent"
  mutate_manifest "$agent" '.pi.extensions = []'
  out="$(run_gate "$root" "$agent" 2>&1)"
  rc=$?
  if [[ "$rc" -eq 0 ]] || ! grep -q "declares pi.extensions" <<<"$out"; then
    printf '%s\n' "$out" >&2
    fail "an empty pi.extensions list is refused"
    return
  fi
  pass "the gate refuses an empty manifest"
}

test_the_gate_rejects_a_duplicate_path() {
  local root fixture agent out rc
  root="$(pi_package_root)" || true
  fixture="$(get_fixture_dir)"
  agent="$fixture/agent"
  make_agent_home "$agent"
  mutate_manifest "$agent" '.pi.extensions += ["./extensions/model-failover"]'
  out="$(run_gate "$root" "$agent" 2>&1)"
  rc=$?
  if [[ "$rc" -eq 0 ]] || ! grep -q "duplicate pi.extensions path" <<<"$out"; then
    printf '%s\n' "$out" >&2
    fail "a duplicate pi.extensions path is refused"
    return
  fi
  pass "the gate refuses a duplicate path"
}

test_the_gate_rejects_a_path_outside_the_package() {
  local root fixture agent out rc
  root="$(pi_package_root)" || true
  fixture="$(get_fixture_dir)"
  agent="$fixture/agent"
  make_agent_home "$agent"
  mutate_manifest "$agent" '.pi.extensions += ["../../outside"]'
  out="$(run_gate "$root" "$agent" 2>&1)"
  rc=$?
  if [[ "$rc" -eq 0 ]] || ! grep -q "leaves its package" <<<"$out"; then
    printf '%s\n' "$out" >&2
    fail "a pi.extensions path outside its package is refused"
    return
  fi
  pass "the gate refuses a path outside the package"
}

run_test test_every_declared_extension_loads
run_test test_the_gate_rejects_a_throwing_extension
run_test test_the_gate_rejects_a_missing_declared_path
run_test test_the_gate_rejects_an_unlisted_extension
run_test test_the_gate_rejects_an_unpackaged_directory
run_test test_the_gate_rejects_an_empty_manifest
run_test test_the_gate_rejects_a_duplicate_path
run_test test_the_gate_rejects_a_path_outside_the_package

test_done
