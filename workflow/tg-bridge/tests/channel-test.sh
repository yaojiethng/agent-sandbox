#!/usr/bin/env bash
# The durable channel: a pre-start request is applied at start, the door parses
# no chat text, and every applied request leaves an audit line with provenance.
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
SENDS="$WORK/sends.jsonl"
PI_LOG="$WORK/pi.jsonl"
printf '{"userId":245866832,"lastChatId":245866832}\n' > "$STATE/binding.json"
printf '{"startedAt":"2026-11-06T00:00:00.000Z","pid":1}\n' > "$STATE/run.json"
printf '%s\n' '{"batches":[[{"update_id":1,"message":{"message_id":1,"from":{"id":245866832},"chat":{"id":245866832},"text":"/name foo"}}]]}' > "$WORK/scenario.json"

ctl() { TELEGRAM_STATE_DIR="$STATE" TELEGRAM_PROJECT_DIR="$ROOT" TELEGRAM_SESSION_ID=harness node "$ROOT/workflow/tg-bridge/code/tg-control.mjs" "$@"; }

# Written before the door exists: the start scan is the durability claim.
ctl status > /dev/null
PORT="$(free_port)"
node "$HERE/server.mjs" "$PORT" "$WORK/scenario.json" "$SENDS" >/dev/null 2>&1 &
SERVER=$!
sleep 0.3
TELEGRAM_BOT_TOKEN=fake TELEGRAM_API_BASE="http://127.0.0.1:$PORT" \
TELEGRAM_STATE_DIR="$STATE" TELEGRAM_SESSION_ID=harness TELEGRAM_PROJECT_DIR="$ROOT" \
TELEGRAM_PI_BIN="$HERE/pi-rpc.sh" HARNESS_PI_LOG="$PI_LOG" \
node "$ROOT/workflow/tg-bridge/code/v1/telegram-bridge.mjs" > "$WORK/bridge.out" 2>&1 &
BRIDGE=$!
sleep 2.5

sent() { cat "$SENDS" 2>/dev/null; }
if sent | grep -q "Status."; then ok "durable: the pre-start request is applied"; else bad "durable: the pre-start request is applied"; fi
grep -q '"impl": "v1"' "$STATE/run.json" 2>/dev/null && ok "identity: run.json names the impl" || bad "identity: run.json names the impl"
sent | grep -q "impl     v1" && ok "identity: the status card names the impl" || bad "identity: the status card names the impl"
if ls "$STATE/requests/"*.json >/dev/null 2>&1; then bad "durable: the request is unlinked after apply"; else ok "durable: the request is unlinked after apply"; fi

ctl compact "focus on the bridge" > /dev/null
sleep 2
grep -q '"type":"compact"' "$PI_LOG" && ok "compact: reaches the RPC pipe" || bad "compact: reaches the RPC pipe"
sent | grep -q "Compaction finished." && ok "compact: the chat hears the outcome" || bad "compact: the chat hears the outcome"
grep -q '"by":"tg-control"' "$STATE/control.jsonl" 2>/dev/null && ok "audit: names the requester" || bad "audit: names the requester"
grep -q '"op":"compact"' "$STATE/control.jsonl" 2>/dev/null && ok "audit: names the operation" || bad "audit: names the operation"
grep -q '"door":{' "$STATE/control.jsonl" 2>/dev/null && ok "audit: records the door revision" || bad "audit: records the door revision"

ctl new tg-test > /dev/null
sleep 2
grep -q '"type":"new_session"' "$PI_LOG" && ok "new: creates a session" || bad "new: creates a session"
sent | grep -q "Started tg-test." && ok "new: the chat hears it" || bad "new: the chat hears it"
grep -q '"tg-test"' "$STATE/sessions.json" 2>/dev/null && ok "new: the registry carries the name" || bad "new: the registry carries the name"

grep -q '"message":"/name foo"' "$PI_LOG" && ok "reader: /name reaches the agent" || bad "reader: /name reaches the agent"
if sent | grep -q "This chat is named"; then bad "reader: the door did not answer /name"; else ok "reader: the door did not answer /name"; fi

kill "$BRIDGE" "$SERVER" 2>/dev/null
counts > "$COUNTS"
printf 'channel: pass=%s fail=%s\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ]
