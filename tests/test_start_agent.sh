#!/usr/bin/env bash
# TEST_DEADLINE: 15
# -------------------------
# Host-side start_agent.sh behavioral tests  --  start policy flags
# Pins cite: docs/reference/sandbox_identity.md (labels, naming);
#             docs/reference/tool_interface.md (naming table).

# (default/--rebuild/--refresh), rendered-compose contract (full substitution,
# container naming, session labels), removed-flag rejection, help/usage surface,
# WSL path validation, and the interactive config wizard.
#
# All fixtures created under a temp dir  --  no repos created inside the harness repo.

set -uo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/libs/test_common.sh"
test_setup
source "$TEST_DIR/libs/git_fixtures.sh"

source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/src/libs/interface_contract.sh"

# ---------------------------------------------------------------------------
# Behavioral start tests: run start_agent.sh end-to-end under docker stubs and
# assert on observable outcomes (docker trace, persisted compose file).
# ---------------------------------------------------------------------------

# run_start_session DIR ARGS...
#   Builds a minimal start fixture under DIR (sandbox tree + .env + committed
#   project repo), runs `start_agent.sh ARGS...` with docker stubs shadowing
#   PATH, and captures results in globals:
#     START_RC       --  exit code
#     START_OUT      --  combined stdout+stderr
#     START_TRACE    --  path to the docker trace log
#     START_COMPOSE  --  path to the persisted compose file (empty if none)
run_start_session() {
  local dir="$1"; shift
  mkdir -p "$dir/sandbox/.workspace/session-diffs" \
           "$dir/sandbox/.workspace/input" "$dir/sandbox/.workspace/output"
  cat > "$dir/sandbox/.env" <<EOF
SANDBOX_DIR=$dir/sandbox
PROJECT_DIR=$dir/project
EOF
  make_committed_repo "$dir/project"
  START_TRACE="$dir/docker-trace.log"
  : > "$START_TRACE"
  # Bake the current interface-contract version onto the stub images so the
  # authoritative preflight check (drift/missing label refuses) passes; the
  # aligned label is required for a start to succeed.
  local contract_version
  contract_version="$(interface_contract_version)"
  # The dry-run path waits for the per-container diagnostics records that the
  # docker stub writes on `compose up` (tests/stubs/docker). The stub gates that
  # write on OUTPUT_DIR, and exports it into the compose file by substitution
  # rather than into the stub's environment, so the test must supply it here.
  # DRY_RUN_RECORD_TIMEOUT clamps the record wait so a genuine record failure
  # fails fast instead of polling for the 180s default (two passes per run).
  local dry_run_env=()
  if [[ " $* " == *" dry-run "* ]]; then
    dry_run_env=("OUTPUT_DIR=$dir/sandbox/.workspace/output" "DRY_RUN_RECORD_TIMEOUT=2")
  fi
  START_OUT="$(cd "$dir" && \
    PATH="$REPO_ROOT/tests/stubs:$PATH" \
    DOCKER_TRACE_LOG="$START_TRACE" \
    DOCKER_STUB_IMAGE_CONTRACT_VERSION="$contract_version" \
    env "${dry_run_env[@]}" \
    bash "$REPO_ROOT/scripts/start_agent.sh" "$@" 2>&1)"
  START_RC=$?
  START_COMPOSE="$(ls "$dir/sandbox/.compose"/*.yml 2>/dev/null | head -1)"
}

# Default policy (no --refresh/--rebuild) starts from existing images;
# building is an explicit opt-in.
# Given: a fixture sandbox with a committed project and the stub images already labelled
# When:  start runs with no build flag
# Then:  the session starts and no image build is issued
# Asserts: the default start policy reuses existing images
test_default_policy_starts_without_building() {
  local dir="$FIXTURE_DIR/start_default_nobuild"
  run_start_session "$dir" standard \
    --name=stest --project="$dir/project" --sandbox="$dir/sandbox" --provider=pi
  if [[ "$START_RC" -ne 0 ]]; then
    fail "default start failed rc=$START_RC: $START_OUT"; return
  fi
  if grep -q "\] build " "$START_TRACE"; then
    fail "default policy issued docker build (trace: $(cat "$START_TRACE"))"
  else
    pass "default policy starts a session without building images"
  fi
}

# --rebuild forces a full rebuild: the agent image build carries --no-cache.
# Given: the same fixture
# When:  start runs with --rebuild
# Then:  the agent image build carries --no-cache
# Asserts: --rebuild is the full rebuild
test_rebuild_flag_builds_agent_with_no_cache() {
  local dir="$FIXTURE_DIR/start_rebuild_flag"
  run_start_session "$dir" standard \
    --name=rtest --project="$dir/project" --sandbox="$dir/sandbox" --provider=pi --rebuild
  if [[ "$START_RC" -ne 0 ]]; then
    fail "--rebuild start failed rc=$START_RC: $START_OUT"; return
  fi
  if grep -q "\] build .*--no-cache" "$START_TRACE"; then
    pass "--rebuild builds images with --no-cache"
  else
    fail "--rebuild produced no --no-cache build; trace: $(cat "$START_TRACE")"
  fi
}

