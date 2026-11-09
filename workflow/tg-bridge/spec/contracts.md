# Contracts

The replacement may change the language and the internal structure. These are the shapes other parties read, so a change is a migration, not a refactor.

## Environment

| Variable | Default | Meaning |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | none | The bot. Absent leaves the container idle rather than failing |
| `TELEGRAM_STATE_DIR` | `/home/agentuser/.pi/telegram` | The state directory, mounted from the project |
| `TELEGRAM_SESSION_ID` | `telegram` | The pi session the door continues when `session.json` is absent |
| `TELEGRAM_SESSION_DIR` | empty | Passed to pi as `--session-dir` when set |
| `TELEGRAM_PROJECT_DIR` | `/home/agentuser/sandbox` | The tree the door reports and reloads from |
| `TELEGRAM_PI_BIN` | `pi` | The agent binary |
| `TELEGRAM_PAIR_CODE` | minted per start | Fixes the pairing code; absent prints a new one each start |
| `TELEGRAM_API_BASE` | `https://api.telegram.org` | The harness points this at its fake |
| `DISPATCH_STATE_DIR` | `$STATE_DIR/dispatch` | Where a dispatched run writes its record and pulse |

## The records

| File | Shape | Writer | Reader |
|---|---|---|---|
| `bridge.lock` | `{pid, host, session, revision, startedAt}`, or a bare pid from an older door | the holder, by `rename` | a waiting door, the operator |
| `run.json` | `{startedAt, pid, host, session, revision, impl, supervisorPid}` | the door at start | the restart report, the operator |
| `session.json` | `{id, name}` | the door on every switch | `startAgent`, `status` |
| `sessions.json` | `{name: {id, file}}` | the door on `name` and `new` | `session <n>` |
| `binding.json` | `{userId, lastChatId}` | the door on pairing and on every message | the door |
| `offset.json` | `{offset}` | the door after each poll | the door at start |
| `requests/<id>.json` | `{id, op, args, at, by, host, session, revision}` | `tg-control.mjs`, by `rename` | the door |
| `control.jsonl` | one JSON object per applied request, capped at 256 KiB and truncated | the door | an operator reconstructing a transition |
| `impl` | `v1` or `v2`, one line | the door on an `impl` request | the supervisor at each start |

The audit object carries the requester's `by`, `host`, `session` and `revision`, and a `door` object with `pid`, `host`, `revision` (loaded) and `tree` (on disk).

## Operations

| `tg-control` invocation | Effect | Idempotent because |
|---|---|---|
| `status` | replies with the status card | read-only |
| `session <name>` | switches this chat to the named session | the name resolves to one session file |
| `new <name>` | creates a session, names it, binds it | an existing name switches instead |
| `name <name>` | names the current session and records it | the same name is the same result |
| `compact [text]` | asks pi to compact, with optional instructions | a second compaction is harmless |
| `reload` | stops the agent, releases the lock, exits | the supervisor restarts once |
| `impl <v1\|v2>` | records the choice, stops the agent, releases the lock, exits | the supervisor reads the same file on its next start |

A missing name on `session`, `new` or `name` is answered in chat, not retried.

## The RPC pipe

The door spawns `pi --mode rpc --session-id <id>` and speaks one JSON object per line. It sends `prompt`, `switch_session`, `new_session`, `get_state`, `set_session_name` and `compact`, correlating control commands by `id`. It consumes `message_update`, `message_end`, `agent_settled`, `turn_start`, `turn_end`, `tool_execution_start`, `tool_execution_end`, `error` and `response`. A request is applied only when the agent is running and idle; while it streams, the drain waits for `agent_settled`.

## Telegram formatting

Replies are sent in HTML; a rejected parse falls back to plain text. Long replies are chunked at 4096 characters. The pairing code prints on a line of its own at every start with no binding. A reply is attempted at most once per chunk; a send failure is logged, not retried.

## Paths

| Artifact | In the tree | In the image |
|---|---|---|
| the door, v1 | `workflow/tg-bridge/code/v1/telegram-bridge.mjs` | `/opt/sandbox/bin/v1/telegram-bridge.mjs` |
| the door, v2 | `workflow/tg-bridge/code/v2/telegram-bridge.ts` | `/opt/sandbox/bin/v2/telegram-bridge.ts` |
| the pre-split entry | `workflow/tg-bridge/code/telegram-bridge.mjs` (shim) | `/opt/sandbox/bin/telegram-bridge.mjs` |
| the identity, v1 | `workflow/tg-bridge/code/v1/identity.mjs` | `/opt/sandbox/bin/v1/identity.mjs` |
| the identity, v2 | `workflow/tg-bridge/code/v2/identity.mjs` | `/opt/sandbox/bin/v2/identity.mjs` |
| the parse check | `workflow/tg-bridge/code/load-check.mjs` | `/opt/sandbox/bin/load-check.mjs` |
| the supervisor | `workflow/tg-bridge/code/pi-supervise.mjs` | `/opt/sandbox/bin/pi-supervise.mjs` |
| the control client | `workflow/tg-bridge/code/tg-control.mjs` | `/opt/sandbox/bin/tg-control.mjs` |
| the command template | `src/reasoning/agent/prompts/tg-bridge.md` | `/opt/workflow/agent/prompts/tg-bridge.md` |
