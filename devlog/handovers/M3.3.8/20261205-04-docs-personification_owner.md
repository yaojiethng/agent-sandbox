---
date: 2026-12-05
milestone: M3.3.8 - The reference and reach layer
type: Documentation
status: Closed
---

# Handover - personification sits with the metaphor

## Objective

Give personification its owner, in the principle that was decided for it, and restore the metaphor case the fold dropped from the same file.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| `define-terminology-before-use` names the personified artifact and both remedies | its second case in **The pattern.** | Agent [x] |
| The metaphor case is back with its examples and its judgment unchanged, against `align-the-mental-model` at `0b35290b~1` | the two examples and `that name` are verbatim; `thing` reads `concept` | Agent [x] |
| The description reaches the case, so the skill can be selected on it | `description:` | Agent [x] |
| The rule stays inside the second failure, so `It fails two ways` remains true | the file's own opening of **The pattern.** | Agent [x] |
| The lint gate and the suite pass | `bash scripts/lint.sh`; `bash scripts/run_tests.sh` | Agent [x] |
| The row closes with its landing note | `devlog/roadmap.md` - Personification has no owner in the corpus | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| The owner is `define-terminology-before-use`, the home `20261122-09` and the fold `0b35290b` both imply | the fold states "its four cases fail one way, so define-terminology-before-use owns them", and the pre-fold skill carried the metaphor row | this record, D1 |
| The case joins the second failure rather than becoming a third | a metaphor and a personified artifact are both a second name for a concept, and the file's own sentence `It fails two ways` would be false with a third | this record, D2 |
| `thing` reads `concept`, and the check is the gate | the vocabulary gate rejects `thing` as a noun in this file, and `concept` is the file's own word | this record, D4 |
| The personification remedy is mine, because the author gave none | the row stated the case and no fix, so the sentence offers the actor and the verb as the two repairs | this record, D5 |
| The remedy names both the actor and the verb the artifact can carry | `the plan holds it` fails as a name for the act, and the writer's own fix is either actor or verb | this record, D3 |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| F1 The fold `0b35290b` dropped the metaphor row, so the case `7bba2ccb` had moved into `align-the-mental-model` was left nowhere | propagation | restored here with the personification case, and the file states both | this commit |
| F2 The row's own text said "the metaphor row in `define-terminology-before-use` does not cover it", which was true only because the row was absent, not because it was narrow | record | the scan read the pre-fold file rather than trusting the row's account of it | this commit |
