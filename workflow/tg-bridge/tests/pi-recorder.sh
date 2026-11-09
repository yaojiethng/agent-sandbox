#!/usr/bin/env bash
printf '%s\n' "$$" >> "${HARNESS_AGENT_PID_FILE:-/tmp/tg-bridge-agents.pid}"
exec sleep 60
