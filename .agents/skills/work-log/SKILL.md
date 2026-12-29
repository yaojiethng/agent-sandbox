---
name: work-log
description: "agent-sandbox's work-log convention - the exploration record (discussions). Use when a workflow procedure reads or writes this record."
---

# work-log

This project's work log holds one record.

A record is not documentation and has no documentation mode. Its reader is a later session continuing the work, rather than a learner, a practitioner, an explainer or an index, so the four modes `project-documentation` states do not apply to it.

| Record | Path | Its shape |
|---|---|---|
| The exploration record | `devlog/discussions/` | one of four types, below |

A workflow procedure that reads or writes a record hands off here for its structure. This file states the rules; the template states the shape.

## The exploration record

`devlog/discussions/` holds one record per line of enquiry, and this convention decides its life: the record is opened only while in-flight knowledge must outlive the iteration, and it is deleted when the roadmap row that names it closes, or re-pointed to an open row that inherits it. The ground is `principle-single-source-of-truth` -- once the ADR holds the subject in the same mode, the record is a second source. [`documentation_taxonomy.md`](../../../docs/reference/documentation_taxonomy.md) classifies the kind, and the [`decision-records`](../decision-records/SKILL.md) convention owns the ADR the evidence settles into, not the record.

Two gates hold the life: `scripts/check_record_names.sh` for the name and the state, and `scripts/check_record_lifecycle.sh` for the deletion and for the row that links a record. Each states the rule it applies when it fails.

### A discussion record's filename

```text
YYYYMMDD-{type}-{state}-{description}.md
```

| Component | Rule |
|---|---|
| `YYYYMMDD` | the date the record opens |
| `{type}` | one of `story`, `study`, `design`, `report` |
| `{state}` | one of the states below |
| `{description}` | `[a-z0-9][a-z0-9._-]*`: lowercase letters, digits, period, underscore and hyphen, with underscores for word spaces |

Hyphens delimit and underscores separate words. A name carries no emoji, no unicode, no space and no per-day index.

A record keeps an old-format name until it is substantively edited. On that edit it is renamed to this convention, its inbound links are updated, and a state token the vocabulary has retired is brought into the current set. A milestone that reviews the corpus is such an edit: it renames every record whose state token the vocabulary has retired or whose status line is not `**Status:**`, updates the inbound links, and changes no content.

A file under `docs/` is not a discussion record and does not take this name.

### Two facts, not one

What the enquiry has established, and whether the task that owns the record is still open, are independent. The first is the record's state, carried in its name and its `**Status:**` line. The second is its tenancy, read from the roadmap: a record is **owned** while at least one open row names it, and **orphaned** when none does.

| State | Meaning | Valid next states |
|---|---|---|
| `open` | the enquiry is in flight | `ended` |
| `ended` | the enquiry reached its result, and the record is evidence for it | -- |

A row that closes re-points or deletes every record it names, in the same commit. Another open row may take the record over, which is a re-point rather than a new file, and the closing row strips its link. Otherwise the record is deleted, and the commit that deletes it names the reason, because the file leaves no other trace. A row ends by completing or by being cancelled and deleted, and either way its records are cleaned up in the same commit, which `task-list` owns. Tenancy decides the deletion, never the enquiry's state: a record an open row owns stays, whatever its state. The layer has no third state: a record sits under `devlog/discussions/` or it is deleted.

### The four types

| Type | The enquiry it carries | Its shape |
|---|---|---|
| `story` | the sub-milestone objective is clear but the approach is not | [`assets/story.md`](assets/story.md) |
| `study` | a story has two or more candidate approaches to compare | [`assets/study.md`](assets/study.md) |
| `design` | the iteration's design phase resolves trade-offs between options | [`assets/design.md`](assets/design.md) |
| `report` | a run's evidence, composed while the run is in flight | no fixed order, on the rules below |

**A story concludes** when the pain point is understood, the resolvable questions are answered, the approach is agreed with its rationale, and the tasks name a file and a nature of change. Write the task-list row first, then set the state to `ended`. Tasks are not copied back into the story.

**A study links its parent story.** The study links back from the parent's `## Study Findings`, and its lifetime is the parent's: the record stays while that row is open.

**A design concludes into an ADR.** When the design settles an implementation decision, record the decision in `docs/adr/` per the [`decision-records`](../decision-records/SKILL.md) convention and set the state to `ended`. The ADR is the authority and the durable seat; the record is the evidence, and it is deleted once its row closes.

**A report has no fixed section order.** Three rules bind it: it is `open` while its run is in flight and `ended` when the run ends; it states the context, what came of it, and the artifacts it produced, each naming the artifact's source of truth; and it is deleted once its facts are in the ADR it justified.
