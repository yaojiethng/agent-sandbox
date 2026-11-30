---
name: task-list
description: "agent-sandbox's task-list convention - the roadmap, the future roadmap and the changelog: their shape, their states, their numbering, and the rules for filing into them. Use when a workflow procedure reads or writes the task list."
---

# task-list

| Record | Path |
|---|---|
| The current sub-milestone and its pending tasks | `devlog/roadmap.md` |
| The sub-milestones planned but not active | `devlog/roadmap_future.md` |
| The completed sub-milestones, in the order they closed | `devlog/changelog.md` |

The roadmap and its two companions are one record: a milestone title, a status, or an anchor that disagrees across them is one defect, whichever file it sits in.

`devlog/roadmap_future.md` is a planning document, not a historical record: its sections may be rewritten freely as understanding evolves, and the changelog is the permanent record.

| File | Open when |
|---|---|
| [`references/changelog.md`](references/changelog.md) | you append a changelog entry at a milestone close, or correct a closed one |

## The milestone identifier

A handover's `milestone` field names a milestone in the roadmap's active set: the milestone's identifier, a space-hyphen-space, then its name. The active set is every Milestone Summary row reading `In progress`. The identifier is a dotted path (`M3.3.1`, `T12`) and the name is the one the milestone carries in the roadmap. If a handover's `milestone` field names a milestone the roadmap does not carry, or whose summary row does not read `In progress`, the handover is unassigned.

## Marking a task done

**The invariant.** A completed task is marked, and the mark rides the commit that lands the artifact it describes -- so a completion that is reverted takes its marker with it. The roadmap is the sole task list: a task an iteration generates lands on the roadmap, not only in a handover.

**The marker obeys the nesting.** A parent row is `- [x]` only when every row beneath it is `- [x]`, however complete the parent's own text reads.

**A rejected completion reverts.** When the operator rejects a completion claim, the marker returns to `- [ ]`.

**A cancelled task is deleted, not marked.** A row whose task will never be done -- its subject gone, or the work superseded elsewhere -- is deleted from the roadmap and never marked `[x]`, because a completion mark on work nobody did records a cancellation as a delivery. The handover that deletes the row names the cancellation and its evidence.

**A closed row is edited in place.** A correction to a closed roadmap row changes its text directly and adds no marker; a correction that creates work is a new open row. The changelog is the exception, because it is the archive, and its form is in [`references/changelog.md`](references/changelog.md).

**Task cleanup runs when the row ends.** A row ends one of two ways: it completes, or it is cancelled and deleted. Both run the same cleanup, and the record layer is what that cleanup covers -- every discussion record the row names is re-pointed to another open row or deleted, in the same commit, as the `work-log` convention states. Cleanup covers the task's working documents as well as its records: a document under `.agents/drafts/` is owned while a roadmap line outside a closed row names it with its folder, and it is cleaned up with the task that ends. Cleanup covers no deliverable: a task delivers by completing, so every file that landed belongs to a row that completed, and a cancelled row owns none.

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

**Active sub-milestone task list** - the active sub-milestone carries a full task checklist grouped by functional area. This is the canonical task list; a handover references it and does not copy it.

**Acceptance criteria** - the active sub-milestone carries an `**Acceptance criteria:**` block listing the end-to-end operator checks that must pass before the sub-milestone is complete. The task list records what is built; the criteria describe what the operator runs and observes, not what files contain or what tasks are checked off. A criterion that duplicates a task checklist item is not an acceptance criterion.

**Citation resolution** - every dated record citation in `roadmap.md` and `roadmap_future.md` resolves in the tree that carries it. `scripts/check_record_citations.sh` is the gate; it runs in `scripts/lint.sh`, so the history-cleanup audit's per-commit gate loop applies it at each commit.

**Non-active sub-milestones** - carry an objective and scope paragraph, and their task rows may be written before the milestone becomes active, because task rows written only in a plan document are not tracked anywhere. A milestone holding an open row is never `Complete`, whatever its status column says. Deferred work from prior sub-milestones is filed in `roadmap_future.md`, not accumulated in the scope paragraph.

**Objective** - a milestone's objective is stated in one sentence. The scope paragraph beneath it carries the rest of the framing.

**Dependencies** - a sub-milestone names the prior sub-milestones it depends on, explicitly.

