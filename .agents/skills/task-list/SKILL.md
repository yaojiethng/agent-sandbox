---
name: task-list
description: "agent-sandbox's task-list convention - the roadmap, the future roadmap, the changelog and the exploration records: their shape, their states, their numbering, and the rules for filing into them. Use when a workflow procedure reads or writes the task list or an exploration record."
---

# task-list

| Record | Path |
|---|---|
| The current sub-milestone and its pending tasks | `devlog/roadmap.md` |
| The sub-milestones planned but not active | `devlog/roadmap_future.md` |
| The completed sub-milestones, in the order they closed | `devlog/changelog.md` |
| The exploration record | `devlog/discussions/` |

The roadmap and its two companions are one record: a milestone title, a status, or an anchor that disagrees across them is one defect, whichever file it sits in.

`devlog/roadmap_future.md` is a planning document, not a historical record: its sections may be rewritten freely as understanding evolves, and the changelog is the permanent record.

| File | Open when |
|---|---|
| [`references/changelog.md`](references/changelog.md) | you append a changelog entry at a milestone close, or correct a closed one |

## Marking a task done

**The invariant.** A completed task is marked, and the mark rides the commit that lands the artifact it describes -- so a completion that is reverted takes its marker with it. The roadmap is the sole task list: a task an iteration generates lands on the roadmap.

**The marker obeys the nesting.** A parent row is `- [x]` only when every row beneath it is `- [x]`, however complete the parent's own text reads.

**A rejected completion reverts.** When the operator rejects a completion claim, the marker returns to `- [ ]`.

**A cancelled task is deleted, not marked.** A row whose task will never be done -- its subject gone, or the work superseded elsewhere -- is deleted from the roadmap and never marked `[x]`, because a completion mark on work nobody did records a cancellation as a delivery.

**A closed row is edited in place.** A correction to a closed roadmap row changes its text directly and adds no marker; a correction that creates work is a new open row. The changelog is the exception, because it is the archive, and its form is in [`references/changelog.md`](references/changelog.md).

**Task cleanup runs when the row ends.** A row ends one of two ways: it completes, or it is cancelled and deleted. Both run the same cleanup, and the record layer is what that cleanup covers -- every discussion record the row names is re-pointed to another open row or deleted, in the same commit. Cleanup covers the task's working documents as well as its records: a document under `.agents/drafts/` is owned while a roadmap line outside a closed row names it with its folder, and it is cleaned up with the task that ends. Cleanup covers no deliverable: a task delivers by completing, so every file that landed belongs to a row that completed, and a cancelled row owns none.

**Every roadmap edit is a targeted change**, not a full-file rewrite.

## Milestone states

A milestone is a node in the roadmap's tree, not a workflow with a record of its own. Tasks are grouped by functional area, and a group becomes a sub-milestone. The fractal numbering applies at every level of the nesting. A node is in one of four states:

| State | Meaning |
|---|---|
| `shaped` | the milestone exists, is titled, and holds filed tasks; it is not active |
| `active` | the milestone is one of those iterations run against; its summary row reads `In progress` |
| `closing` | every row is `[x]`; the close is running |
| `closed` | the close landed; the detail moved to the changelog |

The milestone workflow does not begin before the prior top-level milestone is closed in the changelog. At close, no new decisions are made and no substantive work occurs.

Escalated far-reaching correctness work defers the close; the node stays `active` until the escalation completes. There is no `close-blocked` state: a deferred close is an `active` node whose close has not run.

## Milestone numbering

Milestones use fractal numbering that nests without limit:

```text
M{n}          - top-level milestone (e.g. M2)
M{n}.{m}      - sub-milestone (e.g. M2.6)
M{n}.{m}.{o}  - sub-sub-milestone (e.g. M2.6.1)
```

Non-integer labels ("Phase 1", "Phase 1.5", "Step A") are prohibited. A milestone with phases numbers them as discrete sub-milestones with distinct integers (M2.6.1, M2.6.2, ...).

## The record's shape

**Active sub-milestone task list** - the active sub-milestone carries a full task checklist grouped by functional area. This is the canonical task list.

**Acceptance criteria** - the active sub-milestone carries an `**Acceptance criteria:**` block listing the end-to-end operator checks that must pass before the sub-milestone is complete. The task list records what is built; the criteria describe what the operator runs and observes, not what files contain or what tasks are checked off. A criterion that duplicates a task checklist item is not an acceptance criterion.

**Citation resolution** - every dated record citation in `roadmap.md` and `roadmap_future.md` resolves in the tree that carries it. `scripts/check_record_citations.sh` is the gate; it runs in `scripts/lint.sh`, so the history-cleanup audit's per-commit gate loop applies it at each commit.

**Non-active sub-milestones** - carry an objective and scope paragraph, and their task rows may be written before the milestone becomes active, because task rows written only in a plan document are not tracked anywhere. A milestone holding an open row is never `Complete`, whatever its status column says. Deferred work from prior sub-milestones is filed in `roadmap_future.md`, not accumulated in the scope paragraph.

