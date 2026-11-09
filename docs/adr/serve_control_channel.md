# Serve Control Channel

**Current:** 2026-11-06

**Status:** active

## Framing

A serve session outlives its terminal, so the operator and the agent share one long-running conversation. That conversation has one reader: the door forwards text to the agent and interprets none of it. Changes the agent cannot make for itself -- which session this chat drives, whether a new session begins, when the door reloads -- are requests to its parent, the process that owns the RPC pipe and the routing state. This ADR governs that request channel and the command surface built on it. The door's transport is a separate decision.

## Requirements

| # | Requirement | Meaning |
|---|---|---|
| R1 | One reader | The door forwards chat text and interprets none of it; the pairing code is the only exception, and only until a user is bound |
| R2 | The agent owns the command surface | `/tg-*` are prompt templates and skills resolved by pi, not strings the door parses |
| R3 | The parent owns the lifecycle | The agent requests; the door applies, and is the only writer of routing and session state |
| R4 | A request is durable | It survives the door being down when it is written |
| R5 | No poll clock | Delivery is event-driven; no timer decides when a request is noticed |
| R6 | Replay is safe | Every operation is idempotent and keyed by name, so at-least-once delivery needs no applied set |
| R7 | Publication is atomic | No reader can observe a half-written request |

## 2026-11-06 -- A request directory, owned by the parent

**Decision:** The chat path is one call -- `getUpdates` then `prompt(text)`. The door parses no chat text and holds no command vocabulary; the pairing code is the only string it compares, and only until a user is bound. Commands are the agent's: `/tg-bridge`, `/tg-status` and their siblings are prompt templates or skills that pi resolves inside `prompt`, so a command and the prose around it reach the same reader in the same turn.

Lifecycle changes travel child to parent. The agent runs a small control client that publishes a request into `$STATE_DIR/requests/`: it writes `<id>.tmp`, then renames it to `<id>.json` holding `{ id, op, args }`, where `<id>` is an epoch-millisecond prefix plus a random suffix. The door scans that directory on start, watches it with `fs.watch`, drains it in lexical order, applies each request at a boundary it owns (`agent_settled` while the agent streams), and unlinks the file after applying. Ordering is the filename; there is no cursor, no compaction and no counter file. A request written while the door is down waits in the directory and is applied by the start scan.

Operations are keyed by name and idempotent: `session <name>` ensures this chat drives the session with that name; `new <name>` ensures a session named `<name>` exists and then binds it; `name <n>` and `reload` are already idempotent. Replay after a crash between applying and unlinking is therefore harmless, which is why at-least-once delivery needs no exactly-once bookkeeping. The door stays the only writer of the routing table and the only caller of the RPC pipe. The agent's verdict is the reply the door sends to the chat, not a synchronous acknowledgement; latency is not a requirement of this channel. A `reload` request is applied the same way: the door validates the candidate, stops its agent, releases the lock and exits, and the supervisor owns the restart.

**Rationale:** One reader removes the precedence question entirely. While the door also parsed commands, a bare verb could shadow a pi command, a skill or a template, and the operator could not tell which layer answered; that failure had already appeared when the door claimed `/name` for a chat label while pi uses it for a session display name. Moving the command surface to the agent makes the split lexical only in appearance -- `/tg-` is a naming convention for discoverability, not a parser -- and leaves one party deciding what a message means, including the prose that follows a command.

The directory is the smallest durable, non-polling store that fits. `rename` publishes atomically, so a reader never sees a partial record; `unlink` is the whole pruning mechanism; the filename is the sequence number, so there is no cursor and no truncation race; and the start scan plus a drain-to-empty after each event covers the door being down and inotify coalescing without a timer. Name-keyed idempotency is what lets at-least-once delivery stay this small: a replay re-applies a decision that is already true.

**Rejected alternatives:**

- **The door parses bare verbs** (`/session`, `/name`, `/status`): rejected on execution. It is the second reader this ADR removes, and it demonstrably collided -- the door's `/name` set a chat label while pi's `/name` sets a session display name. The class is the defect, not the choice of verbs.
- **A reserved prefix parsed by the door** (`/bridge ...`): rejected on intent. It prevents shadowing but keeps two readers of one conversation, so the prose after a command still has a different meaning to a different party. It is a narrower fix for the same class.
- **The pi session log as the durable request store**: not tested. Rejected for now as not simpler. The log is a tree (`id`/`parentId`), not a stream, so replay needs a branch-aware reader and a bookmark per session file; it couples the door to pi's session schema and to reading the configured transcript, which this design deliberately does not do; and it removes a small directory while adding that machinery. Its durability window is not better: both records appear only after the model acts, so the log cannot recover a request the model never made. Revisit if a second durable store becomes a real cost.
- **A Unix socket for requests plus a journal for durability**: rejected as two mechanisms where one suffices. The socket buys a synchronous acknowledgement, which this channel does not require, and still needs the journal for R4. The directory gives the durable record, and the chat reply gives the verdict.
- **One JSONL request file with sequence numbers and a byte cursor**: rejected on execution. An append can be read half-written, truncation races a reader at an offset, and pruning means compaction. `rename` of a whole record avoids all three.
- **Reuse the `reload` marker for control requests**: rejected on execution. It is a poll clock, it carries no payload or identity, and it has no durability or ordering.

**Edge cases / drivers:** A request written while the door is down is applied by the start scan; a request written while the agent streams is applied at `agent_settled`. A crash between applying and unlinking replays the request, and a name-keyed operation makes the second application a no-op. Two requests naming one session resolve to the same binding. `fs.watch` may coalesce events, so the drain runs until the directory is empty. A missed event while the door is idle is the known uncovered case; the start scan covers what was queued while the door was down, and the named remedy is a one-byte FIFO wake beside the directory, never a periodic scan. The agent dies with the door, so a request it wrote outlives it and is applied by the next door; the new agent resumes the same session and reads the outcome from the chat. The trust boundary is the state directory: mode 0700, one user, and the agent already has shell access, so the channel grants no new privilege.
