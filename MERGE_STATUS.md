# Merge status

`feat/tg-bridge` is the single delivery branch. It carries the durable serve door, the control channel, the spec, the two door implementations, the dispatch fixes and the branch export tool.

## What is on it

| What | Where |
|---|---|
| the durable door (v1) | `workflow/tg-bridge/code/v1/telegram-bridge.mjs` |
| the Effect door (v2) | `workflow/tg-bridge/code/v2/telegram-bridge.ts` |
| the process contract and the switch | `workflow/tg-bridge/spec/interface.md` |
| the supervisor that picks one | `workflow/tg-bridge/code/pi-supervise.mjs` |
| the control client, with `impl` | `workflow/tg-bridge/code/tg-control.mjs` |
| the dispatch record and pulse | `scripts/dispatch.sh`, `src/libs/dispatch_worker.sh` |
| the silent-edit rule | `src/libs/dispatch_worker.sh` |
| the branch export tool | `src/libs/package_all_branches.sh` |

## The split

v1 and v2 share the environment, the state directory, the request operations and the reload path; the supervisor chooses at spawn time. The default is v1, because v2 has not driven a live chat yet. `/tg-bridge impl v2` writes `<state>/impl` and restarts the door into v2; the next `/tg-bridge impl v1` switches back. A chosen file that does not parse falls back to the other implementation, then to the image copy.

## Side branches

`feat/tg-bridge-v2`, `fix/dispatch-stall` and `feat/dispatch-record` were folded into this branch as cherry-picks. Their changes are here; the refs can be deleted once this branch is applied. `backup/pre-unify-*` holds the branch point before the fold.

## What is not in the tree

The worktrees under `.scratchpad/`, the dispatch run logs and the sparse clone are development surfaces. Nothing there travels with the branch.
