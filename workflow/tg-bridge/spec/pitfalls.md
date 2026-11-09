# Pitfalls

Each entry is a failure that has already cost a live session, or a class the design exists to prevent. The guard is the part to carry forward.

## P1 A pty in front of the agent

The first door put a pseudo-terminal between Telegram and pi. A pty is one input stream with no addressing: a second chat cannot be answered without interleaving, the newest transcript is picked by recency, and a restart loses the screen. The RPC mode has a stable message boundary and named sessions. Guard: no pty anywhere in the path.

## P2 Choosing a transcript by recency

Every container of a project shares one agent session directory. A door that continues "the newest transcript" resumes whatever another container last touched. Guard: the session id is configured, and `session.json` is the only override. Never infer from mtime.

## P3 The waiter refreshes the lock it waits for

A refresh timer that runs before the lock is held rewrites the holder's file with the waiter's own identity. The waiter then keeps the lock fresh against itself and waits forever; the log shows the holder's age oscillating instead of growing. Guard: `holdsLock` is set only after the write, and the timer returns early when it is false.

## P4 A waiting door deletes the holder's lock

`shutdown` removed the lock unconditionally. A second container that started, waited, and was stopped deleted the live holder's record, so a third started polling the same token. Guard: release only if this process holds it.

## P5 The orphaned agent on reload

The old reload path killed the bridge and left `pi` running against the session the new bridge was about to open. Two agents then wrote one transcript. Guard: the bridge and its agent are one process group; the bridge stops the agent before it exits, and the supervisor kills the group as a backstop.

## P6 The supervisor cannot be hot-swapped

The supervisor is baked into the image, because it must exist before the tree does. A change to it needs a rebuild. Guard: keep it small and stable; put everything that changes in the bridge, which runs from the tree first.

## P7 `prompt` resolves some commands and not others

A prompt template and an extension command are resolved inside `prompt`; a pi built-in such as `/model` is refused over RPC. Guard: the chat commands are templates or skills, and the door never parses them.

## P8 The door parses bare verbs

Parsing `/name` in the door shadowed pi's `/name`, which sets a session display name. The operator could not tell which layer answered. Guard: one reader; a `/tg-` prefix is a naming convention for discoverability, not a parser.

## P9 The compaction threshold

Compaction at the provider default reserves 32k against a 1M window, so it triggers near the limit, when the session is already unwieldy. Guard: `modelOverrides["deepseek/deepseek-flash"].reserveTokens = 600000`, which triggers at 400k. The value is per model and belongs in settings, not in the door.

## P10 The offset drop and the backlog

On first run the door drops the Telegram backlog, because those messages predate the session they would drive. A restart must not re-deliver a conversation into a resumed session. Guard: `offset.json` persists the cursor, and a missing file drops the pending backlog once.

## P11 The session log as the request queue

The pi session log is a tree, not a stream. Reading it as a durable queue needs a branch-aware reader and a bookmark per file, couples the door to pi's schema, and still cannot recover a request the model never made. It was rejected untested, not disproved. Guard: the request directory is the queue until a replacement proves a better store against the same invariants.

## P12 Assuming the rebuild applied

`make reload` was removed because the bridge runs from the tree and the supervisor from the image; a reload does not rebuild. Guard: a reload applies a bridge edit, and only a rebuild applies a supervisor or COPY change. The restart line reports the loaded revision so the difference is visible.
