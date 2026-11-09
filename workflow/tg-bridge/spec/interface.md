# The door interface

Two implementations sit behind one process contract: `code/v1/telegram-bridge.mjs` (the JavaScript door) and `code/v2/telegram-bridge.ts` (the Effect door). The supervisor is the only party that chooses between them, and it chooses at spawn time. Each folder carries a hardcoded `IDENTITY` in `identity.mjs`; that file, not the environment or the folder name, is what the supervisor reads and reports.

The interface is a process, not an import. The supervisor execs one entry file and holds the same guarantees from each, so a door change never reaches the supervisor and a supervisor change never reaches a door.

## What an entry must do

- Read the environment and the state directory named in `contracts.md`; write no state outside it.
- Take the lock in `bridge.lock` before polling, and release it on every exit path.
- Run `pi --mode rpc --session-id <id>` as its child and speak the JSONL protocol.
- Apply the request operations in `contracts.md` at an `agent_settled` boundary.
- On `reload`, stop the agent, release the lock, and exit 0. The supervisor restarts.
- On `impl <v1|v2>`, write `<state>/impl` atomically, reply, and exit as for `reload`.
- Export a hardcoded `IDENTITY` from `identity.mjs`, and record `IDENTITY.impl` in `run.json.impl` and in the status card, so the running door can be identified without probing `/proc`.
- Parse no chat text. Commands are pi prompt templates; the door forwards text.
- Print one line to stderr per lifecycle event; the container log is the reading door.

## The choice

The supervisor reads `<state>/impl` on every start and defaults to `v1`. That file is the only selector; no environment value can override it.

It then tries the chosen implementation in the tree, the same implementation in the image, the other implementation in the tree, the other in the image, and finally the pre-split `/opt/sandbox/bin/telegram-bridge.mjs` shim. For each candidate it imports the folder's `identity.mjs` and starts the entry only when that identity names the folder's implementation. A candidate that does not load -- it does not parse, or one of its imports does not resolve -- is skipped, as is one whose identity is missing or names another implementation. A broken v2 edit, or a tree without the installed dependencies, therefore falls back to the next candidate instead of leaving the chat without a door.

The choice is re-read on every start, so `impl v2` needs no supervisor restart: the request writes the file, the door exits, and the restart lands in v2. The switch is the reload path.

## What the suites prove

`tests/run.sh v1` and `tests/run.sh v2` drive the same cases against their own entry: lock ownership, one poller, a request applied once, a reload that releases the lock and stops the agent, and a candidate that does not load being refused. `tests/run.sh` runs both. The v2 half needs `npm ci` at the repository root, because it imports `effect` directly.

Node strips TypeScript at run time, so v2 has no build step. `code/load-check.mjs` strips the source and parses it with `vm.SourceTextModule`, then resolves every bare import from the entry's directory; a `.ts` entry that cannot be stripped, a candidate that does not parse, and a candidate whose dependencies are not installed are refused alike.
