#!/usr/bin/env bash
# scripts/session_lifecycle_worker.sh
#
# Owns the host side of a detached agent session. The start path spawns this
# script with `setsid --fork`, so herdr or any other attach client can die
# without taking the worker with it. The worker waits for the agent container,
# then tears the session down and records the stop.
#
# The container keeps its own exit-time session export. This worker does not
# enter the container and does not duplicate that export.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$REPO_ROOT/src/build/compose.sh"
source "$REPO_ROOT/src/libs/session_inventory.sh"
source "$REPO_ROOT/src/libs/session_hints.sh"
source "$REPO_ROOT/src/libs/cli.sh"

usage() {
  cat <<'EOF'
Usage: session_lifecycle_worker.sh --name=<n> --sandbox=<path> --compose=<file> \
  --session-id=<id> --container=<name> --pidfile=<path>

Internal entrypoint. Started by run_agent.sh in headless mode.
EOF
}

PROJECT_NAME=""
SANDBOX_DIR=""
COMPOSE_FILE=""
SESSION_ID=""
CONTAINER=""
PIDFILE=""

_CLI_UNKNOWN_WORD="Unknown flag"
parse_args usage \
  --name=PROJECT_NAME \
  --sandbox=SANDBOX_DIR \
  --compose=COMPOSE_FILE \
  --session-id=SESSION_ID \
  --container=CONTAINER \
  --pidfile=PIDFILE \
  -- "$@"
[ $? -eq 2 ] && exit 0

if [[ -z "$PROJECT_NAME" || -z "$SANDBOX_DIR" || -z "$COMPOSE_FILE" \
   || -z "$SESSION_ID" || -z "$CONTAINER" || -z "$PIDFILE" ]]; then
  echo "Error: --name, --sandbox, --compose, --session-id, --container and --pidfile are required" >&2
  exit 1
fi

compose_args "$PROJECT_NAME" "$SANDBOX_DIR" "$COMPOSE_FILE" "$SESSION_ID"

mkdir -p "$(dirname "$PIDFILE")"
printf '%s\n' "$$" > "$PIDFILE"

# shellcheck disable=SC2317  # invoked via trap
finish() {
  local rc=$?
  trap - EXIT
  echo "+ lifecycle worker: agent ended; tearing down session $SESSION_ID"
  session_teardown
  session_log_set "$SESSION_ID" last_stopped "$(date -u +%Y%m%d-%H%M%S)"
  session_end_hints "$SANDBOX_DIR" "$SESSION_ID"
  rm -f "$PIDFILE"
  exit "$rc"
}
trap finish EXIT
trap 'exit 143' TERM
trap 'exit 130' INT
trap 'exit 129' HUP

echo "lifecycle worker $$ waiting on $CONTAINER"
docker wait "$CONTAINER" >/dev/null 2>&1 || true
echo "lifecycle worker: $CONTAINER exited"
