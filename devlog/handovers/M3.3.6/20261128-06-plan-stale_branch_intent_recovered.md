---
date: 2026-11-28
milestone: M3.3.6 - The instruction corpus and its map
type: Plan
status: Closed
---

# Handover - Recover the stale feature-map branch's intent

## Objective

Move the four decisions that `feat/M3_3_6-feature-map` took and the trunk never recorded onto the task list, and refuse the rest of that branch with its evidence.

## Scope

The branch stood six commits ahead of `feat/M_3-orchestration` and 255 behind it, at merge-base `5411597f`. Its whole delta is six files of records: `AGENTS.md` minus one line, `AGENT_FEEDBACK.md`, one closed handover's `milestone` field, and three new records. It carries no code, so nothing of it was ported.

Four items survived and land here:

| Item | Lands at |
|---|---|
| The feature map as a subject, with its inclusion rules | the `M3.3.6` row and [`20261128-design-open-feature_map.md`](../../discussions/20261128-design-open-feature_map.md) |
| The four instruction-defect classes, each with a detector | the `M3.3.6` row beneath the census gate |
| The instruction bill as one account with a baseline | the new `M3.1.3` sub-milestone |
| The third instance of the scripted-splice class | the `[A] 2026-11-02` feedback entry |

Out, and why:

- the retitle of M3.3.6 to *The feature map* and its three-step restructure -- `2da3b6fd` re-filed the same member rows on 2026-11-21
- the branch's `M3.3.7 - The principle corpus corrected` -- the number now names the completed *The principle corpus admission*, and its three subjects landed under M3.3.7 and M3.3.8
- the three reach rows it moved into M3.3.6 -- M3.3.8 owns the reach axis
- the `capability` collision finding -- `docs/reference/terminology.md` reserves the sense against the failure class, so the collision is closed

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| Each of the four items is on the task list, not only in this record | `grep -c 'feature map\|instruction-defect class\|instruction bill' devlog/roadmap.md` and `grep -c '2026-11-07, on a record' devlog/AGENT_FEEDBACK.md` | Agent [x] |
| The census row's forward reference resolves to a row | `sed -n '/^##### M3.3.6/,/^##### M3.3.7/p' devlog/roadmap.md \| grep -c 'instruction-defect class'` | Agent [x] |
| The feature map's design is named by one open row | `grep -c '20261128-design-open-feature_map' devlog/roadmap.md` | Agent [x] |
| The lint umbrella passes over the changed records | `scripts/lint.sh` | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| D1. The recovered items land under milestones that already carry their subject, and no new milestone is opened for them | M3.3.6 already holds the map and the census gate, M3.1 holds what the author spends, and a milestone cut for one row is a shell | this record |
| D2. The instruction bill's two halves stay with their current owners | the always-loaded half is M3.3.6's budget row and the per-run half is M3.6.2's ledger; moving either leaves one number with two owners | `devlog/roadmap.md` `##### M3.1.3` |
| D3. The branch's retitle, its M3.3.7 and its reach moves are not revived | the trunk took the same decisions by another route after the branch forked, and the branch's record cannot be cited from this tree | the Findings below |
| D4. The feature map's design lives in a discussion record, and its roadmap row states only the intent and the end | the trade-off between one row and two is what a doer needs and what a milestone row cannot carry without prescribing the method | [`20261128-design-open-feature_map.md`](../../discussions/20261128-design-open-feature_map.md) |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| The branch carries six record files and no code, so "port its code changes" was never a question | scope | the work is four filings and one refusal list | this record |
| The census row has forward-referenced `The four defect classes below` since `2da3b6fd` dropped that row on 2026-11-21, and no row followed | record | one edit; restoring the row resolves the reference rather than deleting the sentence | fixed here, named under Completed |
| The operator's four defect classes and the harmful class's measurement (154 correction turns across 550 sessions) existed in no file on the trunk | record | the only surviving copy was the branch's, and it is now a row | `devlog/roadmap.md` `M3.3.6` |
| M3.3.6's summary row reads `Not started` while its task list holds landed rows and this record files against it | record | the milestone sits outside the derived active set, so this handover is unassigned by the convention's rule; operator ruling 2026-11-28 keeps the row `Not started` and accepts the record being unassigned | this record |
| The branch's third splice instance hit a record, and the format gate that requires the section ran after the write | process | the class is unchanged and the gate's order is the new detail | `devlog/AGENT_FEEDBACK.md` `[A] 2026-11-02` |
| The branch numbered its principle-corpus subject M3.3.7, and the trunk gave that number to a different, completed sub-milestone | numbering | a recovered row that cited M3.3.7 would now point at another subject | this record |

## Completed

| File | Change |
|---|---|
| [`devlog/roadmap.md`](../../roadmap.md) | M3.1.3 opened with its summary row, objective and one row; the instruction-defect row restored under the census gate; the feature-map row added to M3.3.6 and its objective widened to name the map |
| [`devlog/discussions/20261128-design-open-feature_map.md`](../../discussions/20261128-design-open-feature_map.md) | the inclusion rules: the unit, the two-scope case, the derivation from the manifest, and the host-scope gap |
| [`devlog/AGENT_FEEDBACK.md`](../../AGENT_FEEDBACK.md) | the `[A] 2026-11-02` entry records the third instance and the unapplied mitigation |
| `devlog/handovers/M3.3.6/20261128-06-plan-stale_branch_intent_recovered.md` | this record |
