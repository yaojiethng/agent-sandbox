---
date: 2026-12-05
milestone: M3.3.8 - The reference and reach layer
type: Documentation
status: Closed
---

# Handover - the boundary lists follow the definition

## Objective

Rewrite the boundary lists written before the list had a definition, so each entry names an ambiguous case, its owning skill and what that skill does; drop the entries that name no ambiguity.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| No principle carries a boundary as prose with inline links | the sweep count, `prose-only=0` across 26 principles | Agent [x] |
| Every boundary list has one entry per case, each with the case, the owner and what the owner does | the eleven lists, thirty entries | Agent [x] |
| An entry whose clause names no owning skill is no longer an entry | `principle-approval-writes-the-artifact` moved its clause into the rule part, `principle-match-precision-to-stakes` cut a restatement of its opening, `communication-principle-define-terminology-before-use` keeps its section as it stood | Agent [x] |
| Every declared neighbour edge is symmetric | `scripts/principle_inventory.mjs`, 26 principles, 0 findings | Agent [x] |
| The lint gate and the suite pass | `bash scripts/lint.sh`; `bash scripts/run_tests.sh` | Agent [x] |
| The row closes with its landing note | `devlog/roadmap.md` - The other twelve boundary lists follow the definition | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| A clause with no owning skill is a limit, not a boundary entry | The definition makes the owner part of the entry; a clause naming no skill stated what the rule governs, which the rule part carries | this record, D1 |
| A clause with no owner stays a limit, in place unless it is a restatement | `match-precision-to-stakes` restated its own opening sentence, so it went; `define-terminology-before-use` states three limits and no boundary, so its section stands | this record, D2 |
| The case label is the operator's clause, and only the act clause is new | 26 of the 30 labels appear verbatim in the pre-pass text; the four new ones sit in parts that had no list | this record, D4 |
| `principle-single-source-of-truth` gained a list though C did not name it | F1 of handover `20261205-01` triaged the missing case here, and the edge was declared without it | this record, D3 |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| F1 Eight principles declare neighbour edges and carry no boundary list, so the ambiguous case those edges imply is stated nowhere: `justify-materialization-cost`, `produce-just-in-time`, `define-terminology-before-use`, `dont-forecast-undone-work`, `keep-context-in-view`, `name-the-value-not-a-literal`, `order-for-incremental-parsing`, `state-intent-delegate-method` | boundary | the row's subject was the existing lists; the absent ones are a second defect class and need their own row | new row, next iteration's scope proposal |
| F3 My first pass rewrote the operator's clauses into a parallel template, which is a reword of text the author settled on | voice | the labels went back to the author's words, and the act clause is the only addition | this commit |
| F2 The inventory gate holds the edges symmetric and reads no body, so an entry naming an owner the file does not declare passes unnoticed in the other direction | gate | the one-way check caught four missing declarations this pass; the reverse has no check | this record |
