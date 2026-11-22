#!/usr/bin/env bash
# TEST_DEADLINE: 15
# tests/test_attach.sh
# Behavioural tests for scripts/attach.sh: resolve one running session, attach
# with signal proxying off, and refuse when there is no unambiguous target.

set -uo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/libs/test_common.sh"
test_setup

STUB_DIR="$REPO_ROOT/tests/stubs"

# make_attach_fixture DIR SESSION_ID
#   Minimal registry record and .env. The record carries the agent image shape
#   record_provider reads; no project git tree is needed for attach.
make_attach_fixture() {
  local dir="$1" sid="$2"
  mkdir -p "$dir/sandbox/.compose" "$dir/project"
  printf 'PROJECT_NAME=test-project\nPROJECT_DIR=%s/project\nSANDBOX_DIR=%s/sandbox\n' \
    "$dir" "$dir" > "$dir/sandbox/.env"
  cat > "$dir/sandbox/.compose/$sid.yml" <<EOF
services:
  sandbox:
    image: sandbox-test-project
  agent:
    image: pi-agent-test-project
    labels:
      agent-sandbox.session-id: $sid
EOF
}

run_attach() {
  local dir="$1"; shift
  (
    export PATH="$STUB_DIR:$PATH"
    export DOCKER_TRACE_LOG="$dir/trace.log"
    bash "$REPO_ROOT/scripts/attach.sh" \
      --name=test-project \
      --sandbox="$dir/sandbox" \
      "$@"
  ) 2>&1
}

# Given: one registry record whose agent container is running
# When:  attach runs without --session-id
# Then:  it attaches to that agent container with signal proxying off
# Asserts: the one-running-session resolution and the attach invocation
test_attach_resolves_the_single_running_session() {
  local dir="$FIXTURE_DIR"
  make_attach_fixture "$dir" s1
  export DOCKER_STUB_CONTAINER_RUNNING=true

  local out rc=0
  out="$(run_attach "$dir")" || rc=$?
  if [[ "$rc" -eq 0 ]] \
     && grep -q 'attach --sig-proxy=false pi-test-project-s1' "$dir/trace.log"; then
    pass "attach resolves the one running session and disables signal proxying"
  else
    fail "single running session: rc=$rc out=$out trace=$(cat "$dir/trace.log" 2>/dev/null)"
  fi
  unset DOCKER_STUB_CONTAINER_RUNNING
}

# Given: a registry record whose agent container is not running
# When:  attach runs
# Then:  it refuses and names the no-running-session state
# Asserts: attach never invents a target
test_attach_refuses_when_no_session_is_running() {
  local dir="$FIXTURE_DIR"
  make_attach_fixture "$dir" s1
  export DOCKER_STUB_CONTAINER_RUNNING=false

  local out rc=0
  out="$(run_attach "$dir")" || rc=$?
  if [[ "$rc" -ne 0 && "$out" == *"no running agent session"* ]]; then
    pass "attach refuses when no session is running"
  else
    fail "no running session: expected refusal, rc=$rc out=$out"
  fi
  unset DOCKER_STUB_CONTAINER_RUNNING
}

# Given: two running sessions and no --session-id
# When:  attach runs
# Then:  it refuses and names both ids
# Asserts: ambiguity is not resolved by picking the first record
test_attach_refuses_ambiguous_sessions() {
  local dir="$FIXTURE_DIR"
  make_attach_fixture "$dir" s1
  make_attach_fixture "$dir" s2
  export DOCKER_STUB_CONTAINER_RUNNING=true

  local out rc=0
  out="$(run_attach "$dir")" || rc=$?
  if [[ "$rc" -ne 0 && "$out" == *"more than one session is running"* \
     && "$out" == *"s1"* && "$out" == *"s2"* ]]; then
    pass "attach refuses two running sessions and names both ids"
  else
    fail "ambiguous sessions: expected refusal naming s1 and s2, rc=$rc out=$out"
  fi
  unset DOCKER_STUB_CONTAINER_RUNNING
}

