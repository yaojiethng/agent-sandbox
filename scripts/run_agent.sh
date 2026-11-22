#!/usr/bin/env bash
# scripts/run_agent.sh
# Owns the full provider container lifecycle for a single agent session.
# Called by scripts/start_agent.sh after pre-flight and snapshot pipeline.
#
# Usage:
#   ./run_agent.sh <mode> --name=<project_name> --sandbox=<path> --env=<path> --provider=<n> --delivery=copy|mount
#
# Modes:
#   standard    --  agent TUI attached to terminal
#   headless    --  agent runs detached; attach later with agent-sandbox attach
#   serve       --  provider serve mode, companion services started
#   dry-run     --  e2e check: rebuild current source, fresh + resume passes, verify, teardown
#
# Provider config lifecycle (all modes except dry-run):
#   provision: provider-entrypoint.sh copies the image's config template
#              (/opt/workflow/agent/config/) into AGENT_HOME before the agent
#              starts. Nothing is copied out; the state that persists lives in
#              the subdirectories the provider overlay bind-mounts from
#              $SANDBOX_DIR/.<provider>/agent/.
#
# Host identity for UID mapping
# Compose file assembly follows deterministic conventions:
#   base:             src/build/docker-compose.yml
#   delivery overlay: src/build/docker-compose.copy.yml | src/build/docker-compose.mount.yml
#                     (passed explicitly as --delivery by every caller)
#   provider overlay: src/reasoning/agent-runtime/<n>/docker-compose.<n>.yml  (merged if exists)
#   mode overlay:
#     dry-run:        src/build/docker-compose.dry-run.yml
#     serve:          src/reasoning/agent-runtime/<n>/docker-compose.serve.yml
#
# Provider hooks:
#   providers/<n>/setup.sh  (sourced if exists, before compose generation)
#   If setup.sh exits non-zero, the session aborts with a clear error attributing
#   the failure to the provider setup hook.
#
# Separation:
#   scripts/   --  control flow; entry points and session orchestration
#   libs/      --  reusable utility functions; no control flow

set -euo pipefail

# -------------------------
# Paths
# -------------------------
# REPO_ROOT assumes this script lives at scripts/
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

source "$REPO_ROOT/src/build/image.sh"
source "$REPO_ROOT/scripts/build.sh"
source "$REPO_ROOT/src/build/compose.sh"
source "$REPO_ROOT/src/libs/session_inventory.sh"
source "$REPO_ROOT/src/libs/session_hints.sh"
source "$REPO_ROOT/src/libs/cli.sh"

# -------------------------
# Usage
# -------------------------
usage() {
  cat <<EOF
Usage: agent-sandbox run <mode> --name=<name> --sandbox=<path> --env=<path> --provider=<n> --delivery=copy|mount [options]

Owns the provider container lifecycle for one session. Called by
start_agent.sh (new session) and resume_agent.sh (existing session).

Modes:
  standard    Agent TUI attached to terminal
  headless    Agent runs detached; attach later with agent-sandbox attach
  serve       Provider serve mode, companion services started
  dry-run     End-to-end check: rebuild, fresh + resume passes, verify, teardown

Required:
  --name=<name>          Project name
  --sandbox=<path>       Path to the sandbox directory
  --env=<path>           Session .env file
  --provider=<n>         Provider name
  --delivery=copy|mount  Delivery type

Options:
  --reset-volume         Seed the session volume before starting
  --flatten              Flattened history: git-init baseline, no host history
EOF
}

# -------------------------
# Args
# -------------------------
MODE="${1:-}"
shift || true

if [[ -z "$MODE" ]]; then
  echo "Usage: $0 <mode:standard|dry-run|serve> --name=<n> --sandbox=<path> --env=<path> --provider=<n> --delivery=copy|mount [--flatten]"
  exit 1
fi

# -------------------------
# Flag parsing
# -------------------------
PROJECT_NAME=""
SANDBOX_DIR=""
ENV_FILE=""
PROVIDER_NAME=""
RESET_VOLUME=false
export RESET_VOLUME
DELIVERY=""
# FLATTEN: false/empty = full history (native .git copy, the default); true =
# flattened history (git-init baseline, no host history). Passed as the
# argument to internal functions and stamped into the session record; never
# read from ambient env downstream (same rule as DELIVERY).
FLATTEN=false

