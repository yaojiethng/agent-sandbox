#!/usr/bin/env bash
# scripts/attach.sh
#
# Attach to a running agent session. This is a client only: it never starts a
# container, never tears one down, and never writes the session stop record.
#
# Usage:
#   attach.sh --sandbox=<path> [--session-id=<id>] [--env=<path>]

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$REPO_ROOT/src/libs/common.sh"
source "$REPO_ROOT/src/libs/cli.sh"
source "$REPO_ROOT/src/libs/env_resolve.sh"
source "$REPO_ROOT/src/libs/session_env.sh"
source "$REPO_ROOT/src/libs/session_inventory.sh"

usage() {
  cat <<'EOF'
Usage: attach.sh --sandbox=<path> [--session-id=<id>] [--env=<path>] [--check]

Attach to a running agent session. With one running session, --session-id may
be omitted. Detaching leaves the session running.

Flags:
  --session-id=<id>  attach to this session
  --sandbox=<path>   sandbox directory (required)
  --env=<path>       .env file: absolute, or relative to the sandbox directory
  --name=<n>         project name (resolved from .env when omitted)
  --project=<path>   project directory (resolved from .env when omitted)
  --check            print the running session id and exit; 1 none, 2 ambiguous
EOF
}

SESSION_ID_ARG=""
CHECK=false
ENV_REL=""
PROJECT_NAME=""
PROJECT_DIR=""
SANDBOX_DIR=""

_CLI_UNKNOWN_WORD="Unknown flag"
parse_args usage \
  --session-id=SESSION_ID_ARG \
  --check:CHECK \
  --env=ENV_REL \
  --name=PROJECT_NAME \
  --project=PROJECT_DIR \
  --sandbox=SANDBOX_DIR \
  -- "$@"
[ $? -eq 2 ] && exit 0

if [[ -z "$SANDBOX_DIR" ]]; then
  echo "Error: --sandbox is required." >&2
  usage >&2
  exit 1
fi

if ! canon_dir="$(sandbox_dir_canon "$SANDBOX_DIR")"; then exit 1; fi
SANDBOX_DIR="$canon_dir"

if ! env_resolve_identity "$PROJECT_NAME" "$PROJECT_DIR" "$SANDBOX_DIR" "${ENV_REL:-}"; then
  exit 1
fi

if [[ -z "$PROJECT_NAME" ]]; then
  echo "Error: could not resolve the project name for $SANDBOX_DIR" >&2
  exit 1
fi

# _container_running CONTAINER  --  true only when docker reports the agent
# container running. A missing container is not an error here; the caller
# turns it into the no-session message.
_container_running() {
  local container="$1" running
  running="$(docker inspect --format '{{.State.Running}}' "$container" 2>/dev/null || true)"
  [[ "$running" == "true" ]]
}

_attach_or_check() {
  local sid="$1" agent="$2"
  if [[ "$CHECK" == true ]]; then
    printf '%s\n' "$sid"
    exit 0
  fi
  exec docker attach --sig-proxy=false "$agent"
}

if [[ -n "$SESSION_ID_ARG" ]]; then
  RECORD_FILE="$SANDBOX_DIR/.compose/$SESSION_ID_ARG.yml"
  if [[ ! -f "$RECORD_FILE" ]]; then
    if [[ "$CHECK" == true ]]; then exit 1; fi
    echo "Error: no session record found for session-id '$SESSION_ID_ARG'." >&2
    echo "  Expected: $RECORD_FILE" >&2
    exit 1
  fi
  provider="$(record_provider "$RECORD_FILE")"
  if [[ -z "$provider" ]]; then
    echo "Error: could not recover the provider from $RECORD_FILE" >&2
    exit 1
  fi
  session_env_names "$PROJECT_NAME" "$provider" "$SANDBOX_DIR" "$SESSION_ID_ARG"
  AGENT="$AGENT_CONTAINER_NAME"
  if ! _container_running "$AGENT"; then
    if [[ "$CHECK" == true ]]; then exit 1; fi
    echo "Error: session '$SESSION_ID_ARG' is not running." >&2
    exit 1
  fi
  _attach_or_check "$SESSION_ID_ARG" "$AGENT"
fi

RUNNING_IDS=()
while IFS='|' read -r sid provider _ts _branch; do
  [[ -n "$sid" && -n "$provider" ]] || continue
  session_env_names "$PROJECT_NAME" "$provider" "$SANDBOX_DIR" "$sid"
  AGENT="$AGENT_CONTAINER_NAME"
  if _container_running "$AGENT"; then
    RUNNING_IDS+=("$sid")
  fi
done < <(enumerate_records)

case "${#RUNNING_IDS[@]}" in
  0)
    if [[ "$CHECK" == true ]]; then exit 1; fi
    echo "Error: no running agent session found for $SANDBOX_DIR." >&2
    echo "  Start one with: agent-sandbox start --headless ..." >&2
    exit 1
    ;;
  1)
    sid="${RUNNING_IDS[0]}"
    RECORD_FILE="$SANDBOX_DIR/.compose/$sid.yml"
    provider="$(record_provider "$RECORD_FILE")"
    session_env_names "$PROJECT_NAME" "$provider" "$SANDBOX_DIR" "$sid"
    _attach_or_check "$sid" "$AGENT_CONTAINER_NAME"
    ;;
  *)
    if [[ "$CHECK" == true ]]; then exit 2; fi
    echo "Error: more than one session is running; pass --session-id=<id>." >&2
    printf '  Running session ids: %s\n' "${RUNNING_IDS[*]}" >&2
    exit 1
    ;;
esac
