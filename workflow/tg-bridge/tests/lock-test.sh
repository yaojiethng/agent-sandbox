#!/usr/bin/env bash
# The lock wait reports the holder's identity, once, instead of a bare pid.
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

# The holder publishes by rename, as the bridge does, so a waiter never reads a
# truncated record and cannot mistake one refresh for a new holder.
write_lock() {
  printf '%s\n' '{"pid":99999,"host":"other-container","session":"old-session","revision":"main@abc1234","startedAt":"2026-11-05T00:00:00.000Z"}' > "$STATE/bridge.lock.tmp"
  mv "$STATE/bridge.lock.tmp" "$STATE/bridge.lock"
}
write_lock
( for _ in 1 2 3 4; do sleep 3; write_lock; done ) &
HOLDER=$!

PORT="$(free_port)"
printf '{"batches":[]}\n' > "$WORK/scenario.json"
node "$HERE/server.mjs" "$PORT" "$WORK/scenario.json" "$WORK/sends.jsonl" >/dev/null 2>&1 &
SERVER=$!
sleep 0.3
TELEGRAM_BOT_TOKEN=fake TELEGRAM_API_BASE="http://127.0.0.1:$PORT" \
TELEGRAM_STATE_DIR="$STATE" TELEGRAM_SESSION_ID=harness TELEGRAM_PROJECT_DIR="$ROOT" \
TELEGRAM_PI_BIN="$HERE/pi-stub.sh" \
node "$ROOT/workflow/tg-bridge/code/v1/telegram-bridge.mjs" > "$WORK/bridge.out" 2>&1 &
BRIDGE=$!
sleep 7

LINES=$(grep -c 'another bridge holds the lock' "$WORK/bridge.out" 2>/dev/null || true)
[ "$LINES" = "1" ] && ok "lock: one report in seven seconds" || bad "lock: one report in seven seconds (got $LINES)"
grep -q 'pid 99999' "$WORK/bridge.out" && ok "lock: names the holder pid" || bad "lock: names the holder pid"
grep -q 'on other-container' "$WORK/bridge.out" && ok "lock: names the holder host" || bad "lock: names the holder host"
grep -q 'session old-session' "$WORK/bridge.out" && ok "lock: names the holder session" || bad "lock: names the holder session"
grep -q 'revision main@abc1234' "$WORK/bridge.out" && ok "lock: names the holder revision" || bad "lock: names the holder revision"
grep -q 'stop that session' "$WORK/bridge.out" && ok "lock: names the remedy" || bad "lock: names the remedy"

kill "$BRIDGE" 2>/dev/null
sleep 1
# A waiting bridge must not have rewritten the holder's record, and its exit
# must not remove a lock it never held.
if grep -q '"pid":99999' "$STATE/bridge.lock" 2>/dev/null; then
  ok "lock: the waiter leaves the holder's record"
else
  bad "lock: the waiter leaves the holder's record"
fi
[ -f "$STATE/bridge.lock" ] && ok "lock: a waiting exit keeps the holder's lock" || bad "lock: a waiting exit keeps the holder's lock"
kill "$SERVER" "$HOLDER" 2>/dev/null
counts > "$COUNTS"
printf 'lock: pass=%s fail=%s\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ]