_CLI_UNKNOWN_WORD="Unknown flag"
parse_args usage \
  --name=PROJECT_NAME \
  --sandbox=SANDBOX_DIR \
  --env=ENV_FILE \
  --provider=PROVIDER_NAME \
  --reset-volume:RESET_VOLUME \
  --flatten:FLATTEN \
  --delivery=DELIVERY \
  -- "$@"
[ $? -eq 2 ] && exit 0
case "$DELIVERY" in
  copy|mount) ;;
  *)
    echo "Error: invalid --delivery: $DELIVERY (expected 'copy' or 'mount')" >&2
    exit 1
    ;;
esac

if [[ -z "$PROJECT_NAME" || -z "$SANDBOX_DIR" || -z "$ENV_FILE" || -z "$PROVIDER_NAME" ]]; then
  echo "Error: --name, --sandbox, --env, and --provider are required"
  exit 1
fi

# FLATTEN reaches the compose record and the seeder via the process env, not
# the environment of downstream scripts. Exported here once (ingest once rule);
# compose.sh stamps it into the sandbox service env and the seeder service
# binds it as SEED_FLATTEN.
export FLATTEN

# Delivery type  --  passed explicitly as --delivery by the caller (start_agent
# computes the default at ingestion; resume_agent recovers it from the session
# record). run_agent never reads it from the environment and never defaults it:
# a silently-propagated default would let a mount session resume as copy.
# Checked with the other required flags so a forgotten --delivery fails before
# any side effect (provider setup hook, directories).
if [[ -z "$DELIVERY" ]]; then
  echo "Error: --delivery is required (copy|mount); the caller must state it, not inherit it" >&2
  exit 1
fi

# -------------------------
# SERVE_PORT resolution
# -------------------------
# Consumed by the serve-mode echo below; compose
# interpolation reads the process env directly and the provider serve overlays
# carry the same fallback. The warning is serve-mode-only: in standard/dry-run
# the port is irrelevant and the warning would be noise.
#
# SERVE_PORT works on any host port in the allowable range; the value 46553
# was picked arbitrarily at first implementation so the default is stable
# across providers. It carries no contract meaning -- override it via
# SERVE_PORT in .env; never pin an invariant to its exact value.
SERVE_PORT_DEFAULT=46553
if [[ -z "${SERVE_PORT:-}" ]]; then
  SERVE_PORT="$SERVE_PORT_DEFAULT"
  if [[ "$MODE" == "serve" ]]; then
    echo "Warning: SERVE_PORT is not set in .env  --  falling back to default ($SERVE_PORT_DEFAULT)"
  fi
fi

# -------------------------
# Provider setup hook
# -------------------------
# Sources providers/<n>/setup.sh if it exists.
# setup.sh is responsible for exporting provider-specific vars needed before
# compose generation.
# If setup.sh exits non-zero, the session aborts with an attribution message.
PROVIDER_SETUP="$REPO_ROOT/src/reasoning/agent-runtime/$PROVIDER_NAME/setup.sh"

if [[ -f "$PROVIDER_SETUP" ]]; then
  # The setup path is provider-selected and validated by the -f check;
# ShellCheck cannot follow it statically.
# shellcheck disable=SC1090
if ! source "$PROVIDER_SETUP"; then
    echo "Error: provider setup hook failed: $PROVIDER_SETUP"
    echo "  Fix the error in src/reasoning/agent-runtime/$PROVIDER_NAME/setup.sh before retrying."
    exit 1
  fi
fi

# -------------------------
# Provider config directory
# -------------------------
# Ensure provider config dir exists with correct ownership before Docker mounts it.
# Docker creates missing bind mount sources as root-owned; pre-creating avoids
# permission failures when the entrypoint seeds AGENT_HOME.
mkdir -p "$SANDBOX_DIR/.$PROVIDER_NAME"

# -------------------------
# Host identity for UID mapping
export HOST_UID
HOST_UID="$(id -u)"
export HOST_GID
HOST_GID="$(id -g)"

