---
date: 2026-11-28
milestone: T12 - Pi Dependency and Extension Upkeep
type: Workflow
status: Closed
---

# Handover - Retire the model-refresh extension

## Objective

Remove `model-refresh` once pi 1.7.0's baked `opencode-go` catalog carries the endpoint chat models, and remove the task entries and carriers that exist only for that extension.

## Scope

The extension, its test suite and knowledge tests, its acceptance-gate rows, the open roadmap rows that describe its bug and feature requests, the T12 blurb, and the `model-failover` comments that name it. Historical handovers stay as written. No pin change.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The extension and its suite are gone. | `test ! -e src/reasoning/agent-runtime/pi/config/agent/extensions/model-refresh`; `test ! -e tests/extensions/pi/model-refresh`; `test ! -e tests/test_model_refresh.sh` | Agent [x] |
| pi 1.7.0 serves the endpoint chat model without the extension. | a temp agent home without the extension lists `opencode-go/hungerg-free` with `pi --list-models hungerg` | Agent [x] |
| No shipped source, test or skill still names the extension as live. | `rg -n "model-refresh" src tests .agents/skills workflow` returns only historical or retired references | Agent [x] |
| The acceptance gate covers the three remaining extensions. | `bash tests/test_pi_extensions.sh` and `bash tests/knowledge/knowledge_pi_extensions_fresh_install.sh` | Agent [x] |
| The open task entries for the extension are gone; the closed group says it was retired. | `rg -n "model-refresh" devlog/roadmap.md` | Agent [x] |
| The suite and the lint gates pass. | `bash scripts/run_tests.sh`; `bash scripts/lint.sh` | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| Retire the extension rather than update its base URLs and endpoint filter. | pi 1.7.0 bakes all 31 `opencode-go` chat models, including `hungerg-free`; the endpoint-only ids are classifiers and embeddings, which the extension wrongly serves as chat. The upstream catalog now owns the job, and models.dev is not a reason to keep a source because it has been broken. | this record |
| Delete the open roadmap rows for the extension's bug report and feature requests; keep the closed improvement group with a retirement note. | The open rows describe work that no longer has an artifact; the closed group is history and the note explains why the code is gone. | `devlog/roadmap.md` |
| Leave the historical handovers and the pi-core reports untouched. | The handovers are the record of what was built; the default-model and scoped-model reports describe pi behavior, not this extension. | this record |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| pi 1.7.0's baked `opencode-go` catalog has 31 chat models and includes `hungerg-free`; the 37-entry endpoint adds only classifiers and embeddings. | fact | the original endpoint-only chat defect is fixed upstream; the remaining endpoint ids are non-chat | this record |
| `models.dev` was proposed as a metadata reason to keep the extension, but it has been broken and is not decisive. | fact | metadata freshness is not a reason to keep the extension | this record |
| The open `model-refresh` feature rows describe a status line and a badge from a README that is being deleted. | record | they would point at no artifact after the removal | `devlog/roadmap.md` |

## Completed

The extension, its suite and its knowledge tests are deleted; the runtime copy under `/home/agentuser/.pi/agent/extensions/` is removed. pi 1.7.0 without the extension lists `opencode-go/hungerg-free`. The acceptance gate now covers the three remaining extensions. The T12 blurb lists those three, the closed `model-refresh` group carries its retirement note, and the open bug and feature rows are gone. The suite reports 1,761 tests across 132 files; lint is clean across 31 gates.
