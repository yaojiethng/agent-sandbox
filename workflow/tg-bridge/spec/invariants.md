# Invariants

An invariant is a property the replacement must keep, not a behavior to reimplement. Each row names the enforcing party and the harness scenario that would catch its loss.

| # | Invariant | Enforced by | Check |
|---|---|---|---|
| I1 | One reader | The door forwards chat text; it compares only the pairing code, and only until a user is bound | `channel-test.sh` forwards a message and asserts the agent saw it raw |
| I2 | The parent owns the lifecycle | The agent requests; the door applies and is the only writer of routing and session state | `channel-test.sh` applies a request and updates `session.json` |
| I3 | A request is durable | A request written while the door is down is applied by its start scan | `channel-test.sh` publishes before the door starts |
| I4 | Publication is atomic | The writer publishes by `rename`; no reader can see a partial record | `lib.sh` plus the `.tmp` -> `.json` step in `tg-control.mjs` |
| I5 | No poll clock | Delivery is event-driven: the start scan, `fs.watch`, and a drain to empty | review of `drainRequests` and the watcher |
| I6 | Replay is safe | Every operation is name-keyed and idempotent, so at-least-once delivery needs no applied set | `channel-test.sh` replays a request |
| I7 | One poller per token | A file lock held by the live door; one bot token has one `getUpdates` caller | `lock-test.sh` admits one holder |
| I8 | Only the holder refreshes and releases | The refresh timer and the shutdown unlink are gated on `holdsLock` | `lock-test.sh` waiter leaves the holder's record and lock intact |
| I9 | A reload leaves no orphan | The bridge stops its agent and releases the lock; the supervisor reaps the process group | `reload-test.sh` crash reaps the agent |
| I10 | Identity is recorded | The lock, the run record and the audit line carry pid, host, session and revision | `lock-test.sh` reads the holder's identity |
| I11 | Revision compatibility is visible | `loaded` is what the process runs; `tree` is what is on disk; a restart reports a change | `reload-test.sh` reconnect names the new revision |
| I12 | The supervisor is the frozen layer | It is baked, validates a candidate by parsing it and resolving its imports, backs off, and skips a copy that does not load | `reload-test.sh` supervisor scenarios, `load-check.test.ts` |
| I13 | The session is configured, never inferred | `TELEGRAM_SESSION_ID` and `session.json` decide; no transcript is chosen by recency | review of `startAgent` and `SESSION_FILE` |
| I14 | Commands are pi's | `/tg-*` are prompt templates or skills resolved by `prompt`, not strings the door parses | `src/reasoning/agent/prompts/tg-bridge.md` |

## Why I7 and I8 are separate

I7 is a property of the bot token: two pollers steal each other's updates. I8 is a property of the lock implementation: the waiter that refreshes the file it is waiting for never sees it go stale, and the waiter that unlinks on exit deletes the holder's record. The incident that wedged the live door was I8, not I7.

## What is deliberately not an invariant

Message latency, message ordering across chats, and delivery of a reply after the process exits. Each is a best-effort property of Telegram, not a guarantee the door can make.
