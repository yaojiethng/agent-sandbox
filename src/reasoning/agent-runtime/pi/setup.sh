# Sourced by run_agent.sh, never executed, so it carries no shebang.
# shellcheck disable=SC2148
# agent-runtime/pi/setup.sh
# Host-side hook, sourced by run_agent.sh before compose generation.
#
# The bridge holds the single-poller lock at runtime: it waits while another
# bridge holds it and takes it when the holder has gone stale. There is no
# check here, because a host-side copy of that rule can only see a file: it
# cannot tell a live bridge from one whose container was stopped, and it refused
# the operator's own next start with a dead session's lock.

if [[ "${MODE:-}" == "serve" ]]; then
  # Docker creates a missing bind-mount source as root, and the container runs
  # as the host user, so a directory created that way is unwritable and the
  # bridge dies on its first write. Create it here, as the operator, and say so
  # plainly if it already exists with the wrong owner.
  state_dir="$SANDBOX_DIR/.pi/telegram"
  mkdir -p "$state_dir" 2>/dev/null || true
  if [[ ! -w "$state_dir" ]]; then
    echo "Error: $state_dir is not writable by $(id -un)." >&2
    echo "  Docker creates a missing bind source as root. Fix it once with:" >&2
    echo "    sudo chown -R \$(id -u):\$(id -g) \"$state_dir\"" >&2
    return 1
  fi
fi

return 0
