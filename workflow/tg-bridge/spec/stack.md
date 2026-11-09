# Stack

The current implementation is plain ESM JavaScript (`.mjs`) with no dependencies. The target for the replacement is TypeScript with Effect. This file states the decision, the open layout choice, and the order to migrate.

## TypeScript at runtime

Node 22.22 strips types natively, so a `.ts` file runs with `node` and no build step. The repository already does this: `scripts/dispatch.sh` runs `node src/libs/dispatch/cli.ts`. The door's hot-reload property survives: the tree copy is the source, and a reload picks up an edit.

Use explicit `.ts` extensions in relative imports. Type stripping does not resolve an extensionless specifier.

## Effect

The durable layer is the shape Effect is built for:

| Concern | Primitive |
|---|---|
| lock, agent child, watcher | `Scope` and `acquireRelease`, released once in reverse order |
| poller, agent restart, request drain | fibers with structured interruption |
| backoff, retry, lock wait | `Schedule` |
| lock, run, request and audit records | `effect/Schema`, one definition decoded by the door, the client and the tests |
| a failure that must not kill the door | a typed error channel instead of `catch` and hope |

The lock incident is the argument: "refresh only while held, release only if held" is a `Scope` invariant, not three flags in three places.

## The layout

Effect is the first npm dependency, and it resolves from the tree rather than from a bundle, so a reload keeps picking up the source edit. The root `package.json` and `package-lock.json` carry the declaration. The image installs it beside the baked door with `npm ci --omit=dev`, and a working tree installs the same set with `npm ci` at the repository root.

The tree install is what a hot-reloadable tree copy and the v2 tests need. Without it the tree door cannot resolve `effect`, and the supervisor skips that candidate for the baked copy; it does not crash-loop. The alternative, a bundled `dist/` with Effect inlined by esbuild, was rejected because a source edit would need a build before a reload, so the loop changes.

`node --test` runs behind the existing bash adapter, so the suite discovery does not change.

## Tests

Port `workflow/tg-bridge/tests/` first. The fake Telegram server and the fake RPC agent stay; the assertions move to `node --test` and `Effect.runPromise`, driven by the same `run.sh` adapter so the suite discovery does not change.

| Harness | Pins |
|---|---|
| `lock-test.sh` | one holder, the waiter's report, the holder's record survives a waiting exit |
| `channel-test.sh` | a pre-start request, the audit line, a replay, the routing write |
| `reload-test.sh` | the tree candidate, the baked fallback, a crash reaping the agent, an unparseable copy skipped |
| `load-check.test.ts` | a parseable entry accepted, an unparseable one and one with an uninstalled package refused |

## Migration order

1. The records as `Schema`: lock, run, request, audit. Both writers and the tests decode the same definitions.
2. `tg-control` as the smallest Effect program.
3. The door: `Scope` for lock, agent and watcher; fibers for the poller and the drain.
4. The supervisor, last, because it is baked and the least likely to change.

Keep the harness green at each step. The content identity proof for the migration is the harness plus the records, not a line-by-line diff.

## What not to re-derive

The command surface (`/tg-bridge`), the state records, the one-reader rule, the operator's Makefile rule, the HTML-then-plain formatting, the 4096 chunk, the offset drop and the pairing mint. These are decisions with a record; a rewrite that changes them is a new decision, not a port.

## The rejected alternative

JSDoc types on the `.mjs` files, checked with `tsc --checkJs`. Rejected: it buys checking without a build, but it keeps two languages (annotations and TypeScript) and cannot express the record schemas or an effect type. The runtime argument for it is gone, since `node` already runs `.ts`.
