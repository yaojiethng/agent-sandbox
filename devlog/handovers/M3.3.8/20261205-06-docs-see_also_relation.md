---
date: 2026-12-05
milestone: M3.3.8 - The reference and reach layer
type: Documentation
status: Closed
---

# Handover - the neighbour relation is see-also, not a conflict

## Objective

State that a declared neighbour is a see-also relation rather than a claim about conflict, and close the row that asked every declared edge to name its case.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| `principle-skills.md` states the see-also convention and the two lead words | `.agents/skills/instruction-authoring/references/principle-skills.md` **See also.** | Agent [x] |
| The row closes with its landing note | `devlog/roadmap.md` - A declared edge states the case it implies | Agent [x] |
| The inventory gate reports no findings | `node scripts/principle_inventory.mjs`, 26 principles, 0 findings | Agent [x] |
| The lint gate and the suite pass | `bash scripts/lint.sh`; `bash scripts/run_tests.sh` | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| A neighbour is a see-also relation, not a claim about a conflict | the eight declared edges are same-subject, used-together or if-not-this-then-that relations, and none is a collision; asking each edge to name a collision case asked a question the relation is not | this record, D1 |
| A collision is a red flag that gets merged or deconflicted and written in a boundary list | the boundary list holds collisions; a declared edge that is a collision is a defect to fix, not a situation to invent | this record, D2 |
| The frontmatter keeps bare names and the body carries a **See also** list | the gate reads the frontmatter for symmetry, and the prose lives where the reader is | this record, D3 |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| F1 The scan's cross-links output names skills whose prose mentions a skill it does not list; the pass leaves them alone | record | the lists are untouched beyond the convention change | not filed |
