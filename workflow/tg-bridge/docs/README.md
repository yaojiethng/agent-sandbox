# tg-bridge

The durable serve mode's own module. It holds what is true of a session that outlives its terminal and not of the pi provider's request/response path: the supervisor, the Telegram door, the control channel, the state records, and the tests that exercise them.

## Why it is not the pi provider

The pi provider describes one interactive session: a prompt in, an answer out. Serve mode adds a parent that owns the process, a door that owns the conversation, and a control channel that lets the agent ask the parent for a lifecycle change. Those parts fail differently -- a lock holder, a stale revision, a restart -- and they change on a different clock, so this module owns the code, the records and their tests; the provider keeps only its container contract and the host hook.

## The two doors

`code/v1/` holds the JavaScript door and `code/v2/` the TypeScript and Effect door. They sit behind one process contract, stated in `spec/interface.md`: the same environment, state directory, request operations, reload and exit behaviour. The supervisor starts one of them and falls back to the other when the chosen file does not load -- it does not parse, or its dependencies are not installed. The `impl` file the door writes on a `/tg-bridge impl` request chooses; the default is v1. Each component carries a hardcoded `IDENTITY` in `identity.mjs`, and the supervisor reads that file to report what it actually started rather than inferring it from the folder or the environment. The switch is the reload path: the door exits and the supervisor restarts into the chosen folder.

`code/telegram-bridge.mjs` is the pre-split entry: a shim into v1 that a baked supervisor of the previous image still resolves.

## The state records

| File | Holds | Read by |
|---|---|---|
| `bridge.lock` | the holder's pid, host, session, revision and start time | a waiting bridge, the operator |
| `run.json` | the current door's pid, host, session, revision, supervisor and start | the restart report |
| `control.jsonl` | one line per applied request: who asked, from which revision, and the door's loaded revision and tree | an operator reconstructing a transition |
| `impl` | `v1` or `v2` | the supervisor at each start |

A lock written by an older bridge is a bare pid; the reader treats it as a pid-only record rather than refusing it.

## Compatibility

`loaded` is the revision the process is running; the tree on disk may be newer. A restart that changes the revision or the host adds a `restart` line to the reconnect card, and an audit line carries both the door's loaded revision and the tree's. A mismatch is the signal to reload, not a silently different state.

The reason to record identity at all is recovery: the first wedged reload left a lock and an orphaned agent, and the wait could not say who held it. The lock now names its holder, the run record says what was loaded, and the request says who asked.

## Tests

`bash workflow/tg-bridge/tests/run.sh` runs both implementations against a fake Telegram API and a fake RPC agent: the lock wait and its report, the durable channel from a pre-start request to the audit line, and the reload contract including the supervisor's fallback and implementation choice. The v2 half needs `npm ci` at the repository root, because it imports `effect` directly. `run.sh v1` and `run.sh v2` run one side.