**Objective** - a milestone's objective is stated in one sentence. The scope paragraph beneath it carries the rest of the framing.

**Dependencies** - a sub-milestone names the prior sub-milestones it depends on, explicitly.

**Task granularity** - identify the file and nature of change, and name the class that must carry the outcome: `code`, `gate`, `data`, `record` or `procedure`. Where the milestone has excluded a class, the row names the exclusion. A row whose premise is a fact cites the record that carries the command showing it. The scope gate presents the class with the row, and a row that names none is refused there. Omit implementation detail; link to the discussion document if context is needed.

**Row headers** - a header names the work, so it opens with a verb, and a condition the row's premise states belongs in the row's text. The row states the intent and leaves the method to the doer, per [`state-intent-delegate-method`](../../../src/reasoning/agent-runtime/pi/config/agent/skills/communication-principle-state-intent-delegate-method/SKILL.md), and says nothing about the framing it replaced, per [`eliminate-metadiscourse`](../../../src/reasoning/agent-runtime/pi/config/agent/skills/communication-principle-eliminate-metadiscourse/SKILL.md).

**The Milestone Summary table** uses indentation to show parent-child nesting via the fractal numbering. Each sub-milestone is indented under its parent with `&nbsp;&nbsp;` prefixes. Links point to specific sections (roadmap anchors, future-roadmap anchors or changelog section anchors), never to file roots. A link names the whole heading of its target, so a heading that carries a suffix yields a longer fragment; a status or a removal note belongs in the entry body, not in the heading.

**Persistent sections** - Milestone Summary table, Upcoming Milestones, Future Security & Network Hardening, and Governance Hardening are structural and must not be removed. Remove an empty section immediately.

**The active set is derived, not stored.** Every Milestone Summary row reading `In progress` is active. A milestone open or a close flips its row's status and writes no other field; the roadmap carries no frontmatter for activity.

## Filing rules

**Decisions** - design decisions made during an iteration are recorded in the roadmap under the active sub-milestone entry. Format: short decision statement, rationale, and a link to the full record in the relevant architecture or discussion document. The roadmap is the accumulated decision log for the milestone.

**Open questions and under-specified work** - open design questions live in the discussion document, not the roadmap. The roadmap carries a single task entry referencing that document. A story-backed row is the same mechanism: an under-specified task whose specification lives in the story. The task is checked off when the document resolves.

**Not in scope** - each milestone carries a `#### Not in scope` sub-section nested under its milestone header, listing items indefinitely deferred or explicitly excluded from that milestone's scope, in point form. One sentence per item, with a link to the relevant discussion or architecture document if context is needed. Limitations are scoped to the milestone that produced them, not accumulated in a catch-all section. At milestone close, deferred items carry forward to `roadmap_future.md` or to the next active milestone's Not in scope section.

**Roadmap task placement** - a deferred item escalated to the roadmap lands where the operator decides. The agent proposing the filing names the milestone it thinks owns the subject and its reason in one line, and files nothing until the operator answers; there is no default milestone. Do not re-list an item that already exists in `roadmap.md` or `roadmap_future.md`; name it, do not duplicate it. Whether an item escalates to the roadmap or is re-deferred is the finding write-back decision, owned by the close invariants in [`iteration_protocol.md`](../../../docs/reference/iteration_protocol.md#iteration-invariants) and applied by `/wrapup` and `/milestone-close`; this convention owns only where the entry lands.

**Future-milestone rows link the requirement, not the artifact** - a row filed in `roadmap_future.md` names the requirement, story or design case it serves, never the path of an artifact that has not shipped. A row that presumes an unshipped artifact's shape fails when the artifact changes, and the implementation task is reconstructed from the requirement when the artifact ships.

**Sub-items and follow-ons** - a task decomposes into sub-rows only when a child is work in its own right: it has its own outcome, its own acceptance, and could be worked and closed on its own. Anything else stays in the parent's text - a step of a procedure, a step of a workflow's ordered execution, or a check the parent already carries. Record an open follow-on as its own row rather than as a sub-row of the row that raised it, unless the follow-on cannot be closed without its parent. A closed parent's summary text carries no open follow-on: the parent names it in one clause where a reader needs the link.

**Single-edit record defects** - a defect in the record layer that one edit fixes, found by a gate or a survey, is corrected in place. It does not become a roadmap row: write a row only when the work needs a design decision, spans iterations, or closes a policy gap. A sweep that finds several such defects produces one commit, not one row each.

**Ordering** - tasks may be ordered: a task can be sequenced after another task, or after a session that must run first. A task is *blocked* while something ordered before it has not completed. The roadmap carries no blocked marker: ordering is read from the rows at the moment a task is chosen.

## The exploration record

A record is not documentation and has no documentation mode. Its reader is a later session continuing the work, rather than a learner, a practitioner, an explainer or an index, so the four modes `project-documentation` states do not apply to it.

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
