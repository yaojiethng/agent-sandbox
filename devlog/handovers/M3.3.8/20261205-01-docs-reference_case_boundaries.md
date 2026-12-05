---
date: 2026-12-05
milestone: M3.3.8 - The reference and reach layer
type: Documentation
status: Closed
---

# Handover - the reference case reaches both boundaries

## Objective

Close the two boundary gaps the reference merge left: `preserve-original-wording` declared no edge to the principle that now holds the earlier-version case, and `eliminate-metadiscourse` held no reciprocal note for a session record that names its own session.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| `preserve-original-wording` declares the edges its boundary list links, and its list carries the earlier-version case with the owner and what the owner does | its `metadata.neighbours` and `**What it does not cover.**` | Agent [x] |
| `eliminate-metadiscourse` carries the session-as-subject entry, and declares the two edges its list now links | its `**What it does not cover.**` and `metadata.neighbours` | Agent [x] |
| `make-your-referents-reachable` names `preserve-original-wording` among the judgements it hands off to | its `**What it does not cover.**` | Agent [x] |
| Every declared edge is symmetric | `scripts/principle_inventory.mjs` `asymmetric-neighbour` finding count 0, via `bash scripts/lint.sh` | Agent [x] |
| The suite is green | `bash scripts/run_tests.sh` | Agent [x] |
| The row closes with its landing note | `devlog/roadmap.md` - The `preserve-original-wording` and `eliminate-metadiscourse` boundaries carry the reference case | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| The boundary list is the artifact, so every link in it is a declared neighbour | A list that links two principles while `neighbours` names one is an undocumented edge inside the file being repaired; the inventory's symmetry pass is what caught the second one | this record, D1 |
| `principle-single-source-of-truth` gains the back edge | `preserve-original-wording`'s boundary already linked it, so declaring the edge is the carrier of a link the list carried without a declaration | this record, D1 |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| F1 `principle-single-source-of-truth` declares the back edge but its own boundary list states no case for `preserve-original-wording`, so the edge reads one way in two files | boundary | the declaration is symmetric and the case is not; the list is the row below's subject | M3.3.8 - The other twelve boundary lists follow the definition |
| F2 `make-your-referents-reachable` carries its boundary as one prose sentence with four links rather than as a list | boundary | the definition asks for one entry per case; rewriting it belongs to the sweep, not to this row | M3.3.8 - The other twelve boundary lists follow the definition |
