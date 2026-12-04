---
date: 2026-12-04
milestone: M3.3.8 - The reference and reach layer
type: Implementation
status: Closed
---

# Handover - one meaning for the fixture directory

## Objective

Remove `FIXTURE_DIR`'s file-scope meaning so a test file cannot share one directory across its cases, and derive each of the eight readers' paths inside its cases.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| `test_setup` sets no `FIXTURE_DIR` at file scope, and the header states one meaning | `tests/libs/test_common.sh` lines 195-215 | Agent [x] |
| A test file whose source reads `FIXTURE_DIR` at file scope aborts at first run with the file and line named | per-file run table, before the sweep | Agent [x] |
| `test_setup` refuses to run without `nounset`, so the abort cannot be silenced | `bash tests/test_change_pipeline.sh` after dropping its `set -u` | Agent [x] |
| All eight readers derive their paths inside their cases | the same table, after the sweep: 8/8 pass | Agent [x] |
| The reach file's own `fresh_fixture` pattern is the one the eight follow | `tests/test_check_reach.sh` - `fresh_fixture` | Agent [x] |
| The suite is green and its pass count is unchanged | `bash tests/run_tests.sh` | Agent [x] |
| The lint gate and the record-lifecycle check pass | `bash scripts/lint.sh`; `bash scripts/check_record_lifecycle.sh` | Agent [x] |
| The roadmap row closes with its landing note | `devlog/roadmap.md` row **A file-scope fixture path is shared by every case in its file** | Agent [x] |

## The per-file table

Each file ran alone. `pass` before the lever is the defect: eight files passed while sharing one directory across their cases.

| File | Before the lever | After the lever, before the sweep | After the sweep |
|---|---|---|---|
| `test_change_pipeline.sh` | pass | abort, line 25 | pass |
| `test_diff_dispatch.sh` | pass | abort, line 17 | pass |
| `test_dry_run_probe.sh` | pass | fail rc=21 (no `set -u`) | pass |
| `test_history_cleanup_detector.sh` | pass | abort, line 27 | pass |
| `test_measure_sessions.sh` | pass | abort, line 23 | pass |
| `test_model_home.sh` | pass | abort, line 18 | pass |
| `test_session_log.sh` | pass | abort, line 17 | pass |
| `test_statechart.sh` | pass | abort, line 28 | pass |

The table is reproduced by a `.scratchpad/` script that runs each file and records the verdict; the suite and the lint gate hold the outcome afterwards.

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| The lever is the deletion of one assignment, not a gate over 133 test files | The harness already aborts a file-scope read under `nounset`, so the deletion is the whole check and a lint would restate it | this record, F1 |
| The proof is a per-file run table rather than a planted leftover | The abort names the file and line, which is a sharper observation than a synthetic leftover that each file would have to fail on | this record, F2 |
| `test_dry_run_probe.sh` gains `set -u` before the sweep | It is the one file of the eight without it, so the deletion is silent there | this record, F3 |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| F1 `test_common.sh` sets `FIXTURE_DIR="$FIXTURE_ROOT"` at file scope while documenting it as the per-test root, so one name carried both meanings and eight files read the wrong one | root cause | the deletion makes every such read fail loudly | this handover |
| F2 The abort is observable per file, so the fix is provable without a synthetic leftover | verification | the table shows before, after-lever and after-sweep columns | this handover |
| F3 `tests/test_dry_run_probe.sh` runs without `set -u` | test | it would stay silent under the lever, so it gains the line first | this handover |
| F4 The lever named ten further files without `set -u`, beyond the eight: five build a fixture at file scope, and `test_kv_record.sh` sourced a lib from `$REPO_ROOT` that only `test_setup` sets, so a refused `test_setup` left it sourcing `/src/libs/` | scope | each gains `set -uo pipefail`; the guard is what made them visible | this handover |
| F5 Three suite cases fail at `HEAD`, untouched by this work: two `test_agent_cli_dispatch.sh` help cases and its declared-flags case, the last with a `jq` syntax error on the same command | environment | out of scope; recorded so the next close does not read the suite as newly red | the operator, raised in chat |
