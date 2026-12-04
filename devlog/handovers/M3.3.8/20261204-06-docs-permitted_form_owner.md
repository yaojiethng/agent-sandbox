---
date: 2026-12-04
milestone: M3.3.8 - The reference and reach layer
type: Documentation
status: Closed
---

# Handover - the permitted-form rule and its owner

## Objective

Move the rule that a prohibition must name the permitted act out of `make-your-referents-reachable`, where no trigger of that principle fires on it, and into the principle that owns how an instruction's action is written.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| `structure-instructions-imperatively` carries the rule as its own part | its body, `**Where the sentence names only what not to do.**` | Agent [x] |
| `make-your-referents-reachable` no longer states the rule, and routes a reader who arrives with that case | its `**What it does not cover.**` | Agent [x] |
| The em-dash example leaves the referents table, because the ASCII rule already states the permitted form and a gate decides it | `communication-principle-make-your-referents-reachable` - The pattern; `project-documentation` - Plain ASCII | Agent [x] |
| The router row and the description name the new branch | `AGENTS.md` - Structure instructions imperatively; the principle's `description:` | Agent [x] |
| The lint gate, the instruction-surface gate and the record-lifecycle check pass | `bash scripts/lint.sh`; `bash scripts/check_instruction_surfaces.sh`; `bash scripts/check_record_lifecycle.sh` | Agent [x] |
| The suite is green | `bash scripts/run_tests.sh` | Agent [x] |
| The row closes with its landing note | `devlog/roadmap.md` - The permitted-form rule has a home | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| The owner is `structure-instructions-imperatively`, not `provide-evidence` | The defect is a sentence that names no act, and that principle governs how an instruction's action is written; `provide-evidence` governs artifacts standing where a description would, which a prohibition is not | this record, D1 |
| The rule moves as a rule part rather than as a referent case | The row read "which is a referent the text never supplies", which is why it landed in the wrong principle: the missing thing is the act, not a name the text took from outside | this record, D2 |
| The em-dash example is dropped rather than moved | `project-documentation` `**Plain ASCII.**` already states "a dash is a space-separated hyphen", and `doc-ascii.mjs` decides it, so a second statement would be a collision | this record, F2 |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| F1 The rule sat under a principle whose `**Fires on.**` is a name taken from outside the text, so nothing in that principle's trigger reached a prohibition | placement | the rule now sits where the trigger matches, and the old home routes on | this commit |
| F2 The em-dash case was also stated in the referents table, where it illustrated a pattern it does not belong to | duplicate | dropped, because the ASCII owner states the permitted form and its gate decides the case | this commit |
| F3 The moved paragraph carried no test or example, only the judgement, so its new home gained a rule part and no evidence | record | the new part carries an instead-of/give pair in the sentence, in the shape the host principle uses | this record |
