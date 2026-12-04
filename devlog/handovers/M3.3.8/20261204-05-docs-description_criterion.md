---
date: 2026-12-04
milestone: M3.3.8 - The reference and reach layer
type: Documentation
status: Closed
---

# Handover - the description criterion, and the two that broke it

## Objective

Settle the description criterion by who may invoke the skill, then give the two model-invoked descriptions that carry no situation one, and record why the other three the row named owe none.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| `signposting` states the criterion keyed on `disable-model-invocation: true`, and the operator rule sits inside it rather than beside it | `.agents/skills/instruction-authoring/patterns/signposting.md` - The description | Agent [x] |
| `provide-evidence` names the situation in its first words | its `description:` line; the router row in `AGENTS.md` states the same clause | Agent [x] |
| `git-discipline` names the situations it is reached for | its `description:` line | Agent [x] |
| The audit over the three shipped roots reports no model-invoked description without a situation, except the one judged compliant | `.scratchpad/desc3.mjs` over the three roots: 53 skills, 14 operator-invoked, one definition-first description | Agent [x] |
| The three operator-invoked skills named by the row are recorded as owing none, with the line that says so | this record, F2 | Agent [x] |
| The lint gate, the instruction-surface gate and the record-lifecycle check pass | `bash scripts/lint.sh`; `bash scripts/check_instruction_surfaces.sh`; `bash scripts/check_record_lifecycle.sh` | Agent [x] |
| The row closes and states the corrected population | `devlog/roadmap.md` - the retitled row | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| The criterion keys on `disable-model-invocation: true` rather than naming an exemption | The row's five came from applying a model-invoked test to every file; a criterion that reads the field cannot be applied to the wrong class | this record, F1 |
| The two descriptions are rewritten; the three operator-invoked ones are not | `signposting` already says an operator-invoked description uses the operator's words, which those three do; rewriting them would add words no model routes on | this record, F2 |
| `principle-check-placement` is judged compliant although its situation is in the second sentence | The description is matched against the work in hand either way, and the leading sentence states what a check is, which the situation clause then restricts | this record, F3 |
| The stale installed `communication-principle-show-dont-describe` is left in place | The operator chose the description edit only; the stale root is the `[O] 2026-11-20` entry's and M3.1.2's row's subject | this record, F4 |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| F1 The criterion in `signposting` said nothing about who may invoke the skill, so the audit applied the observable-situation test to operator-invoked skills too and filed five | root cause | the criterion now opens with the field that decides, and `:23` keeps only the router sentence | this commit |
| F2 Of the row's five, `handoff`, `recovery` and `retro` carry `disable-model-invocation: true`, so their descriptions use the operator's search words, which each already does | correction | the row's population is three exempt and two governed | this record |
| F3 `principle-check-placement` opens with a definition and names its situation in the second sentence | audit noise | judged compliant; the heuristic flags it, a reader would not | this record |
| F4 The only installed skill sharing `provide-evidence`'s intent is `communication-principle-show-dont-describe`, this repository's own name before `91a7e8ca` renamed it; the installed copy is pre-rename content linking two principles retired since | provenance | no merge is due, and the live index keeps a stale alias until the seed is fixed | the `[O] 2026-11-20` feedback entry and M3.1.2's installed-layer row |