# Compose file assembly
# -------------------------
# The compose file set is selected at generation time per delivery type
# (passed explicitly as --delivery by every caller): base template + delivery overlay +
# provider overlay (if present) + mode overlay (dry-run/serve). The delivery
# overlay carries the per-delivery wiring: copy -> named volume (content is
# host-side seeded, no snapshot mount); mount -> worktree bind mount
# (docker-compose.copy.yml /.mount.yml).
COMPOSE_TEMPLATE="$REPO_ROOT/src/build/docker-compose.yml"
COPY_OVERLAY="$REPO_ROOT/src/build/docker-compose.copy.yml"
MOUNT_OVERLAY="$REPO_ROOT/src/build/docker-compose.mount.yml"
DRY_RUN_OVERLAY="$REPO_ROOT/src/build/docker-compose.dry-run.yml"
PROVIDER_OVERLAY="$REPO_ROOT/src/reasoning/agent-runtime/$PROVIDER_NAME/docker-compose.${PROVIDER_NAME}.yml"
SERVE_OVERLAY="$REPO_ROOT/src/reasoning/agent-runtime/$PROVIDER_NAME/docker-compose.serve.yml"

if [[ ! -f "$COMPOSE_TEMPLATE" ]]; then
  echo "Error: compose template not found: $COMPOSE_TEMPLATE"
  echo "  The agent-sandbox repo may be incomplete or out of date."
  exit 1
fi

# Mount delivery worktree  --  single shared host worktree per sandbox.
# resolve_and_init (the caller) already set and exported WORKTREE_DIR
# before exec'ing this script; only the mount overlay reads it.

COMPOSE_FILES=("$COMPOSE_TEMPLATE")

# Delivery overlay  --  selected by DELIVERY.
if [[ "$DELIVERY" == "copy" ]]; then
  if [[ ! -f "$COPY_OVERLAY" ]]; then
    echo "Error: copy delivery overlay not found: $COPY_OVERLAY" >&2
    exit 1
  fi
  COMPOSE_FILES+=("$COPY_OVERLAY")
else
  if [[ ! -f "$MOUNT_OVERLAY" ]]; then
    echo "Error: mount delivery overlay not found: $MOUNT_OVERLAY" >&2
    exit 1
  fi
  COMPOSE_FILES+=("$MOUNT_OVERLAY")
fi

# Provider overlay is optional  --  merged if present.
if [[ -f "$PROVIDER_OVERLAY" ]]; then
  COMPOSE_FILES+=("$PROVIDER_OVERLAY")
fi

case "$MODE" in
  dry-run)
    if [[ ! -f "$DRY_RUN_OVERLAY" ]]; then
      echo "Error: dry-run overlay not found: $DRY_RUN_OVERLAY"
      exit 1
    fi
    # Call-scoped only: compose_generate's {{VAR}} substitution reads these
    # during its invocation, and no export reaches the wider environment, so
    # the dry-run script paths never linger as harness-written env.
    DRY_RUN_SCRIPT="$(realpath "$REPO_ROOT/scripts/dry_run_reasoning.sh")"
    DRY_RUN_CAPABILITY_SCRIPT="$(realpath "$REPO_ROOT/scripts/dry_run_capability.sh")"
    COMPOSE_FILES+=("$DRY_RUN_OVERLAY")
    ;;
  serve)
    if [[ ! -f "$SERVE_OVERLAY" ]]; then
      echo "Error: serve overlay not found: $SERVE_OVERLAY"
      echo "  Expected at src/reasoning/agent-runtime/$PROVIDER_NAME/docker-compose.serve.yml"
      exit 1
    fi
    COMPOSE_FILES+=("$SERVE_OVERLAY")
    ;;
  standard|headless)
    ;;
esac

# Persist the merged compose file at a stable path in the sandbox so the
# session's compose configuration survives for inspection and compose-aware
# tooling after the run (docker compose -f .compose/<session-id>.yml ...). Named
# by SESSION_ID  --  resume reuses the same SESSION_ID and overwrites; each unique
# session leaves one record. SESSION_ID is always exported by start_agent.sh;
# fall back to the sandbox-dir hash (as compose_args does) for direct
# invocation. Containers mount only SANDBOX_DIR subdirectories, so this file
# is never visible in the agent workspace.
COMPOSE_DIR="$SANDBOX_DIR/.compose"
mkdir -p "$COMPOSE_DIR"
if [[ -n "${SESSION_ID:-}" ]]; then
  COMPOSE_OUT="$COMPOSE_DIR/$SESSION_ID.yml"
