---
date: 2026-12-04
milestone: M3.3.8 - The reference and reach layer
type: Documentation
status: Closed
---

# Handover - the model source as a taxonomy record class

## Objective

Give the model source its row in the taxonomy's record table, and state in `decision-records` that an ADR records why a model beat its alternatives rather than restating the model.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The record table carries a model-source row, naming `tests/model/<subject>/`, the runner that checks it and the durability | `docs/reference/documentation_taxonomy.md` - The record table | Agent [x] |
| The model source's obligations are linked to `tests/testing/references/test-homes.md`, not restated | same row's `Governed by` cell; `grep -n 'tests/model/' .agents/skills/testing/references/test-homes.md` | Agent [x] |
| The durability paragraph names the model source as the rule's durable source, with the ADR still the record of why it was chosen | `docs/reference/documentation_taxonomy.md` - Durability | Agent [x] |
| The promotion topology carries the model-to-ADR step | `docs/reference/documentation_taxonomy.md` - Promotion topology | Agent [x] |
| `decision-records` states that an ADR records why a model beat its alternatives, and does not restate it | `.agents/skills/decision-records/SKILL.md` - The record set | Agent [x] |
| The audit table's row answers where a model lives and what it owes | `docs/reference/documentation_taxonomy.md` - Audience dispatch | Agent [x] |
| The lint gate and the record-lifecycle check pass | `bash scripts/lint.sh`; `bash scripts/check_record_lifecycle.sh` | Agent [x] |
| The roadmap row closes with its landing note | `devlog/roadmap.md` row **The taxonomy names the model source as a record kind** | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| The taxonomy row links `test-homes.md` rather than stating the model's obligations | `test-homes.md` already states the shape each subject's directory carries, and a second statement of it would be a collision | this record, F2 |
| The ADR is framed as the record of why a model beat its alternatives | The operator's framing: the model is the first design input and the ADR is its changelog | `.agents/skills/decision-records/SKILL.md` - The record set |
| The `not yet implemented` title suffix is dropped from this row only | The suffix states a status inside a title, so a closed row cannot carry it; the four rows still open keep theirs until their own iteration rules on them | this record, F3 |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| F1 The durability paragraph asserts the ADR is the durable source of truth of the approaches and the knowledge tests, which the model source splits: the rule is the model, the reasoning is the ADR | ownership | the paragraph carries the state this row changes, so it is edited with the rest | this handover |
| F2 `test-homes.md` already states the model source's obligations under `## tests/model/`, so the taxonomy row names that section rather than a second statement | single source | the row stays one line in a table | this handover |
| F3 Five rows in M3.3.8 carry a `, not yet implemented` suffix inside their title, which states a status where the title states a subject, and this row's title also carries `kind` as a noun the vocabulary rule bans | format | this row's suffix is removed, and the operator ruled the other four and the noun out in the follow-on bookkeeping commit | roadmap bookkeeping, 2026-12-04 |
| F4 The row's stated mechanism is one taxonomy row and one convention sentence, and the propagation adds the folder paragraph, the durability sentence, the promotion step and the audit row | scope | the additions are carriers of the changed state, not new scope | this handover |