# --refresh rebuilds while preserving the layer cache: builds happen,
# none of them with --no-cache.
# Given: the same fixture
# When:  start runs with --refresh
# Then:  the sandbox and agent images are built without --no-cache
# Asserts: --refresh rebuilds the images and keeps the cache
test_refresh_flag_builds_without_no_cache() {
  local dir="$FIXTURE_DIR/start_refresh_flag"
  run_start_session "$dir" standard \
    --name=rtest --project="$dir/project" --sandbox="$dir/sandbox" --provider=pi --refresh
  if [[ "$START_RC" -ne 0 ]]; then
    fail "--refresh start failed rc=$START_RC: $START_OUT"; return
  fi
  if ! grep -q "\] build " "$START_TRACE"; then
    fail "--refresh produced no builds at all; trace: $(cat "$START_TRACE")"; return
  fi
  if grep -q "\] build .*--no-cache" "$START_TRACE"; then
    fail "--refresh must not pass --no-cache (it is the cache-preserving path)"
  else
    pass "--refresh builds sandbox+agent without --no-cache"
  fi
}

# The generated compose file is the container runtime's input: every {{VAR}}
# placeholder must be substituted and both containers must be named from
# project + provider + session.
# Given: a started session
# When:  the persisted compose file is read
# Then:  no placeholder remains and both containers carry their session names
# Asserts: the rendered-compose contract
test_rendered_compose_fully_substituted_and_names_both_containers() {
  local dir="$FIXTURE_DIR/start_render_compose"
  run_start_session "$dir" standard \
    --name=ctest --project="$dir/project" --sandbox="$dir/sandbox" --provider=pi
  if [[ "$START_RC" -ne 0 || -z "$START_COMPOSE" ]]; then
    fail "start did not persist a compose file: rc=$START_RC out=$START_OUT"; return
  fi
  local placeholders names
  # Comments may legitimately mention the {{VAR}} syntax; only unsubstituted
  # placeholders on active lines are defects.
  placeholders=$(grep -v "^[[:space:]]*#" "$START_COMPOSE" | grep -c "{{") || placeholders=0
  names=$(grep -c "container_name:" "$START_COMPOSE") || names=0
  if [[ "$placeholders" -eq 0 && "$names" -ge 2 ]] \
     && grep -q "container_name: sandbox-ctest-" "$START_COMPOSE" \
     && grep -q "container_name: pi-ctest-" "$START_COMPOSE"; then
    pass "persisted compose fully substituted; sandbox and agent containers named"
  else
    fail "persisted compose bad: placeholders=$placeholders names=$names file=$START_COMPOSE"
  fi
}

# Session labels are how prune/resume find a session's resources later, so the
# generated compose must stamp concrete session identity onto the labels block.
# Given: a started session
# When:  the rendered compose labels are read
# Then:  the project name, session id, and branch are concrete values
# Asserts: identity is baked into the labels, not left as a template
test_rendered_compose_labels_carry_concrete_session_identity() {
  local dir="$FIXTURE_DIR/start_render_labels"
  run_start_session "$dir" standard \
    --name=ltest --project="$dir/project" --sandbox="$dir/sandbox" --provider=pi
  if [[ "$START_RC" -ne 0 || -z "$START_COMPOSE" ]]; then
    fail "start did not persist a compose file: rc=$START_RC out=$START_OUT"; return
  fi
  if grep -q "agent-sandbox.project-name: ltest" "$START_COMPOSE" \
     && grep -Eq "agent-sandbox.session-id: [[:alnum:]]+" "$START_COMPOSE" \
     && grep -Eq "agent-sandbox.host-branch: [[:alnum:]]+" "$START_COMPOSE"; then
    pass "session labels carry concrete project, session id and branch"
  else
    fail "session labels missing or unsubstituted in $START_COMPOSE"
  fi
}

# Dry-run is the operator's e2e of current source, so with no flags it always
# rebuilds before running (cache-preserving refresh build, no --no-cache).
# Given: the fixture
# When:  dry-run runs without --fast
# Then:  the images are built
# Asserts: dry-run always exercises current source
test_dry_run_default_builds_current_source() {
  local dir="$FIXTURE_DIR/dryrun_default_builds"
  run_start_session "$dir" dry-run \
    --name=dtest --project="$dir/project" --sandbox="$dir/sandbox" --provider=pi
  if [[ "$START_RC" -ne 0 ]]; then
    fail "default dry-run failed rc=$START_RC: $START_OUT"; return
  fi
  if grep -q "\] build " "$START_TRACE" && ! grep -q "\] build .*--no-cache" "$START_TRACE"; then
    pass "default dry-run rebuilds current source (cache-preserving)"
  else
    fail "default dry-run build trace wrong: $(cat "$START_TRACE")"
  fi
}

# --fast is the looser invocation: skip the build, run whatever images exist.
# Given: the fixture
# When:  dry-run runs with --fast
# Then:  no build is issued
# Asserts: --fast skips the image build
test_dry_run_fast_skips_build() {
  local dir="$FIXTURE_DIR/dryrun_fast_skip"
  run_start_session "$dir" dry-run --fast \
    --name=dtest --project="$dir/project" --sandbox="$dir/sandbox" --provider=pi
  if [[ "$START_RC" -ne 0 ]]; then
    fail "--fast dry-run failed rc=$START_RC: $START_OUT"; return
  fi
  if grep -q "\] build " "$START_TRACE"; then
    fail "--fast dry-run issued a build; trace: $(cat "$START_TRACE")"
  else
    pass "--fast dry-run skips the image build"
  fi
}

