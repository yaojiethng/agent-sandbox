#!/usr/bin/env bash
# TEST_DEADLINE: 10
# tests/test_herdr_pane.sh
# The herdr pane wrapper chooses attach, start-and-attach, or a refusal from
# the attach --check result. The CLI is stubbed; no Docker is involved.

set -uo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/libs/test_common.sh"
test_setup

make_agent_stub() {
  local dir="$1"
  mkdir -p "$dir/bin"
  cat > "$dir/bin/agent-sandbox" <<'STUB'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$STUB_LOG"
if [[ "${1:-}" == "attach" && "${2:-}" == "--check" ]]; then
  [[ -n "${STUB_CHECK_SID:-}" ]] && printf '%s\n' "$STUB_CHECK_SID"
  exit "${STUB_CHECK_RC:-1}"
fi
exit 0
STUB
  chmod +x "$dir/bin/agent-sandbox"
}

make_sandbox() {
  local dir="$1"
  mkdir -p "$dir/sandbox"
  printf 'PROJECT_NAME=test-project\nPROJECT_DIR=%s/project\nSANDBOX_DIR=%s/sandbox\n' \
    "$dir" "$dir" > "$dir/sandbox/.env"
}

run_pane() {
  local dir="$1"; shift
  (
    export PATH="$dir/bin:$PATH"
    export STUB_LOG="$dir/agent.log"
    bash "$REPO_ROOT/scripts/herdr_pane.sh" --sandbox="$dir/sandbox" "$@"
  ) 2>&1
}

# Given: attach --check reports a running session
# When:  the pane wrapper runs
# Then:  it attaches to that session and does not start one
# Asserts: the reconnect path is one command
test_pane_attaches_existing_session() {
  local dir="$FIXTURE_DIR"
  make_agent_stub "$dir"
  make_sandbox "$dir"
  export STUB_CHECK_RC=0 STUB_CHECK_SID=s1

  local out rc=0
  out="$(run_pane "$dir" --provider=pi)" || rc=$?
  if [[ "$rc" -eq 0 ]] \
     && grep -q '^attach --session-id=s1 --sandbox=' "$dir/agent.log" \
     && ! grep -q '^start ' "$dir/agent.log"; then
    pass "pane attaches to the running session"
  else
    fail "pane attach: rc=$rc out=$out log=$(cat "$dir/agent.log" 2>/dev/null)"
  fi
  unset STUB_CHECK_RC STUB_CHECK_SID
}

# Given: attach --check reports no session and a provider is given
# When:  the pane wrapper runs
# Then:  it starts headless and then attaches
# Asserts: the first pane starts the detached session
test_pane_starts_then_attaches() {
  local dir="$FIXTURE_DIR"
  make_agent_stub "$dir"
  make_sandbox "$dir"
  export STUB_CHECK_RC=1

  local out rc=0
  out="$(run_pane "$dir" --provider=pi)" || rc=$?
  local first second
  first="$(sed -n '2p' "$dir/agent.log")"
  second="$(sed -n '3p' "$dir/agent.log")"
  if [[ "$rc" -eq 0 && "$first" == start\ --headless\ --provider=pi* \
     && "$second" == attach\ --sandbox=* ]]; then
    pass "pane starts headless and then attaches"
  else
    fail "pane start: rc=$rc out=$out first='$first' second='$second'"
  fi
  unset STUB_CHECK_RC
}

# Given: no session and no provider
# When:  the pane wrapper runs
# Then:  it refuses before starting anything
# Asserts: the wrapper does not pick a provider
test_pane_refuses_without_a_provider() {
  local dir="$FIXTURE_DIR"
  make_agent_stub "$dir"
  make_sandbox "$dir"
  export STUB_CHECK_RC=1

  local out rc=0
  out="$(run_pane "$dir")" || rc=$?
  if [[ "$rc" -ne 0 && "$out" == *"no provider was given"* ]] \
     && ! grep -q '^start ' "$dir/agent.log"; then
    pass "pane refuses to start without a provider"
  else
    fail "pane no provider: rc=$rc out=$out log=$(cat "$dir/agent.log" 2>/dev/null)"
  fi
  unset STUB_CHECK_RC
}

# Given: attach --check is ambiguous
# When:  the pane wrapper runs
# Then:  it refuses and names the explicit attach
# Asserts: ambiguity is not treated as no session
test_pane_refuses_ambiguous_sessions() {
  local dir="$FIXTURE_DIR"
  make_agent_stub "$dir"
  make_sandbox "$dir"
  export STUB_CHECK_RC=2

  local out rc=0
  out="$(run_pane "$dir" --provider=pi)" || rc=$?
  if [[ "$rc" -ne 0 && "$out" == *"more than one session is running"* ]] \
     && ! grep -q '^start ' "$dir/agent.log"; then
    pass "pane refuses ambiguous sessions"
  else
    fail "pane ambiguous: rc=$rc out=$out log=$(cat "$dir/agent.log" 2>/dev/null)"
  fi
  unset STUB_CHECK_RC
}

run_test test_pane_attaches_existing_session
run_test test_pane_starts_then_attaches
run_test test_pane_refuses_without_a_provider
run_test test_pane_refuses_ambiguous_sessions

test_done "test_herdr_pane"
