---
name: feedback
description: File a bug, friction point or recurring mistake in the agent's environment. Use when the agent meets one during work and the operator should hear about it.
---

# Feedback

Append one entry to `devlog/AGENT_FEEDBACK.md` with the script. The record is the channel: the operator reads it, and no other skill reads or reconciles it.

## Append an entry

Run:

```bash
bash .agents/skills/feedback/scripts/append.sh \
  --title "<title>" \
  --scoped "<files, skills or rules>" \
  --mitigation "<what catches it now, or none>"
```

The body comes on standard input, one paragraph or more. Add `--legacy "<earlier fix>"` for a recurrence; the default is `none`. The script writes the date, the entry heading, the fenced fields and the body. It refuses an empty field or a title with a newline.

Before filing a recurrence, grep `devlog/AGENT_FEEDBACK.md` for the earlier entry and name it in `legacy`. Never edit an earlier entry; append a new one.