# Given: two running sessions and --session-id=s2
# When:  attach runs
# Then:  it attaches to s2 only
# Asserts: the explicit id wins over the inventory
test_attach_explicit_session_id_wins() {
  local dir="$FIXTURE_DIR"
  make_attach_fixture "$dir" s1
  make_attach_fixture "$dir" s2
  export DOCKER_STUB_CONTAINER_RUNNING=true

  local out rc=0
  out="$(run_attach "$dir" --session-id=s2)" || rc=$?
  if [[ "$rc" -eq 0 ]] \
     && grep -q 'attach --sig-proxy=false pi-test-project-s2' "$dir/trace.log" \
     && ! grep -q 'pi-test-project-s1' "$dir/trace.log"; then
    pass "attach with --session-id selects exactly that session"
  else
    fail "explicit session id: rc=$rc out=$out trace=$(cat "$dir/trace.log" 2>/dev/null)"
  fi
  unset DOCKER_STUB_CONTAINER_RUNNING
}

# Given: an explicit id with no registry record
# When:  attach runs
# Then:  it refuses and names the missing record path
# Asserts: attach validates the target at the boundary
test_attach_refuses_missing_record() {
  local dir="$FIXTURE_DIR"
  make_attach_fixture "$dir" s1

  local out rc=0
  out="$(run_attach "$dir" --session-id=missing)" || rc=$?
  if [[ "$rc" -ne 0 && "$out" == *"no session record found"* \
     && "$out" == *"missing.yml"* ]]; then
    pass "attach refuses an explicit id with no registry record"
  else
    fail "missing record: expected refusal naming missing.yml, rc=$rc out=$out"
  fi
}

# Given: one running session
# When:  attach runs with --check
# Then:  it prints the session id and exits 0 without attaching
# Asserts: the pane wrapper can test for a running session without a TUI
test_attach_check_reports_the_running_session() {
  local dir="$FIXTURE_DIR"
  make_attach_fixture "$dir" s1
  export DOCKER_STUB_CONTAINER_RUNNING=true

  local out rc=0
  out="$(run_attach "$dir" --check)" || rc=$?
  if [[ "$rc" -eq 0 && "$out" == "s1" ]] \
     && ! grep -q 'attach --sig-proxy=false' "$dir/trace.log"; then
    pass "attach --check reports the session id without attaching"
  else
    fail "check running: rc=$rc out='$out' trace=$(cat "$dir/trace.log" 2>/dev/null)"
  fi
  unset DOCKER_STUB_CONTAINER_RUNNING
}

# Given: no running session
# When:  attach runs with --check
# Then:  it exits 1 silently
# Asserts: the pane wrapper starts a session only on a clean no-session result
test_attach_check_is_silent_with_no_session() {
  local dir="$FIXTURE_DIR"
  make_attach_fixture "$dir" s1
  export DOCKER_STUB_CONTAINER_RUNNING=false

  local out rc=0
  out="$(run_attach "$dir" --check)" || rc=$?
  if [[ "$rc" -eq 1 && -z "$out" ]]; then
    pass "attach --check exits 1 silently when no session is running"
  else
    fail "check no session: rc=$rc out='$out'"
  fi
  unset DOCKER_STUB_CONTAINER_RUNNING
}

# Given: two running sessions
# When:  attach runs with --check
# Then:  it exits 2 silently
# Asserts: ambiguity is not mistaken for no session
test_attach_check_exits_two_on_ambiguity() {
  local dir="$FIXTURE_DIR"
  make_attach_fixture "$dir" s1
  make_attach_fixture "$dir" s2
  export DOCKER_STUB_CONTAINER_RUNNING=true

  local out rc=0
  out="$(run_attach "$dir" --check)" || rc=$?
  if [[ "$rc" -eq 2 && -z "$out" ]]; then
    pass "attach --check exits 2 silently when two sessions are running"
  else
    fail "check ambiguity: rc=$rc out='$out'"
  fi
  unset DOCKER_STUB_CONTAINER_RUNNING
}

run_test test_attach_check_reports_the_running_session
run_test test_attach_check_is_silent_with_no_session
run_test test_attach_check_exits_two_on_ambiguity
run_test test_attach_resolves_the_single_running_session
run_test test_attach_refuses_when_no_session_is_running
run_test test_attach_refuses_ambiguous_sessions
run_test test_attach_explicit_session_id_wins
run_test test_attach_refuses_missing_record

test_done "test_attach"
