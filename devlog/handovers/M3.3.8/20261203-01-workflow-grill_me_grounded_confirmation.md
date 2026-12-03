---
date: 2026-12-03
milestone: M3.3.8 - The reference and reach layer
type: Workflow
status: Closed
---

# Handover - The interview pauses on an interruption and grounds its confirmation

## Objective

Land two operator clauses in the `grill-me` interview: an assumption pass that grounds the confirmation in checks it actually ran, and an interruption that pauses the interview and restates the question in full on resume.

## Scope

`src/reasoning/agent/skills/grill-me/SKILL.md`: the close paragraph that became the assumption pass, one new interview paragraph for the interruption, and the term for the interviewed party throughout.

Out of scope: the T7 roadmap row that carries the behaviour family, which predates these two rules and is left as it stands.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The confirmation is grounded rather than asserted | the close paragraph: enumerate assumptions explicitly, name the evidence and the falsifier for each, run the cheap checks now | Agent [x] |
| An interruption pauses the interview and the full question is restated on resume | the paragraph opening "When the operator interrupts the interview" | Agent [x] |
| The interviewed party carries one word, "operator", at every site | `rg -i user src/reasoning/agent/skills/grill-me/SKILL.md` returns nothing (8 sites changed, the description included) | Agent [x] |
| The assumption pass is one paragraph with the done sentence, not a section | the file ends on that paragraph; no heading between `## Interview` and it | Agent [x] |
| The tree gates | `bash scripts/lint.sh` clean across 30 gates; `bash scripts/run_tests.sh` 1776 of 1776 passed | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| D1. The interviewed party is "the operator" everywhere, not "the user" | the operator's ruling: the body had two words for one person, and the new clauses arrived in "operator" | the skill, 8 sites |
| D2. The assumption pass folds into the done sentence | the operator's ruling: the sentence already owns "nothing left silently assumed", so a sibling section stated one rule twice | the close paragraph |
| D3. Three draft embellishments are withdrawn | the clauses are the operator's wording, and `preserve-original-wording` makes the restatement a proposal, not an edit: the enumeration of what "full" covers, the lost-working-memory illustration, and the handling rule for a failing or expensive check | this handover |
| D4. The "once the frontier is empty" seam is the drafter's | the clause needs a place in the interview's sequence, and the done sentence is where that sequence ends | the close paragraph |

## Decisions pending

| Decision | Why it waits |
|---|---|
| Whether the T7 roadmap row takes these two rules | the row records the family's prior landing; the operator has not ruled on amending it |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| F1. The T7 row describes the family in "user" terms and predates both rules | record | the row under-describes the skill; it does not misdescribe it | pending, no edit |
| F2. The interview's ordering still has no automated check | record | unchanged from the previous landing of this family; the next real interview is the check | the T7 instrumentation half |

## Completed

| File | One-line change |
|---|---|
| [`grill-me/SKILL.md`](../../../src/reasoning/agent/skills/grill-me/SKILL.md) | the interruption pauses and restates the full question; the close enumerates assumptions with their evidence and falsifier and runs the cheap checks; "operator" throughout |
