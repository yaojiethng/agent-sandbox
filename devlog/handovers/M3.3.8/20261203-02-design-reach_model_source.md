---
date: 2026-12-03
milestone: M3.3.8 - The reference and reach layer
type: Design
status: Closed
---

# Handover - The reach model gets a source, and every gate and test binds to it

## Objective

Move the reach rule from a prose statement and a code comment into one model source that a gate reads, and bind each of its laws to a fixture or a mutation row, so the kind set can no longer be closed in a comment and open in the suite.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The model has one source, and each of its laws names the gate or fixture that binds it | `tests/model/reach/model.md`: the four records, the resolution function, L1-L4, and a binding named per law | Agent [x] |
| The kind set is closed where it is declared | a kind with an empty fixture or mutation cell fails `bash scripts/check_reach.sh` against `tests/model/reach/kinds.md` | Agent [x] |
| Every declared kind has a bite, and the kind set names no dead kind | the reach subset of `tests/mutations/catalog.jsonl` runs 9 rows and reports 9 proven; the withdrawn kind is recorded in D6 and F5 | Agent [x] |
| The taxonomy renders the model, and the render is held equal to the source | `docs/reference/documentation_taxonomy.md` `## Reach` generated block; a drifted kind table yields a finding | Agent [x] |
| One rule set sits behind both entries | `test_the_command_line_reports_a_rule_the_markdown_gate_reports` reports `unseeded-convention` from the command line; roadmap `:436` marked with its landing note | Agent [x] |
| The ADR carries the requirements and restates no model | `## Requirements` R1-R5 in `docs/adr/instruction_surface_declaration.md`; the dated entry names the model source and carries no record set or predicate of its own | Agent [x] |
| The tree gates | `bash scripts/lint.sh` clean across 30 gates; `bash scripts/run_tests.sh` reports `failed 0` | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| D1. Algebra, not TLA | the rule has no state, event or next-state relation; TLC is not run by the suite (`scripts/lint/change_pipeline.mjs:13`), so a module would be a hand-run second statement of one predicate | this handover; the ADR entry |
| D2. The model source is `tests/model/reach/`, and the taxonomy renders it | the house chain already runs once: `tests/model/change_pipeline/` holds the source, the document renders it, a gate holds the render | `tests/model/change_pipeline/model.md` |
| D3. The ADR holds the requirements and the dated decision, never the model | a dated entry is append-only, so a revised model would leave two live versions; a concept document is edited in place | `docs/adr/instruction_surface_declaration.md` |
| D4. The `:436` rule-set fix rides as L2's check | the defect is the law "contexts and the rule set have one derivation" read at the entry points; a separate iteration would re-derive it | `devlog/roadmap.md:436` |
| D5. The taxonomy's missing model-source kind is a separate row | it changes a seeded convention, and a convention change is its own decision | roadmap, filed at close |
| D6. `no-context` is withdrawn as a kind | `context_of` falls back to the working-tree reader for every file, so the kind could never fire; L1 now states the derivation as total and `check_file` throws when it is not | `tests/model/reach/model.md` L1; `tests/test_check_reach.sh` |
| D7. The model sits in `tests/model/reach/` and the taxonomy renders it by name | the taxonomy ships into the image, so it cannot link a repository-only path; the source is named in a code span and its table rendered | `docs/reference/documentation_taxonomy.md` `## Reach` |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| F1. Roadmap maintenance ran before this handover: M3.3.8 carries 11 open rows and no format violation, and the one record defect it had -- the permitted-form body appended to the sibling gate row -- was repaired in the check-in commit `c9c885a5` | record | none outstanding | this handover |
| F2. Three declared kinds have no mutation row: `unseeded-convention`, `no-context`, `missing-fragment`, against `L1` and `R1`/`R2` for the other rules | record | the kind set is closed in a comment and open in the suite | A3 |
| F3. The kind set is stated twice and neither copy is checked: `scripts/lint/reach_gate.mjs:12-21` and `documentation_taxonomy.md` `## Reach` | record | the drift class this iteration removes | A1, A4 |
| F4. `scripts/lint/change_pipeline.mjs:13` states that the change gate does not run TLC, so a `.tla` module is not suite-checked | record | decides D1 | D1 |
| F5. `no-context` could not fire: `context_of` returns the working-tree reader for every file under the root, so the kind was dead and the law behind it untestable | defect | a declared kind with no reachable cause, which is what a prose model hides | D6 |
| F6. Two mutation bindings were stale before this iteration: row 249's text no longer existed in the adapter, and rows 250 and 251 named a subject the runner's map carried no entry for, so neither could run | defect | the catalog reported bindings that proved nothing | repaired here: 249 retargeted, the `reach_gate.mjs` map entry added |
| F7. `tests/test_check_reach.sh` builds `FIXTURE_ROOT_DIR` once for the whole file, so cases share one fixture directory and a case that leaves a file behind poisons the next | defect | a new case passes alone and fails after a neighbour; this iteration's cases clean up after themselves, which is a workaround rather than the fix | filed at close |