# --refresh is redundant with dry-run's always-rebuild default and rejected;
# --rebuild (the --no-cache stronger form) and --fast (skip build) stay valid.
# Given: the fixture
# When:  dry-run runs with --refresh
# Then:  it exits non-zero and names the redundant flag
# Asserts: a redundant flag is refused rather than silently ignored
test_dry_run_rejects_refresh_flag() {
  local out rc
  out=$(bash "$REPO_ROOT/scripts/start_agent.sh" dry-run --refresh \
        --name=x --project="$FIXTURE_DIR" 2>&1); rc=$?
  if [[ $rc -ne 0 && "$out" == *"--refresh is not valid for dry-run"* ]]; then
    pass "--refresh rejected for dry-run (always-rebuild is the default)"
  else
    fail "--refresh not rejected for dry-run: rc=$rc out=$out"
  fi
}

# --fast is dry-run only: standard start must reject it, not silently ignore it.
# Given: the fixture
# When:  standard start runs with --fast
# Then:  it exits non-zero
# Asserts: --fast is dry-run only
test_standard_start_rejects_fast_flag() {
  local out rc
  out=$(bash "$REPO_ROOT/scripts/start_agent.sh" standard --fast \
        --name=x --project="$FIXTURE_DIR" 2>&1); rc=$?
  if [[ $rc -ne 0 && "$out" == *"--fast is only valid for dry-run"* ]]; then
    pass "--fast rejected for standard start (no silent no-op flags)"
  else
    fail "--fast not rejected for standard start: rc=$rc out=$out"
  fi
}

# --fast and --rebuild are opposite policies and cannot combine.
# Given: the fixture
# When:  dry-run runs with --fast --rebuild
# Then:  it exits non-zero
# Asserts: opposite build policies cannot be combined
test_dry_run_fast_rejects_rebuild_combination() {
  local out rc
  out=$(bash "$REPO_ROOT/scripts/start_agent.sh" dry-run --fast --rebuild \
        --name=x --project="$FIXTURE_DIR" 2>&1); rc=$?
  if [[ $rc -ne 0 && "$out" == *"--fast cannot be combined with --rebuild"* ]]; then
    pass "--fast + --rebuild rejected as opposite policies"
  else
    fail "--fast + --rebuild not rejected: rc=$rc out=$out"
  fi
}

# Dry-run labeling: the session id is prefixed with dryrun-, and the prefix
# flows into the container names and the registry record filename.
# Given: a dry-run session
# When:  the registry record and the container names are read
# Then:  each carries the dryrun- prefix
# Asserts: dry-run self-identification through every derived name
test_dry_run_session_identity_is_dryrun_prefixed() {
  local dir="$FIXTURE_DIR/dryrun_prefix"
  run_start_session "$dir" dry-run \
    --name=dtest --project="$dir/project" --sandbox="$dir/sandbox" --provider=pi
  if [[ "$START_RC" -ne 0 || -z "$START_COMPOSE" ]]; then
    fail "dry-run start failed rc=$START_RC: $START_OUT"; return
  fi
  if [[ "$(basename "$START_COMPOSE")" == dryrun-*.yml ]] \
     && grep -q "container_name: sandbox-dtest-dryrun-" "$START_COMPOSE" \
     && grep -q "container_name: pi-dtest-dryrun-" "$START_COMPOSE"; then
    pass "dry-run registry record and container names carry the dryrun- prefix"
  else
    fail "dryrun- prefix missing: record=$(basename "$START_COMPOSE")"
  fi
}

# Removed flags stay removed: --rebuild-base must be rejected as unknown,
# not silently accepted or half-recognized.
# Given: the removed flag --rebuild-base
# When:  start runs with it
# Then:  it exits non-zero as an unknown flag
# Asserts: a removed flag fails loudly rather than being ignored
test_removed_rebuild_base_flag_is_rejected() {
  local out rc
  out=$(bash "$REPO_ROOT/scripts/start_agent.sh" standard \
        --name=x --project="$FIXTURE_DIR" --rebuild-base 2>&1); rc=$?
  if [[ $rc -ne 0 && "$out" == *"Unknown flag: --rebuild-base"* ]]; then
    pass "removed --rebuild-base flag rejected as unknown"
  else
    fail "--rebuild-base not rejected cleanly: rc=$rc out=$out"
  fi
}

# --headless starts the standard session detached; it is not valid for dry-run.
# Given: dry-run with --headless
# When:  start_agent.sh runs
# Then:  it exits non-zero and names the standard-mode requirement
# Asserts: --headless is a lifecycle toggle on standard start only
test_headless_rejects_non_standard_mode() {
  local out rc=0
  out=$(bash "$REPO_ROOT/scripts/start_agent.sh" dry-run --headless \
        --name=h --project="$FIXTURE_DIR" --provider=pi 2>&1) || rc=$?
  if [[ $rc -ne 0 && "$out" == *"--headless requires standard mode"* ]]; then
    pass "--headless rejected outside standard mode"
  else
    fail "--headless mode gate: expected refusal, rc=$rc out=$out"
  fi
}

