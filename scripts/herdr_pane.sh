#!/usr/bin/env bash
# scripts/herdr_pane.sh
#
# The one command a herdr pane runs. It attaches to an existing session, or
# starts a headless session and then attaches. The lifecycle worker stays
# outside herdr's process session, so killing the pane leaves the agent alive.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$REPO_ROOT/src/libs/cli.sh"

usage() {
  cat <<'EOF'
Usage: herdr_pane.sh [--provider=<n>] [--sandbox=<path>] [--env=<path>]

Run this inside a herdr pane, from the sandbox directory.

If a session is running, attach to it.
If none is running, start a headless session with --provider and attach.

Flags:
  --provider=<n>   provider for a new session (or set PROVIDER)
  --sandbox=<path> sandbox directory (default: current directory)
  --env=<path>     .env file: absolute, or relative to the sandbox directory
EOF
}

PROVIDER="${PROVIDER:-}"
SANDBOX_DIR=""
ENV_REL=""

_CLI_UNKNOWN_WORD="Unknown flag"
parse_args usage \
  --provider=PROVIDER \
  --sandbox=SANDBOX_DIR \
  --env=ENV_REL \
  -- "$@"
[ $? -eq 2 ] && exit 0

if ! command -v agent-sandbox >/dev/null 2>&1; then
  echo "Error: agent-sandbox is not on PATH." >&2
  echo "  From the agent-sandbox repository: make install" >&2
  exit 1
fi

SANDBOX_DIR="${SANDBOX_DIR:-$PWD}"
if [[ ! -f "$SANDBOX_DIR/.env" ]]; then
  echo "Error: no .env in $SANDBOX_DIR." >&2
  echo "  Run this from the onboarded sandbox directory, or pass --sandbox=<path>." >&2
  exit 1
fi

env_args=()
[[ -n "$ENV_REL" ]] && env_args=("--env=$ENV_REL")

# 0 running, 1 none, 2 ambiguous. --check is silent on 1 and 2.
sid=""
rc=0
sid="$(agent-sandbox attach --check --sandbox="$SANDBOX_DIR" "${env_args[@]}" 2>/dev/null)" || rc=$?

case "$rc" in
  0)
    exec agent-sandbox attach --session-id="$sid" --sandbox="$SANDBOX_DIR" "${env_args[@]}"
    ;;
  1)
    if [[ -z "$PROVIDER" ]]; then
      echo "Error: no session is running and no provider was given." >&2
      echo "  Run: herdr_pane.sh --provider=pi" >&2
      echo "  or:  PROVIDER=pi herdr_pane.sh" >&2
      exit 1
    fi
    agent-sandbox start --headless \
      --provider="$PROVIDER" \
      --sandbox="$SANDBOX_DIR" \
      "${env_args[@]}"
    exec agent-sandbox attach --sandbox="$SANDBOX_DIR" "${env_args[@]}"
    ;;
  2)
    echo "Error: more than one session is running." >&2
    echo "  Attach explicitly: agent-sandbox attach --session-id=<id>" >&2
    exit 1
    ;;
  *)
    echo "Error: attach --check failed (exit $rc)." >&2
    exit 1
    ;;
esac
