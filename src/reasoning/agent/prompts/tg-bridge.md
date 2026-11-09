---
description: Ask the door to report, name or switch the serve session, compact the context, or reload the bridge. Use when the operator sends /tg-bridge or asks for a lifecycle change in a serve session.
argument-hint: "[status|name <n>|session <n>|new <n>|compact|reload|impl <v1|v2>]"
---

The operator asked for a door operation: $ARGUMENTS

The door is this session's parent. It owns the session, the routing and the RPC pipe; you do not change them yourself. Publish the request with the control client and report what you sent. The door replies in the chat when it applies the change.

```bash
CTL=/home/agentuser/sandbox/workflow/tg-bridge/code/tg-control.mjs
[ -f "$CTL" ] || CTL=/opt/sandbox/bin/tg-control.mjs
node "$CTL" <op> [text]
```

| op | effect |
|---|---|
| `status` | report the branch, the session, the agent pid and the project |
| `session <name>` | switch this chat to the named session |
| `new <name>` | start a session with that name and switch to it |
| `name <n>` | name the current session |
| `compact [focus]` | compact the context, optionally with focus instructions |
| `reload` | reload the bridge from the tree |
| `impl <v1\|v2>` | record the door implementation and restart into it |

Map `$ARGUMENTS` onto one operation. If it is empty or ambiguous, ask which one. Do not invent a name for `new`; take it from the operator. `impl` switches the door, so it restarts it and drops the turn in flight; send it when the chat is idle.

A dispatch from this chat is a run the chat owns: the door sets `DISPATCH_STATE_DIR` to the chat's state directory, so the run's `record.json` and pulse land there. After a restart, read the record before re-running the work.