# Functional check: start_agent.sh --help prints the full usage (all modes, all
# required flags, provider required with no default) and exits 0.
# Given: --help as the only argument
# When:  start_agent.sh runs
# Then:  the full usage is printed and the exit status is 0
# Asserts: --help is a success path at the leaf
test_help_flag_prints_full_usage() {
  local output rc
  output=$(bash "$REPO_ROOT/scripts/start_agent.sh" --help 2>&1) && rc=$? || rc=$?

  if [[ "$rc" -eq 0 && "$output" == *"Usage: start_agent.sh"* \
      && "$output" == *"--provider"* \
      && "$output" == *"standard"* && "$output" == *"--serve"* \
      && "$output" == *"--headless"* \
      && "$output" == *"dry-run"* ]]; then
    pass "start_agent.sh --help prints full usage and exits 0"
  else
    fail "start_agent.sh --help: expected full usage, rc=$rc output=$output"
  fi
}

# Given: -h as the only argument
# When:  start_agent.sh runs
# Then:  the usage is printed and the exit status is 0
# Asserts: the short help form reaches the same path
test_help_short_flag_prints_usage() {
  local output rc
  output=$(bash "$REPO_ROOT/scripts/start_agent.sh" -h 2>&1) && rc=$? || rc=$?

  if [[ "$rc" -eq 0 && "$output" == *"Usage: start_agent.sh"* ]]; then
    pass "start_agent.sh -h prints usage and exits 0"
  else
    fail "start_agent.sh -h: expected usage, rc=$rc output=$output"
  fi
}

# --provider has no default: omitting it must fail fast with a clear
# diagnostic instead of a cryptic image-naming error downstream.
# Given: no --provider
# When:  start runs
# Then:  it exits non-zero and the diagnostic names --provider and the remedies
# Asserts: the provider is required and the failure is actionable
test_missing_provider_fails_fast_with_clear_error() {
  local out rc
  out=$(bash "$REPO_ROOT/scripts/start_agent.sh" standard \
        --name=x --project="$FIXTURE_DIR" 2>&1); rc=$?
  if [[ $rc -ne 0 && "$out" == *"--provider is required"* ]]; then
    pass "missing --provider fails fast with a clear diagnostic"
  else
    fail "missing --provider: expected clear failure, got rc=$rc out=$out"
  fi
}

