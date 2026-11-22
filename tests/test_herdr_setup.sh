#!/usr/bin/env bash
# TEST_DEADLINE: 10
# tests/test_herdr_setup.sh
# The setup helper checks the host and installs the pane wrapper. The tools are
# stubbed; nothing is started.

set -uo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/libs/test_common.sh"
test_setup

make_tools() {
  local dir="$1"
  mkdir -p "$dir/bin"
  cat > "$dir/bin/herdr" <<'STUB'
#!/usr/bin/env bash
[[ "${1:-}" == "--version" ]] && echo "herdr 0.0-test"
exit 0
STUB
  cat > "$dir/bin/agent-sandbox" <<'STUB'
#!/usr/bin/env bash
exit 0
STUB
  cat > "$dir/bin/docker" <<'STUB'
#!/usr/bin/env bash
exit 0
STUB
  chmod +x "$dir/bin/herdr" "$dir/bin/agent-sandbox" "$dir/bin/docker"
}

# Given: herdr, agent-sandbox and docker on PATH, and an onboarded sandbox
# When:  setup_herdr runs
# Then:  it installs the pane wrapper and prints the pane command
# Asserts: the white-glove setup leaves one command to run
test_setup_installs_the_pane_wrapper() {
  local dir="$FIXTURE_DIR"
  make_tools "$dir"
  mkdir -p "$dir/sandbox"
  printf 'PROJECT_NAME=test-project\nPROJECT_DIR=%s/project\nSANDBOX_DIR=%s/sandbox\n' \
    "$dir" "$dir" > "$dir/sandbox/.env"

  local out rc=0
  out="$(
    PATH="$dir/bin:$PATH" \
    bash "$REPO_ROOT/scripts/setup_herdr.sh" \
      --sandbox="$dir/sandbox" \
      --install-dir="$dir/bin" \
      --provider=pi 2>&1
  )" || rc=$?

  if [[ "$rc" -eq 0 ]] \
     && [[ -L "$dir/bin/agent-sandbox-herdr" ]] \
     && [[ "$(readlink "$dir/bin/agent-sandbox-herdr")" == "$REPO_ROOT/scripts/herdr_pane.sh" ]] \
     && [[ "$out" == *"agent-sandbox-herdr --provider=pi"* ]]; then
    pass "setup installs the pane wrapper and prints the command"
  else
    fail "setup: rc=$rc link=$(readlink "$dir/bin/agent-sandbox-herdr" 2>/dev/null) out=$out"
  fi
}

run_test test_setup_installs_the_pane_wrapper

test_done "test_herdr_setup"