**Task granularity** - identify the file and nature of change, and name the class that must carry the outcome: `code`, `gate`, `data`, `record` or `procedure`. Where the milestone has excluded a class, the row names the exclusion. A row whose premise is a fact cites the record that carries the command showing it. The scope gate presents the class with the row, and a row that names none is refused there. Omit implementation detail; link to the discussion document if context is needed.

**Row headers** - a header names the work, so it opens with a verb, and a condition the row's premise states belongs in the row's text. The row states the intent and leaves the method to the doer, per [`state-intent-delegate-method`](../../../src/reasoning/agent-runtime/pi/config/agent/skills/communication-principle-state-intent-delegate-method/SKILL.md), and says nothing about the framing it replaced, per [`eliminate-metadiscourse`](../../../src/reasoning/agent-runtime/pi/config/agent/skills/communication-principle-eliminate-metadiscourse/SKILL.md).

**The Milestone Summary table** uses indentation to show parent-child nesting via the fractal numbering. Each sub-milestone is indented under its parent with `&nbsp;&nbsp;` prefixes. Links point to specific sections (roadmap anchors, future-roadmap anchors or changelog section anchors), never to file roots. A link names the whole heading of its target, so a heading that carries a suffix yields a longer fragment; a status or a removal note belongs in the entry body, not in the heading.

**Persistent sections** - Milestone Summary table, Upcoming Milestones, Future Security & Network Hardening, and Governance Hardening are structural and must not be removed. Remove an empty section immediately.

**The active set is derived, not stored.** Every Milestone Summary row reading `In progress` is active, and a handover's `milestone` names one of them. A milestone open or a close flips its row's status and writes no other field; the roadmap carries no frontmatter for activity.

## Filing rules

**Decisions** - design decisions made during an iteration are recorded in the roadmap under the active sub-milestone entry. Format: short decision statement, rationale, and a link to the full record in the relevant architecture or discussion document. The roadmap is the accumulated decision log for the milestone; iteration handovers log which decisions were made per iteration.

**Open questions and under-specified work** - open design questions live in the discussion document, not the roadmap. The roadmap carries a single task entry referencing that document. A story-backed row is the same mechanism: an under-specified task whose specification lives in the story. The task is checked off when the document resolves.

**Not in scope** - each milestone carries a `#### Not in scope` sub-section nested under its milestone header, listing items indefinitely deferred or explicitly excluded from that milestone's scope, in point form. One sentence per item, with a link to the relevant discussion or architecture document if context is needed. Limitations are scoped to the milestone that produced them, not accumulated in a catch-all section. At milestone close, deferred items carry forward to `roadmap_future.md` or to the next active milestone's Not in scope section.

**Roadmap task placement** - a deferred item escalated to the roadmap lands where the operator decides. The agent proposing the filing names the milestone it thinks owns the subject and its reason in one line, and files nothing until the operator answers; there is no default milestone. Do not re-list an item that already exists in `roadmap.md` or `roadmap_future.md`; name it, do not duplicate it. Whether an item escalates to the roadmap or is re-deferred is the finding write-back decision, owned by the close invariants in [`iteration_protocol.md`](../../../docs/reference/iteration_protocol.md#iteration-invariants) and applied by `/wrapup` and `/milestone-close`; this convention owns only where the entry lands.

**Future-milestone rows link the requirement, not the artifact** - a row filed in `roadmap_future.md` names the requirement, story or design case it serves, never the path of an artifact that has not shipped. A row that presumes an unshipped artifact's shape fails when the artifact changes, and the implementation task is reconstructed from the requirement when the artifact ships.

**Sub-items and follow-ons** - a task decomposes into sub-rows only when a child is work in its own right: it has its own outcome, its own acceptance, and could be worked and closed on its own. Anything else stays in the parent's text - a step of a procedure, a step of a workflow's ordered execution, or a check the parent already carries. Record an open follow-on as its own row rather than as a sub-row of the row that raised it, unless the follow-on cannot be closed without its parent. A closed parent's summary text carries no open follow-on: the parent names it in one clause where a reader needs the link.

**Single-edit record defects** - a defect in the record layer that one edit fixes, found by a gate or a survey, is corrected in place and named in the iteration's handover. It does not become a roadmap row: write a row only when the work needs a design decision, spans iterations, or closes a policy gap. A sweep that finds several such defects produces one commit and one handover, not one row each.

**Ordering** - tasks may be ordered: a task can be sequenced after another task, or after a session that must run first. A task is *blocked* while something ordered before it has not completed. The roadmap carries no blocked marker: ordering is read from the rows at the moment a task is chosen.