else
  COMPOSE_OUT="$COMPOSE_DIR/$(echo "$SANDBOX_DIR" | sha256sum | cut -c1-6).yml"
fi

# Teardown runs on every exit after TEARDOWN_NEEDED is set  --  agent
# completion, agent failure, compose up failure, sandbox-wait failure, the
# armed dry-run branch  --  so containers and network never leak. The pre-run
# cleanup (stop-previous-project), headless, and flag-error exits happen before
# TEARDOWN_NEEDED is set and are therefore not re-torn-down. The persisted
# compose file is intentionally kept (session record), not removed here.
# shellcheck disable=SC2317  # invoked via trap, not called directly
_session_cleanup() {
  [[ "${TEARDOWN_NEEDED:-}" == "1" ]] || return 0
  echo "+ tearing down..."
  # Dry-run sessions (session_is_dry_run) destroy the volume too: nothing is
  # kept from a dry-run, on any path -- compose_dry_run's inline destroys and
  # this trap must agree. `down -v` after an inline destroy is idempotent.
  if [[ -n "${SESSION_ID:-}" ]] && session_is_dry_run "${SESSION_ID}"; then
    session_destroy
  else
    session_teardown
  fi
  # Record the stop in the per-session activity log (time since last stop is
  # shown by `make resume --list`). Only the post-session teardown (TEARDOWN_NEEDED)
  # writes it -- NOT the pre-run cleanup -- so a session isn't marked stopped
  # before it has started. Dry-run ids are dry-run machinery, not sessions:
  # they get no activity log and no resume hint.
  if [[ -n "${SESSION_ID:-}" ]] && ! session_is_dry_run "${SESSION_ID}"; then
    session_log_set "$SESSION_ID" last_stopped "$(date -u +%Y%m%d-%H%M%S)"
    session_end_hints "$SANDBOX_DIR" "$SESSION_ID"
  fi
}
trap _session_cleanup EXIT

# Call-scoped handoff: the substitution inside compose_generate sees the two
# dry-run paths for this call only. No harness-written env persists.
DRY_RUN_SCRIPT="${DRY_RUN_SCRIPT:-}" DRY_RUN_CAPABILITY_SCRIPT="${DRY_RUN_CAPABILITY_SCRIPT:-}" \
  compose_generate "$COMPOSE_OUT" "$PROJECT_NAME" "$PROVIDER_NAME" "${COMPOSE_FILES[@]}"

# -------------------------
# Compose args
# -------------------------
compose_args "$PROJECT_NAME" "$SANDBOX_DIR" "$COMPOSE_OUT" "${SESSION_ID:-}"

# -------------------------
# Volume seed (copy delivery, fresh start)
# -------------------------
# start_agent.sh always runs with --reset-volume (fresh session); resume never
# does. So RESET_VOLUME=true marks exactly the fresh-init case: the sandbox
# volume does not exist yet and must be seeded before the sandbox container
# starts. The seeder (src/capability/seed_volume.sh, helper-container
# transport) fills the volume; its exit code is the readiness signal.
seed_sandbox_volume() {
  if [[ -z "${PROJECT_DIR:-}" ]]; then
    echo "Error: PROJECT_DIR is not set  --  cannot seed the volume" >&2
    return 1
  fi
  # The seeder's exit code is the only readiness signal (ADR completion-signal
  # block): event-driven wait via `compose run`, bounded by a hard timeout. On
  # failure the session volume is discarded  --  a half-seeded volume must
  # never boot. The sandbox container is created by the normal start flow
  # afterward; the healthcheck then passes immediately (the seeder wrote .git).
  local seed_timeout="${SEED_TIMEOUT:-300}"
  # The seeder's output is written to a log beside the session's compose file:
  # the volume is discarded below, so the log is the only record left when a
  # start fails. It is not echoed live -- a failed object-store probe can dump
  # hundreds of lines, and the log is the place to read them. The start names
  # the file on failure and replays it on success (short: the completion line
  # and any non-blocking warnings).
  local seed_log="${COMPOSE_OUT%.yml}.seed.log"
  local rc=0
  # -T + closed stdin: compose run allocates a TTY and attaches stdin by
  # default; from the non-interactive start pipeline that attach never closes
  # and compose hangs after the container exits (observed live, handover
  # 20260904-05). Non-interactive run lets the exit code propagate.
  timeout "$seed_timeout" docker compose "${COMPOSE_ARGS[@]}" run --rm -T seeder \
    >"$seed_log" 2>&1 < /dev/null || rc=$?
  if (( rc != 0 )); then
    if (( rc == 124 )); then
      echo "Error: seeder timed out after ${seed_timeout}s  --  aborting start" >&2
    else
      echo "Error: seeder failed (exit $rc)  --  aborting start" >&2
    fi
    if [[ -s "$seed_log" ]]; then
      echo "  Seeder output: $seed_log" >&2
    else
      echo "  The seeder printed nothing; exit $rc is the only signal." >&2
      echo "  Re-run it by hand, keeping the container for inspection:" >&2
      { printf '    docker compose'; printf ' %q' "${COMPOSE_ARGS[@]}";
        printf ' run --no-deps --name seed-debug seeder\n'; } >&2
    fi
    echo "  Discarding the session volume." >&2
    docker compose "${COMPOSE_ARGS[@]}" down --volumes --remove-orphans --timeout 10 >/dev/null 2>&1 || true
    return 1
  fi
  if [[ -s "$seed_log" ]]; then cat "$seed_log"; fi
  echo "Sandbox volume seeded and verified."
}

