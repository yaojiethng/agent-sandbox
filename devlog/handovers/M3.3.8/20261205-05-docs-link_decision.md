---
date: 2026-12-05
milestone: M3.3.8 - The reference and reach layer
type: Documentation
status: Closed
---

# Handover - the link decision, and the two judgements that disagreed on it

## Objective

State the decision that precedes a link, name the judgements that decide it, and settle the one case where two of them gave opposite instructions.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The three answers are stated once, with the owner of each | `communication-principle-make-your-referents-reachable` - **Before the anchor.** | Agent [x] |
| The cross-document caveat is settled: the statement stays where it belongs and the other document points there | `communication-principle-keep-context-in-view` - Where another rule wins | Agent [x] |
| The owners the new part names declare the edge in return | `scripts/principle_inventory.mjs`, 26 principles, 0 findings | Agent [x] |
| The lint gate and the suite pass | `bash scripts/lint.sh`; `bash scripts/run_tests.sh` | Agent [x] |
| The row closes with its landing note | `devlog/roadmap.md` - When a link is needed | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| The corpus owns the ordering, and the four judgements keep their own criteria | the taste was already covered, so a new statement of any criterion would be a second source | this record, D1 |
| The pointer principle carries the decision, ahead of the anchors | a writer arrives there holding a referent; the question that decides whether to link at all belongs before the rules for anchoring one | this record, D2 |
| `single-source-of-truth` wins the cross-document caveat | a copy beside the rule makes two statements of one caveat, and the working-memory cost is paid by pointing the reader at the statement, not by copying it | this record, D3 |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| F1 `keep-context-in-view` told the writer to put a second document's caveat beside the rule, which `single-source-of-truth` forbids; nothing was scoped to win | contradiction | the boundary entry now sends the caveat to its own statement and this document to a pointer | this commit |
| F2 The four criteria were each already stated, so the row needed coverage and ordering rather than a new judgement | record | the new part names all four owners and restates none of their criteria | this commit |
| F3 The row's account of the gap named `signposting`'s instruction case as the only instance; the criteria it lacked were in four principles, which the scan found and the row did not | record | the placement scan, not the row, decided where the statement lands | this commit |
