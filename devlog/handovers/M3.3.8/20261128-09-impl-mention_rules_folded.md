---
date: 2026-11-28
milestone: M3.3.8 - The reference and reach layer
type: Implementation
status: Closed
---

# Handover - Fold the mention rules in, and refuse the surface-table merge

## Objective

Carry the two mention rules into the one reach gate and delete `scripts/check_references.sh` with its scanner, so a reference has one command and one report.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| A skill invocation names a skill the tree provides, from the one gate | `bash tests/test_references.sh` 11 passed | Agent [x] |
| An absolute mention inside a built zone names a declared root, from the one gate | the same file, cases `test_an_undeclared_root_inside_a_zone_is_named` and `test_an_ancestor_of_a_declared_root_is_clean` | Agent [x] |
| The two checkers are gone and the umbrella is one gate shorter | `test ! -e scripts/check_references.sh scripts/lint/references.mjs`, and `bash scripts/lint.sh` reports 30 gates | Agent [x] |
| Each moved rule is still proven by its mutation row | rows 250 and 251 applied by hand: `tests/test_references.sh` exits 1 for each, and the file restores | Agent [x] |
| The suite passes | `bash scripts/run_tests.sh` 1769 passed | Agent [x] |
| The surface-table wrapper is deleted | **not met**: the merge was refused, see D2 | Operator |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| D1. The mention rules join `check_reach.sh`, and the corpus walk applies the record exemption | The rules read the same tree the link rule reads, and the record exemption is the layout's, not each rule's opinion. Two commands over one corpus is the second drift answer the ADR removes. | ADR [`instruction_surface_declaration.md`](../../../docs/adr/instruction_surface_declaration.md) 2026-11-28 entry |
| D2. `check_surface_table.sh` stays, against the ADR's file table | The merge was tried and reverted. The conformance gate fails closed on a missing manifest before it reaches any surface-table check, so the surface table's own missing-manifest fixture could not reach its subject; and the two subjects are unrelated, one asking whether the layers' tables equal the manifest and the other whether a reference document restates it. Merging 30 lines at the cost of a fixture contract and two coupled subjects is the wrong trade. | this record, and the ADR's file table needs the correction |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| The mutation catalog pinned two rows to `scripts/lint/references.mjs` with the old indentation, so both rows became no-ops the moment the rules moved | gate | a mutation row that no longer matches its subject reports nothing, and the two rules would have lost their only proof | rows 250 and 251 retargeted and re-proven by hand |
| The conformance gate's early exits make a second rule unreachable for that rule's own fixture | design | the ADR's file table overreached; the deletion is the wrong unit | D2, and a correction owed to the ADR |

## Completed

| File | Change |
|---|---|
| [`scripts/lint/reach_gate.mjs`](../../../scripts/lint/reach_gate.mjs) | `mention_sets`, `mention_files`, `check_mentions`, and the command's mention pass |
| [`scripts/check_references.sh`](../../../scripts/check_references.sh) | deleted |
| [`scripts/lint/references.mjs`](../../../scripts/lint/references.mjs) | deleted |
| [`scripts/lint.sh`](../../../scripts/lint.sh) | the deleted gate's entry removed |
| [`tests/test_references.sh`](../../../tests/test_references.sh) | drives the one gate, and carries a fixture taxonomy for the route half |
| [`tests/mutations/catalog.jsonl`](../../../tests/mutations/catalog.jsonl) | rows 250 and 251 retargeted at the merged rule |
| [`docs/development/instruction-surface-conventions.md`](../../../docs/development/instruction-surface-conventions.md) | the gate table names one script for the reference rules |