if [[ "$RESET_VOLUME" == "true" && "$DELIVERY" == "copy" ]]; then
  echo "+ seeding sandbox volume..."
  seed_sandbox_volume || exit 1
fi

# -------------------------
# Mode dispatch
# -------------------------
case "$MODE" in
  dry-run)
    echo "Running dry-run..."
    # Arm the EXIT trap so an abnormal exit (signal, early failure) still tears
    # the dry-run project down. compose_dry_run destroys containers, network,
    # and volume (session_destroy) on every path through it -- failure paths
    # included -- so when it returns normally the flag is already cleared and
    # the trap is a no-op; on its failure return, set -e exits before the flag
    # is cleared and the trap re-runs teardown (harmless: already down).
    TEARDOWN_NEEDED=1
    compose_dry_run "$DRY_RUN_SCRIPT" "$DRY_RUN_CAPABILITY_SCRIPT" "$SANDBOX_DIR"
    TEARDOWN_NEEDED=0
    exit 0
    ;;

  serve|standard|headless)
    # Handled below
    ;;

  *)
    echo "Error: unsupported mode '$MODE'. Supported modes: standard, headless, serve, dry-run"
    exit 1
    ;;
esac

# -------------------------
# Run
# -------------------------
if [[ "$RESET_VOLUME" == "true" ]]; then
  # start_agent.sh already removed old volumes for this sandbox dir.
  # Skip compose teardown  --  the new compose project (by SESSION_ID) doesn't
  # exist yet, and the old project used a different SESSION_ID.
  :
else
  session_teardown
fi

# The mode branch only runs the session; the EXIT trap (_session_cleanup)
# ends it. The foreground modes block until the agent session is over (serve:
# docker wait returns on make stop; standard: compose run returns when the
# agent exits). Headless returns after spawning the detached worker, which
# owns the wait and teardown.
agent_rc=0
TEARDOWN_NEEDED=1
# Session is now actively running: record last_started and clear last_stopped so
# `make resume --list` shows the session as in-use (LAST_USED = ---) rather than
# its last stop. Skipped for dry-run, which exits before this point.
if [[ -n "${SESSION_ID:-}" ]]; then
  session_log_set "$SESSION_ID" last_started "$(date -u +%Y%m%d-%H%M%S)"
  session_log_set "$SESSION_ID" last_stopped ""
fi
if [[ "$MODE" == "serve" ]]; then
  echo "Starting agent: $PROJECT_NAME (serve mode)"
  # < /dev/null: protects against external compose/docker behavior -- compose v5
  # may block on an interactive prompt (volume/config mismatch) and must not
  # hang this unattended path waiting on a TTY answer. --progress quiet:
  # suppress the resource progress table at source.
  docker compose "${COMPOSE_ARGS[@]}" --progress quiet up -d < /dev/null
  echo "Stop with: make stop"
  echo "Interactive web running on http://127.0.0.1:${SERVE_PORT}"

  # Wait for the agent container to exit (triggered by make stop / docker stop).
  # Keeps run_agent.sh alive so teardown runs after the provider entrypoint has
  # finished.
  # The container's exit code on make stop is SIGTERM/SIGKILL (137/143)  --  not
  # a session result  --  so it is swallowed here and serve exits 0 (teardown is
  # handled by run_agent.sh's own EXIT trap, _session_cleanup).
  docker wait "$AGENT_CONTAINER_NAME" >/dev/null 2>&1 || true

