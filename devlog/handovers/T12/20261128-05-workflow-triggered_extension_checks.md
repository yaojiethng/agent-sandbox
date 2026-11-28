---
date: 2026-11-28
milestone: T12 - Pi Dependency and Extension Upkeep
type: Workflow
status: Closed
---

# Handover - Trigger the extension checks by contract boundary

## Objective

Replace the blanket rule that every extension change runs the name-surface and fresh-install probes with triggers that match what each check proves, so ordinary commits stay offline and pin-coupling checks run when the pin can move.

## Scope

- Update the evidence and run sections of `.agents/skills/extension-acceptance/SKILL.md`.
- Align the run condition in `tests/knowledge/knowledge_pi_extensions_fresh_install.sh`.
- Record the trigger table and the reason in this handover.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The skill names one trigger per evidence type. | read `## Which checks a change owes` | Agent: every change, import change, pin/manifest/peer change, release, real-process seam |
| Ordinary extension changes stay on the offline suite. | `make test` | Agent: `1768 tests across 133 files, 0 failed, 0 skipped` |
| The fresh-install script states its trigger. | read its header | Agent: pin, package manifest or peer dependency change, and release |
| The fresh install still runs when triggered. | `bash tests/knowledge/knowledge_pi_extensions_fresh_install.sh` | Agent: `1 passed, 0 failed`; pi 1.7.0 |
| The lint umbrella is clean. | `bash scripts/lint.sh` | Agent: clean across 31 gates |
| No new Make target. | `Makefile` unchanged | Agent: no diff |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| Every change runs `make test`; name surface runs when a pi or pi-ai import changes; fresh install runs when the pin, manifest or peer dependencies change; the image gate runs at release. | The load and packed-package gates already prove the package against the installed pi. The name and fresh probes prove the pin contract, which moves only at those triggers. | the acceptance skill |
| The fresh-install header names the same triggers as the skill. | The header previously required the probe for every extension change and contradicted the trigger table. | `tests/knowledge/knowledge_pi_extensions_fresh_install.sh` |
| A release is the host provider image build. | It is the first point the pinned pi and the copied config coexist, and the image gate is code-enforced. | the acceptance skill |
| The skill carries the trigger table; the tests carry the commands. | A second command copy in the skill would drift from the test headers. The skill still needs the command to run, so it names it once. | the acceptance skill |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| A blanket every-change rule would require npm and the registry for a source-only change. Neither probe is part of `make test`, so the rule was discipline, not a code gate. | verification gap | Offline or registry-outage commits would lose their acceptance evidence. | the trigger table |
| The probes cost little when warm: name surface 0.7 s, fresh install 7.5 s. The cost is the registry dependency, not wall time. | measurement | The decision is about availability and scope, not speed. | this record |
| The image gate covers runtime load but not RPC or a type-only import. | residual risk | A pin or import break can survive to release unless the triggered checks run. | the trigger table; the acceptance skill |
| No executable enforces the trigger table. The image gate is the only unskippable check. | residual risk | The release procedure must name the fresh install; otherwise it can disappear. | the acceptance skill; `pi-bump` |

## Completed

The skill now states five triggers, the fresh-install script names its trigger, and the every-change rule is gone.
