---
date: 2026-12-04
milestone: M3.3.8 - The reference and reach layer
type: Implementation
status: Closed
---

# Handover - the reach gate's fixture root per test

## Objective

Derive the reach test's fixture root inside each case, so a case that leaves a file behind cannot fail its neighbour, and prove the isolation with a case pair that runs in order.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| No path is computed from `FIXTURE_DIR` at file scope | `grep -n 'FIXTURE_DIR' tests/test_check_reach.sh` names only `fresh_fixture` | Agent [x] |
| Every case derives its root from its own `FIXTURE_DIR` and clears the globals a case may set | `tests/test_check_reach.sh` - `fresh_fixture`, one call per case | Agent [x] |
| The workarounds the shared root forced are gone: no `unset` and no `rm -rf` cleanup in a case | `grep -n 'unset\|rm -rf\|rm -f' tests/test_check_reach.sh` returns nothing | Agent [x] |
| A case that leaves a failing file behind does not reach the next case, and the pair fails when the shared root returns | `bash tests/test_check_reach.sh` - 19/19; with `FIXTURE_ROOT_DIR` restored at file scope, the pair and five later cases fail | Agent [x] |
| The file passes as a whole and in isolation | `bash tests/test_check_reach.sh` from the repository root | Agent [x] |
| The reach mutation subset still proves its rows | `bash scripts/mutations_run.sh --only reach` | Agent [x] |
| The lint gate and the record-lifecycle check pass | `bash scripts/lint.sh`; `bash scripts/check_record_lifecycle.sh` | Agent [x] |
| The roadmap row closes with its landing note, and the same trap in the other test files is filed as its own row | `devlog/roadmap.md` - this row and the new row | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| The root derives in a `fresh_fixture` function each case calls first, rather than lazily inside the three writers | A reader of one case sees where its root comes from, and a case that forgets the call fails loudly on an unset variable rather than silently sharing a root | this record, D1 |
| `fresh_fixture` also clears `FOLDER`, `EXTRA_SOURCE` and `SETUP_FOLDER` | Those globals leaked the same way the files did, which is why the old cases carried `unset` lines | this record, D2 |
| The regression proof is a pair that runs in order, not a per-case assertion | The defect is only observable across cases, so one case must leave the file behind for the next case to miss it | this record, D3 |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| F1 Ten other test files compute a path from `FIXTURE_DIR` at file scope, where it is the scaffold root rather than a per-case root: the same trap, latent wherever a case leaves a file behind | test | the reach file is fixed and the class is not | a new roadmap row, filed with this iteration |
| F2 The mutation check needs the *file-scope* assignment restored, not a sticky variable inside `fresh_fixture`: a variable set inside the case subshell cannot leak, so a sticky assignment proves nothing | test | the first attempt at the proof passed on a broken file and would have shipped an unbound test | this record, D3 |
| F3 `test_statechart.sh` carries the identical file-scope root and is the nearest neighbour to copy the fix from | test | the new row names it as the second instance | the new roadmap row |
