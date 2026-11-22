#!/usr/bin/env bash
# scripts/setup_herdr.sh
#
# Host-side setup checks for running agent-sandbox inside herdr.
# It does not start herdr and does not write herdr's config. It checks the
# tools, installs the pane wrapper under INSTALL_DIR, and prints the exact
# command to run in a pane.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$REPO_ROOT/src/libs/cli.sh"

usage() {
  cat <<'EOF'
Usage: setup_herdr.sh [--sandbox=<path>] [--provider=<n>] [--install-dir=<path>] \
  [--install --herdr-src=<path>]

Checks the host for herdr and agent-sandbox, installs the `agent-sandbox-herdr`
pane wrapper, and prints the pane command.

Flags:
  --sandbox=<path>      sandbox directory (default: current directory)
  --provider=<n>        provider for a new session (default: PROVIDER)
  --install-dir=<path>  where to put the wrapper (default: INSTALL_DIR or ~/.local/bin)
  --install             install herdr from a source checkout when it is missing
  --herdr-src=<path>    herdr checkout for --install
EOF
}

SANDBOX_DIR=""
PROVIDER="${PROVIDER:-}"
INSTALL_DIR="${INSTALL_DIR:-$HOME/.local/bin}"
INSTALL=false
HERDR_SRC=""

_CLI_UNKNOWN_WORD="Unknown flag"
parse_args usage \
  --sandbox=SANDBOX_DIR \
  --provider=PROVIDER \
  --install-dir=INSTALL_DIR \
  --install:INSTALL \
  --herdr-src=HERDR_SRC \
  -- "$@"
[ $? -eq 2 ] && exit 0

die() {
  echo "Error: $*" >&2
  exit 1
}

SANDBOX_DIR="${SANDBOX_DIR:-$PWD}"
[[ -f "$SANDBOX_DIR/.env" ]] || die "no .env in $SANDBOX_DIR. Run this from the sandbox directory, or pass --sandbox=<path>."
command -v docker >/dev/null 2>&1 || die "docker is not on PATH."
command -v agent-sandbox >/dev/null 2>&1 || die "agent-sandbox is not on PATH. From the repository: make install"

if ! command -v herdr >/dev/null 2>&1; then
  if [[ "$INSTALL" == true ]]; then
    [[ -n "$HERDR_SRC" ]] || die "--install needs --herdr-src=<path> (a herdr source checkout)."
    command -v cargo >/dev/null 2>&1 || die "--install needs cargo. Install Rust, or install herdr yourself."
    [[ -d "$HERDR_SRC" ]] || die "herdr source not found: $HERDR_SRC"
    echo "+ installing herdr from $HERDR_SRC"
    cargo install --locked --path "$HERDR_SRC"
  else
    die "herdr is not on PATH. Install it first, or pass --install --herdr-src=<path>."
  fi
fi

mkdir -p "$INSTALL_DIR"
ln -sfn "$REPO_ROOT/scripts/herdr_pane.sh" "$INSTALL_DIR/agent-sandbox-herdr"

herdr_version="$(herdr --version 2>/dev/null || echo "(version unavailable)")"
echo "herdr:          $herdr_version"
echo "agent-sandbox:  $(command -v agent-sandbox)"
echo "pane wrapper:   $INSTALL_DIR/agent-sandbox-herdr"
echo "sandbox:        $SANDBOX_DIR"

if [[ -n "$PROVIDER" ]]; then
  echo ""
  echo "Pane command:"
  echo "  cd $SANDBOX_DIR"
  echo "  agent-sandbox-herdr --provider=$PROVIDER"
else
  echo ""
  echo "Pane command (add your provider):"
  echo "  cd $SANDBOX_DIR"
  echo "  agent-sandbox-herdr --provider=pi"
fi

cat <<'EOF'

Next:
  1. Start herdr on this host with its normal command.
  2. Open a pane in the sandbox directory.
  3. Run the pane command above.
  4. Connect to the same herdr server from the phone or the desktop.

Detach from the agent with Docker's detach keys (Ctrl-P Ctrl-Q). The agent
keeps running; run the same pane command to attach again. Stop it with
make stop in the sandbox directory.
EOF
