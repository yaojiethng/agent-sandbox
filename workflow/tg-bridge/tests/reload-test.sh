#!/usr/bin/env bash
# The reload contract: a reload stops the agent and releases the lock, an
# unparseable candidate is refused without touching the live bridge, and the
# supervisor reaps the bridge's process group and falls back to the baked copy.
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
# shellcheck source=lib.sh
source "$HERE/lib.sh"
COUNTS="${1:-/dev/null}"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
STATE="$WORK/state"
mkdir -p "$STATE"
printf '{"userId":1,"lastChatId":1}\n' > "$STATE/binding.json"
printf '{"startedAt":"2026-11-06T00:00:00.000Z","pid":1}\n' > "$STATE/run.json"
printf '{"batches":[]}\n' > "$WORK/scenario.json"
PORT="$(free_port)"
node "$HERE/server.mjs" "$PORT" "$WORK/scenario.json" "$WORK/sends.jsonl" >/dev/null 2>&1 &
SERVER=$!
sleep 0.3

start_bridge() { # start_bridge <project-dir> <log-name> <agent-script>
  TELEGRAM_BOT_TOKEN=fake TELEGRAM_API_BASE="http://127.0.0.1:$PORT" \
  TELEGRAM_STATE_DIR="$STATE" TELEGRAM_SESSION_ID=harness TELEGRAM_PROJECT_DIR="$1" \
  TELEGRAM_PI_BIN="$3" HARNESS_AGENT_PID_FILE="$WORK/agents.pid" \
  node "$ROOT/workflow/tg-bridge/code/telegram-bridge.mjs" > "$WORK/$2" 2>&1 &
  echo $!
}

BRIDGE="$(start_bridge "$ROOT" clean.out "$HERE/pi-recorder.sh")"
sleep 2
AGENT="$(tail -1 "$WORK/agents.pid" 2>/dev/null || true)"
touch "$STATE/reload"
sleep 3
alive "$BRIDGE" && bad "clean reload: the bridge exits" || ok "clean reload: the bridge exits"
[ -n "$AGENT" ] && alive "$AGENT" && bad "clean reload: the agent stops" || ok "clean reload: the agent stops"
[ -f "$STATE/bridge.lock" ] && bad "clean reload: the lock is released" || ok "clean reload: the lock is released"

# A candidate that does not parse is refused while this process keeps serving.
mkdir -p "$WORK/bad-project/workflow/tg-bridge/code"
printf 'this is not javascript\n' > "$WORK/bad-project/workflow/tg-bridge/code/telegram-bridge.mjs"
rm -f "$WORK/agents.pid"
BRIDGE2="$(start_bridge "$WORK/bad-project" refused.out "$HERE/pi-recorder.sh")"
sleep 2
AGENT2="$(tail -1 "$WORK/agents.pid" 2>/dev/null || true)"
touch "$STATE/reload"
sleep 2
alive "$BRIDGE2" && ok "refused reload: the bridge keeps running" || bad "refused reload: the bridge keeps running"
[ -n "$AGENT2" ] && alive "$AGENT2" && ok "refused reload: the agent keeps running" || bad "refused reload: the agent keeps running"
grep -q "reload refused" "$WORK/refused.out" && ok "refused reload: the log names the refusal" || bad "refused reload: the log names the refusal"
kill "$BRIDGE2" 2>/dev/null
sleep 1
rm -f "$STATE/bridge.lock"

# The supervisor: reap the group on a crash, and skip an unparseable tree copy.
mkdir -p "$WORK/sup"
sed -e "s|/home/agentuser/sandbox/workflow/tg-bridge/code/telegram-bridge.mjs|$WORK/sup/tree-bridge.mjs|" \
    -e "s|/opt/sandbox/bin/telegram-bridge.mjs|$WORK/sup/fallback-bridge.mjs|" \
    "$ROOT/workflow/tg-bridge/code/pi-supervise.mjs" > "$WORK/sup/supervise.mjs"
cat > "$WORK/sup/tree-bridge.mjs" <<'EOF'
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
const here = new URL("./", import.meta.url).pathname;
const grand = spawn("sleep", ["60"], { stdio: "ignore" });
writeFileSync(`${here}grand.pid`, String(grand.pid));
writeFileSync(`${here}tree.pid`, String(process.pid));
setInterval(() => {}, 1000);
EOF
cat > "$WORK/sup/fallback-bridge.mjs" <<'EOF'
import { writeFileSync } from "node:fs";
writeFileSync(new URL("./fallback.ran", import.meta.url).pathname, "yes");
setInterval(() => {}, 1000);
EOF
node "$WORK/sup/supervise.mjs" > "$WORK/sup/out.log" 2>&1 &
SUPERVISOR=$!
sleep 2
TREE="$(cat "$WORK/sup/tree.pid" 2>/dev/null || true)"
GRAND="$(cat "$WORK/sup/grand.pid" 2>/dev/null || true)"
[ -n "$TREE" ] && alive "$TREE" && ok "supervisor: runs the tree copy" || bad "supervisor: runs the tree copy"
kill -9 "$TREE" 2>/dev/null
sleep 3
[ -n "$GRAND" ] && alive "$GRAND" && bad "supervisor: a crash reaps the agent" || ok "supervisor: a crash reaps the agent"

printf 'not javascript either\n' > "$WORK/sup/tree-bridge.mjs"
TREE2="$(cat "$WORK/sup/tree.pid" 2>/dev/null || true)"
kill -9 "$TREE2" 2>/dev/null
sleep 6
grep -q "does not load" "$WORK/sup/out.log" && ok "supervisor: skips an unparseable copy" || bad "supervisor: skips an unparseable copy"
[ -f "$WORK/sup/fallback.ran" ] && ok "supervisor: runs the fallback" || bad "supervisor: runs the fallback"
kill "$SUPERVISOR" "$SERVER" 2>/dev/null

counts > "$COUNTS"
printf 'reload: pass=%s fail=%s\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ]
