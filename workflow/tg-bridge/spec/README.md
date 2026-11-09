# tg-bridge spec

The durable serve mode's specification, for the agent that implements it from a clean branch.

## What this folder is

The working implementation is under `workflow/tg-bridge/code/` and its harness under `workflow/tg-bridge/tests/`. This folder is the handoff: the invariants the replacement must keep, the contracts it must not break, the state machines it must reproduce, the pitfalls that cost a live session, and the stack the replacement should use. The current code is the reference, not the template; the harness is the acceptance suite.

## How to read it

1. `invariants.md` -- what the replacement must never lose.
2. `contracts.md` -- the records, environment and operations it must match.
3. `interface.md` -- the process contract both implementations keep, and how the supervisor chooses.
4. `state-machines.md` -- the transitions behind those contracts.
5. `pitfalls.md` -- the failures the design exists to prevent.
6. `stack.md` -- the target stack, its open decision, and the migration order.

## The goal

A Telegram chat is the door to one long-running pi session. The session survives the terminal, the container restarts, and the door's own reload. The operator talks in prose and the agent answers. Lifecycle changes travel from the agent to the door as durable requests. One bot token has one poller, one writer of routing state, and one reader of the conversation.

## What the module holds

| Path | Holds |
|---|---|
| `code/v1/telegram-bridge.mjs` | the JavaScript door: Telegram poll, RPC agent, routing, requests, lock, identity |
| `code/v2/telegram-bridge.ts` | the Effect door behind the same process contract |
| `code/telegram-bridge.mjs` | the pre-split entry: a shim into v1 |
| `code/pi-supervise.mjs` | the baked supervisor: choose, validate, run and reap the door |
| `code/load-check.mjs` | the load guard: parse, strip TypeScript, and resolve every bare import |
| `code/tg-control.mjs` | the agent's client: publish one request atomically |
| `tests/` | the acceptance harness: lock, channel and reload against fakes |
| `docs/README.md` | the module's short description |
| `spec/` | this handoff |

## Starting the replacement

Run `bash workflow/tg-bridge/tests/run.sh` first. It is the specification in executable form: the lock, the channel and the reload contract, against a fake Telegram API and a fake RPC agent. Port it to the new stack before writing the door, and keep it red until the door is green. `run.sh v1` and `run.sh v2` run one implementation; the suite discovers it through `tests/tg_bridge/test_tg_bridge.sh`.

The live door is the operator's chat. Do not stop or reload it to test the replacement; prove the replacement against a second bot token or a stopped door, then cut over. The baked supervisor and the image COPY lines cannot be hot-reloaded; a supervisor change needs a rebuild. The door runs from the tree first and the baked copy second, so a door change is a reload, not a rebuild. A second implementation lands in its own folder and is selected through `interface.md`'s contract, so the switch is a reload, not a second deployment.

## Done

The replacement is done when the harness is green on the new stack, the records in `contracts.md` are unchanged or explicitly migrated, a reconnect after a reload reports the new revision, and a waiting door names its holder and exits without stealing the lock.