elif [[ "$MODE" == "headless" ]]; then
  if [[ -z "${SESSION_ID:-}" ]]; then
    echo "Error: headless mode requires SESSION_ID" >&2
    exit 1
  fi

  LIFECYCLE_LOG="${COMPOSE_OUT%.yml}.lifecycle.log"
  LIFECYCLE_PIDFILE="${COMPOSE_OUT%.yml}.lifecycle.pid"
  if [[ -f "$LIFECYCLE_PIDFILE" ]]; then
    existing_pid="$(cat "$LIFECYCLE_PIDFILE" 2>/dev/null || true)"
    if [[ -n "$existing_pid" ]] && kill -0 "$existing_pid" 2>/dev/null; then
      echo "Error: a lifecycle worker is already running for session $SESSION_ID (pid $existing_pid)" >&2
      TEARDOWN_NEEDED=0
      exit 1
    fi
  fi

  echo "Starting agent: $PROJECT_NAME (headless mode)"
  docker compose "${COMPOSE_ARGS[@]}" --progress quiet up -d sandbox < /dev/null
  compose_sandbox_wait
  docker compose "${COMPOSE_ARGS[@]}" --progress quiet up -d agent < /dev/null

  session_log_set "$SESSION_ID" mode headless
  : > "$LIFECYCLE_LOG"

  echo "Headless session started: $SESSION_ID"
  echo "Attach with: agent-sandbox attach --session-id=$SESSION_ID"
  echo "Lifecycle log: $LIFECYCLE_LOG"

  if ! setsid --fork bash "$REPO_ROOT/scripts/session_lifecycle_worker.sh" \
      --name="$PROJECT_NAME" \
      --sandbox="$SANDBOX_DIR" \
      --compose="$COMPOSE_OUT" \
      --session-id="$SESSION_ID" \
      --container="$AGENT_CONTAINER_NAME" \
      --pidfile="$LIFECYCLE_PIDFILE" \
      >>"$LIFECYCLE_LOG" 2>&1 < /dev/null; then
    echo "Error: failed to start the lifecycle worker" >&2
    exit 1
  fi

  # The worker owns teardown from here. Disarm the parent trap and return.
  TEARDOWN_NEEDED=0
  exit 0

else
  echo "Starting agent: $PROJECT_NAME"
  echo "+ starting sandbox..."
  # < /dev/null: protects against external compose/docker behavior. Compose v5
  # prompts interactively to recreate a volume whose config no longer matches
  # the regenerated compose file (stale-session resume). On this unattended
  # path the harness must never destroy a session volume via an unanswered
  # prompt; non-interactive stdin makes compose keep the existing volume. Same
  # class as the seeder < /dev/null guard (handover 20260904-05).
  # --progress quiet: compose suppresses its resource progress table at source,
  # so no stdout filter is needed here.
  docker compose "${COMPOSE_ARGS[@]}" --progress quiet up -d sandbox < /dev/null

  compose_sandbox_wait

  echo "+ attaching to agent..."
  # Capture the agent's exit code instead of letting set -e abort: teardown
  # (via the EXIT trap) must run even when the agent fails (containers +
  # network leak otherwise), and the rc is propagated to the caller below.
  docker compose "${COMPOSE_ARGS[@]}" run --rm --name "$AGENT_CONTAINER_NAME" agent || agent_rc=$?
fi

# Exit semantics: standard propagates the agent's exit code; serve exits 0
# (its session ends via make stop, not agent completion). Teardown already
# ran in the EXIT trap (_session_cleanup).
#
# 137 and 143 are the container ending by signal, which is what make stop does
# and is not a session result. They are reported and mapped to 0, so a
# deliberate stop does not present as a make error. Any other code still
# propagates.
case "$agent_rc" in
  137|143)
    echo "+ the agent ended by signal (exit ${agent_rc}); a stop is not a session failure"
    agent_rc=0
    ;;
esac
exit "$agent_rc"