# When --sandbox is absent, start derives <dirname project>/<basename project>-sandbox.
# The convention is load-bearing for direct invocation (the CLI always passes
# --sandbox explicitly), so the derived directory is the only one the run can use.
# Given: a project at <dir>/project and the conventional sandbox at <dir>/project-sandbox
# When:  start runs without --sandbox
# Then:  the session starts from the derived sandbox and persists its compose record there
# Asserts: the -sandbox suffix derivation
test_derived_sandbox_dir_uses_sandbox_suffix() {
  local dir="$FIXTURE_DIR/derive_sandbox"
  local sbx="$dir/project-sandbox"
  mkdir -p "$sbx/.workspace/session-diffs" "$sbx/.workspace/input" "$sbx/.workspace/output"
  cat > "$sbx/.env" <<EOF
SANDBOX_DIR=$sbx
PROJECT_DIR=$dir/project
EOF
  make_committed_repo "$dir/project"

  local trace="$dir/docker-trace.log"
  : > "$trace"
  local out rc=0
  out="$(cd "$dir" && PATH="$REPO_ROOT/tests/stubs:$PATH" \
    DOCKER_TRACE_LOG="$trace" \
    DOCKER_STUB_IMAGE_CONTRACT_VERSION="$(interface_contract_version)" \
    bash "$REPO_ROOT/scripts/start_agent.sh" standard \
      --name=stest --project="$dir/project" --provider=pi 2>&1)" || rc=$?

  if [[ "$rc" -eq 0 ]] && ls "$sbx/.compose"/*.yml >/dev/null 2>&1; then
    pass "start without --sandbox: derived <project>-sandbox is the session sandbox"
  else
    fail "start without --sandbox: expected the derived sandbox to be used, rc=$rc out=$(head -2 <<<"$out")"
  fi
}

# Given: --sandbox naming a path whose parent does not exist, and a valid project
# When:  start runs
# Then:  it exits 1 at the canonicalisation and never reaches the identity resolver
# Asserts: the canonicalisation failure is fatal at its own layer
test_unresolvable_sandbox_reports_canonicalisation() {
  local dir="$FIXTURE_DIR/unresolvable_sandbox"
  mkdir -p "$dir/project"
  local out rc=0
  out="$(bash "$REPO_ROOT/scripts/start_agent.sh" standard \
    --name=ctest --project="$dir/project" \
    --sandbox="$dir/no-such-parent-xyz/sandbox" --provider=pi 2>&1)" || rc=$?
  if [[ $rc -ne 0 && "$out" == *"cannot canonicalize SANDBOX_DIR"* \
     && "$out" != *"SANDBOX_DIR is not set"* ]]; then
    pass "unresolvable --sandbox: refused at the canonicalisation, not the resolver"
  else
    fail "unresolvable --sandbox: expected the canonicalisation refusal, rc=$rc out=$out"
  fi
}

# --interactive is standard-mode only; the deferral names the roadmap item for
# serve/dry-run support.
# Given: dry-run --interactive
# When:  start runs
# Then:  it exits non-zero with the standard-mode-only message
# Asserts: the wizard's standard-mode restriction
test_wizard_rejects_non_standard_mode() {
  local dir="$FIXTURE_DIR/wizard_mode_gate"
  mkdir -p "$dir/project" "$dir/sandbox"
  local out rc=0
  out="$(bash "$REPO_ROOT/scripts/start_agent.sh" dry-run --interactive \
    --name=wtest --project="$dir/project" --sandbox="$dir/sandbox" --provider=pi 2>&1)" || rc=$?
  if [[ $rc -ne 0 && "$out" == *"only available for standard mode"* ]]; then
    pass "dry-run --interactive: refused with the standard-mode restriction"
  else
    fail "dry-run --interactive: expected the mode restriction, rc=$rc out=$out"
  fi
}

# ---------------------------------------------------------------------------
# WSL path validation
# ---------------------------------------------------------------------------
# validate_wsl_path rejects Windows drive paths with a WSL conversion hint.
# start_agent.sh is now dual-use (pattern p-5 guard) and validate_wsl_path returns
# (pattern p-13), so it can be sourced and called in-process.
source "$REPO_ROOT/scripts/start_agent.sh"

# Given: a Linux absolute path
# When:  validate_wsl_path is called
# Then:  it returns 0 and prints nothing
# Asserts: the accept path of the WSL guard
test_wsl_path_accepts_linux_paths() {
  local out rc
  out=$(validate_wsl_path "PROJECT_DIR" "/mnt/c/Users/proj" 2>&1); rc=$?
  if [[ $rc -eq 0 && -z "$out" ]]; then
    pass "validate_wsl_path accepts Linux paths silently"
  else
    fail "validate_wsl_path rejected a valid Linux path: rc=$rc out=$out"
  fi
}

# Given: a Windows drive path with a backslash
# When:  validate_wsl_path is called
# Then:  it returns non-zero with the path and the wslpath conversion hint
# Asserts: the WSL path guard fires, in the shell spelling the unit supplies
test_wsl_path_rejects_windows_drive_paths() {
  local out rc
  out=$(validate_wsl_path "PROJECT_DIR" 'C:\Users\proj' 2>&1); rc=$?
  if [[ $rc -ne 0 && "$out" == *"must be a WSL/Linux path"* && "$out" == *"wslpath"* ]]; then
    pass "validate_wsl_path rejects Windows drive path with conversion hint"
  else
    fail "validate_wsl_path C:\\... : rc=$rc out=$out"
  fi
}

# Given: a Windows drive path with a forward slash (the spelling wslpath emits)
# When:  validate_wsl_path is called
# Then:  it returns non-zero with the path and the wslpath conversion hint
# Asserts: the WSL guard rejects the forward-slash spelling too
test_wsl_path_rejects_forward_slash_windows_path() {
  local out rc
  out=$(validate_wsl_path "PROJECT_DIR" 'C:/Users/proj' 2>&1); rc=$?
  if [[ $rc -ne 0 && "$out" == *"must be a WSL/Linux path"* && "$out" == *"wslpath"* ]]; then
    pass "validate_wsl_path rejects forward-slash Windows path with conversion hint"
  else
    fail "validate_wsl_path C:/... : rc=$rc out=$out"
  fi
}

# ---------------------------------------------------------------------------
# Interactive config wizard tests (F2 design D11)
# ---------------------------------------------------------------------------

# Help surface: --interactive is described as the config wizard.
# Given: start --help
# When:  the usage text is read
# Then:  --interactive is documented as the config wizard
# Asserts: the wizard is discoverable from the help surface
test_wizard_help_describes_interactive() {
  local out
  out="$(bash "$REPO_ROOT/scripts/start_agent.sh" --help 2>&1)"
  if echo "$out" | grep -q -- "--interactive  interactive config wizard"; then
    pass "start --help: --interactive documented as config wizard"
  else
    fail "start --help: --interactive not documented as config wizard; out=$out"
  fi
}

# --interactive with no --provider: provider picker shown, build policy picker,
# then confirm. Abort on 'n' -> non-zero and no session record created (the
# clean-abort gate  --  no partial start).
# Given: --interactive with no provider supplied
# When:  the picker is answered and the confirmation is declined
# Then:  the run exits non-zero and no session record is created
# Asserts: an abort happens before any session state
test_wizard_picker_abort() {
  local dir="$FIXTURE_DIR/wizard_pick_abort"
  mkdir -p "$dir/project" "$dir/sandbox"
  local out rc
  out="$(printf '1\n\nn\n' | bash "$REPO_ROOT/scripts/start_agent.sh" standard \
      --name=wtest --project="$dir/project" --sandbox="$dir/sandbox" \
      --interactive 2>&1)"; rc=$?
  if [[ $rc -ne 0 ]] \
     && echo "$out" | grep -q "Select a provider" \
     && echo "$out" | grep -iq "aborted" \
     && ! ls "$dir/sandbox/.compose"/*.yml >/dev/null 2>&1; then
    pass "start --interactive: picker + confirm, abort on 'n' -> non-zero, no session record"
  else
    fail "start --interactive: expected picker+abort+no record, got rc=$rc: $out"
  fi
}

# --interactive with --provider supplied: no provider re-prompt (D1  --  supplied
# args override the wizard's suggestions); the confirm shows the supplied
# provider; abort on 'n'.
# Given: --interactive --provider=pi
# When:  the wizard screens are read
# Then:  the confirmation shows the provider and never re-prompts for it, and declining aborts
# Asserts: supplied arguments override the wizard's suggestions
test_wizard_provider_supplied_no_reprompt() {
  local dir="$FIXTURE_DIR/wizard_provider_arg"
  mkdir -p "$dir/project" "$dir/sandbox"
  local out rc
  out="$(printf '\nn\n' | bash "$REPO_ROOT/scripts/start_agent.sh" standard \
      --name=wtest --project="$dir/project" --sandbox="$dir/sandbox" \
      --provider=pi --interactive 2>&1)"; rc=$?
  if [[ $rc -ne 0 ]] \
     && ! echo "$out" | grep -q "Select a provider" \
     && echo "$out" | grep -q "provider: pi" \
     && echo "$out" | grep -iq "aborted"; then
    pass "start --interactive: supplied --provider not re-prompted; confirm shows provider, abort"
  else
    fail "start --interactive: expected no provider re-prompt, got rc=$rc: $out"
  fi
}

# --interactive accept path: the wizard's selections flow through to a real
# session under the docker stub  --  run completes, the .compose record is
# written, and compose up is issued. Proves the wizard integrates with the
# existing non-interactive start pipeline.
# Given: --interactive with no provider
# When:  the picker and the confirmation are both accepted
# Then:  the session reaches compose up and a registry record exists
# Asserts: the wizard's accept path runs the normal start
test_wizard_accept_runs_to_completion() {
  local dir="$FIXTURE_DIR/wizard_accept"
  mkdir -p "$dir/sandbox/.workspace/session-diffs" \
           "$dir/sandbox/.workspace/input" "$dir/sandbox/.workspace/output"
  cat > "$dir/sandbox/.env" <<EOF
SANDBOX_DIR=$dir/sandbox
PROJECT_DIR=$dir/project
EOF
  make_committed_repo "$dir/project"

  local out rc trace
  trace="$dir/trace.log"
  out="$(cd "$dir" && printf '1\n2\ny\n' | \
    PATH="$REPO_ROOT/tests/stubs:$PATH" \
    DOCKER_TRACE_LOG="$trace" \
    DOCKER_STUB_IMAGE_CONTRACT_VERSION="$(interface_contract_version)" \
    bash "$REPO_ROOT/scripts/start_agent.sh" standard \
      --name=wtest --project="$dir/project" --sandbox="$dir/sandbox" \
      --interactive) 2>&1"; rc=$?
  local rec
  rec=$(ls "$dir/sandbox/.compose"/*.yml 2>/dev/null | head -1)
  if [[ $rc -eq 0 && -n "$rec" && -f "$rec" ]] \
     && grep -q "compose up" "$trace"; then
    pass "start --interactive: accept path runs to completion (compose record + up)"
  else
    fail "start --interactive: accept path failed, rc=$rc record=$rec: $out"
  fi
}

# Mount delivery (--delivery=mount): start materializes the host worktree
# at WORKTREE_DIR (default $SANDBOX_DIR/.worktree) -- full history by default
# (copied .git, HEAD = project HEAD, recorded agent-sandbox.flatten=false) +
# copied tracked content; a second start attaches without re-materializing.
# Given: --delivery=mount and no existing worktree
# When:  start runs
# Then:  the worktree exists at WORKTREE_DIR with the tracked content and the materialization message is printed
# Asserts: mount delivery materializes the host worktree
test_mount_start_materializes_worktree() {
  local dir="$FIXTURE_DIR/mount_first_start"
  run_start_session "$dir" standard --delivery=mount \
    --name=mtest --project="$dir/project" --sandbox="$dir/sandbox" --provider=pi
  if [[ "$START_RC" -ne 0 ]]; then
    fail "mount start: rc=$START_RC: $START_OUT"; return
  fi
  pass "mount start: start completes under docker stub"

  local wt="$dir/sandbox/.worktree"
  if [[ -d "$wt/.git" ]]; then
    pass "mount start: worktree materialized at default WORKTREE_DIR"
  else
    fail "mount start: no worktree at $wt"; return
  fi

  # Full mode: the worktree carries the project history, so its HEAD equals
  # the project HEAD and the delivery-history mode is recorded as full.
  local wt_head proj_head recorded
  wt_head="$(git -C "$wt" rev-parse HEAD 2>/dev/null)"
  proj_head="$(git -C "$dir/project" rev-parse HEAD)"
  assert_eq "$wt_head" "$proj_head" "mount start: full-history worktree HEAD equals project HEAD"
  recorded="$(git -C "$wt" config agent-sandbox.flatten 2>/dev/null)"
  assert_eq "$recorded" "false" "mount start: worktree records agent-sandbox.flatten=false (full)"

  if [[ "$(cat "$wt/file.txt")" == "baseline" ]]; then
    pass "mount start: tracked project content copied into worktree"
  else
    fail "mount start: project content missing from worktree"
  fi

  if grep -q "Mount delivery: materializing worktree" <<<"$START_OUT"; then
    pass "mount start: materialization message printed"
  else
    fail "mount start: materialization message missing"
  fi
}

# Given: a materialized mount worktree
# When:  a second start runs
# Then:  the worktree is reused and no re-materialization message appears
# Asserts: attach semantics for an existing worktree
test_mount_second_start_attaches() {
  local dir="$FIXTURE_DIR/mount_attach_start"
  run_start_session "$dir" standard --delivery=mount \
    --name=mtest --project="$dir/project" --sandbox="$dir/sandbox" --provider=pi
  [[ "$START_RC" -eq 0 ]] || { fail "mount attach (first): rc=$START_RC"; return; }

  # Second start: worktree exists -- attach path must not re-materialize.
  run_start_session "$dir" standard --delivery=mount \
    --name=mtest --project="$dir/project" --sandbox="$dir/sandbox" --provider=pi
  if [[ "$START_RC" -ne 0 ]]; then
    fail "mount attach: rc=$START_RC: $START_OUT"; return
  fi
  if grep -q "worktree already materialized" <<<"$START_OUT"; then
    pass "mount attach: second start reuses the worktree"
  else
    fail "mount attach: re-materialization message absent (got: $START_OUT)"
  fi
  if grep -q "materializing worktree" <<<"$START_OUT"; then
    fail "mount attach: second start re-materialized"
  else
    pass "mount attach: no re-materialization on second start"
  fi
}

# The attach (reuse) path refuses a delivery-history-mode mismatch: a worktree
# created full must not be served to a flatten request (and vice versa). The
# refusal is the fail-closed claim at start_agent.sh -- it must have coverage.
# Given: a worktree recorded as full history
# When:  a flatten start runs against it
# Then:  it exits non-zero and refuses the mismatch
# Asserts: a worktree keeps its first delivery-history mode
test_mount_reuse_refuses_mode_mismatch() {
  local dir="$FIXTURE_DIR/mount_mismatch"
  run_start_session "$dir" standard --delivery=mount \
    --name=mtest --project="$dir/project" --sandbox="$dir/sandbox" --provider=pi
  [[ "$START_RC" -eq 0 ]] || { fail "mount mismatch (first): rc=$START_RC"; return; }

  # Second start requests flatten against a full worktree.
  run_start_session "$dir" standard --delivery=mount --flatten \
    --name=mtest --project="$dir/project" --sandbox="$dir/sandbox" --provider=pi
  if [[ "$START_RC" -ne 0 ]] && grep -q "keeps its first delivery-history mode" <<<"$START_OUT"; then
    pass "mount mismatch: full worktree refuses a flatten request"
  else
    fail "mount mismatch: expected refusal rc!=0 with mode message, rc=$START_RC out=$(head -1 <<<"$START_OUT")"
  fi
}

# A legacy worktree (materialized before the flatten contract) has no
# agent-sandbox.flatten key; its mode is unknown, so reuse must refuse rather
# than mislabel it (it is a flatten-style baseline).
# Given: a worktree with no recorded history mode
# When:  start runs
# Then:  it exits non-zero rather than assuming a mode
# Asserts: an unknown legacy mode is refused, not inferred
test_mount_reuse_refuses_unknown_legacy_worktree() {
  local dir="$FIXTURE_DIR/mount_legacy"
  mkdir -p "$dir/sandbox/.workspace/session-diffs" "$dir/sandbox/.workspace/input" \
           "$dir/sandbox/.workspace/output"
  cat > "$dir/sandbox/.env" <<EOF
SANDBOX_DIR=$dir/sandbox
PROJECT_DIR=$dir/project
EOF
  make_committed_repo "$dir/project"
  # Simulate a pre-change worktree: git repo without the flatten key.
  git clone -q "$dir/project" "$dir/sandbox/.worktree"

  START_OUT="$(cd "$dir" && PATH="$REPO_ROOT/tests/stubs:$PATH" \
    bash "$REPO_ROOT/scripts/start_agent.sh" standard --delivery=mount \
    --name=mtest --project="$dir/project" --sandbox="$dir/sandbox" --provider=pi 2>&1)"
  START_RC=$?

  if [[ "$START_RC" -ne 0 ]] && grep -q "no recorded history mode" <<<"$START_OUT"; then
    pass "mount legacy: worktree without flatten key refused"
  else
    fail "mount legacy: expected refusal rc!=0, rc=$START_RC out=$(head -1 <<<"$START_OUT")"
  fi
}

# A corrupt recorded mode (not true/false) is refused in the clear -- the
# harness does not attempt to interpret an unknown value as full or flatten.
# Given: a worktree recording an invalid history mode
# When:  start runs
# Then:  it exits non-zero and names the recorded value
# Asserts: only the boolean literals are accepted
test_mount_reuse_refuses_corrupt_recorded_mode() {
  local dir="$FIXTURE_DIR/mount_corrupt_mode"
  mkdir -p "$dir/sandbox/.workspace/session-diffs" "$dir/sandbox/.workspace/input" \
           "$dir/sandbox/.workspace/output"
  cat > "$dir/sandbox/.env" <<EOF
SANDBOX_DIR=$dir/sandbox
PROJECT_DIR=$dir/project
EOF
  make_committed_repo "$dir/project"
  # Simulate a tampered worktree: valid repo, corrupt history-mode key.
  git clone -q "$dir/project" "$dir/sandbox/.worktree"
  git -C "$dir/sandbox/.worktree" config agent-sandbox.flatten "maybe"

  START_OUT="$(cd "$dir" && PATH="$REPO_ROOT/tests/stubs:$PATH" \
    bash "$REPO_ROOT/scripts/start_agent.sh" standard --delivery=mount \
    --name=mtest --project="$dir/project" --sandbox="$dir/sandbox" --provider=pi 2>&1)"
  START_RC=$?

  if [[ "$START_RC" -ne 0 ]] && grep -q "invalid history mode: maybe" <<<"$START_OUT"; then
    pass "mount corrupt mode: invalid recorded mode refused in the clear"
  else
    fail "mount corrupt mode: expected refusal rc!=0 naming the invalid mode, rc=$START_RC out=$(head -1 <<<"$START_OUT")"
  fi
}

# Unborn-HEAD host repo: the session-env gate rejects an empty repository
# before delivery dispatch, so the mount materialization guard is
# defense-in-depth for direct invocation and is unreachable on this path. The
# unit names and asserts the gate that actually refuses.
# Given: a project repository with no commits
# When:  a mount start runs
# Then:  it exits non-zero with the session-env gate's message naming the repository
# Asserts: the session-env unborn-HEAD gate (the guard that refuses first)
test_mount_unborn_head_refused_by_session_env_gate() {
  local dir="$FIXTURE_DIR/mount_unborn"
  mkdir -p "$dir/project" "$dir/sandbox/.workspace/session-diffs" \
           "$dir/sandbox/.workspace/input" "$dir/sandbox/.workspace/output"
  git -C "$dir/project" init -q
  git -C "$dir/project" config user.email "t@t" && git -C "$dir/project" config user.name "t"
  cat > "$dir/sandbox/.env" <<EOF
SANDBOX_DIR=$dir/sandbox
PROJECT_DIR=$dir/project
EOF
  START_OUT="$(cd "$dir" && PATH="$REPO_ROOT/tests/stubs:$PATH" \
    bash "$REPO_ROOT/scripts/start_agent.sh" standard --delivery=mount \
    --name=mtest --project="$dir/project" --sandbox="$dir/sandbox" --provider=pi 2>&1)"
  START_RC=$?
  if [[ "$START_RC" -ne 0 ]] && grep -q "git repository has no commits" <<<"$START_OUT"; then
    pass "mount full: unborn-HEAD project refused by the session-env gate"
  else
    fail "mount full: expected refusal rc!=0 naming no commits, rc=$START_RC"
  fi
}

# Flatten mount: fresh single baseline (no host history), key recorded true.
# Given: --delivery=mount --flatten
# When:  start runs
# Then:  the worktree carries a single baseline commit and records the flatten key as true
# Asserts: flatten delivery history
test_mount_flatten_single_baseline() {
  local dir="$FIXTURE_DIR/mount_flatten"
  run_start_session "$dir" standard --delivery=mount --flatten \
    --name=mtest --project="$dir/project" --sandbox="$dir/sandbox" --provider=pi
  if [[ "$START_RC" -ne 0 ]]; then
    fail "mount flatten: rc=$START_RC: $START_OUT"; return
  fi
  local wt="$dir/sandbox/.worktree"
  local count recorded
  count="$(git -C "$wt" rev-list --count HEAD 2>/dev/null || echo 0)"
  recorded="$(git -C "$wt" config agent-sandbox.flatten 2>/dev/null)"
  if [[ "$count" -eq 1 ]] && [[ "$recorded" == "true" ]]; then
    pass "mount flatten: single baseline commit, key recorded true"
  else
    fail "mount flatten: count=$count recorded='$recorded'"
  fi
}

# -------------------------
# Run all tests
# -------------------------

run_test test_default_policy_starts_without_building
run_test test_rebuild_flag_builds_agent_with_no_cache
run_test test_refresh_flag_builds_without_no_cache
run_test test_dry_run_default_builds_current_source
run_test test_dry_run_fast_skips_build
run_test test_dry_run_rejects_refresh_flag
run_test test_dry_run_fast_rejects_rebuild_combination
run_test test_standard_start_rejects_fast_flag
run_test test_dry_run_session_identity_is_dryrun_prefixed
run_test test_rendered_compose_fully_substituted_and_names_both_containers
run_test test_rendered_compose_labels_carry_concrete_session_identity
run_test test_removed_rebuild_base_flag_is_rejected
run_test test_headless_rejects_non_standard_mode
run_test test_help_flag_prints_full_usage
run_test test_help_short_flag_prints_usage
run_test test_missing_provider_fails_fast_with_clear_error
run_test test_derived_sandbox_dir_uses_sandbox_suffix
run_test test_unresolvable_sandbox_reports_canonicalisation
run_test test_wizard_rejects_non_standard_mode
run_test test_wsl_path_accepts_linux_paths
run_test test_wsl_path_rejects_windows_drive_paths
run_test test_wsl_path_rejects_forward_slash_windows_path
run_test test_wizard_help_describes_interactive
run_test test_wizard_picker_abort
run_test test_wizard_provider_supplied_no_reprompt
run_test test_wizard_accept_runs_to_completion
run_test test_mount_start_materializes_worktree
run_test test_mount_second_start_attaches
run_test test_mount_reuse_refuses_mode_mismatch
run_test test_mount_reuse_refuses_unknown_legacy_worktree
run_test test_mount_reuse_refuses_corrupt_recorded_mode
run_test test_mount_unborn_head_refused_by_session_env_gate
run_test test_mount_flatten_single_baseline

test_done

