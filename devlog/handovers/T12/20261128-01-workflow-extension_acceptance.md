---
date: 2026-11-28
milestone: T12 - Pi Dependency and Extension Upkeep
type: Workflow
status: Closed
---

# Handover - the extension acceptance gate

## Objective

Make extension acceptance against pi a repeatable procedure: one load gate in the suite, one fresh-install probe against the pinned artifact, and a skill that states the evidence a change must carry.

## Scope

The four shipped extensions under `src/reasoning/agent-runtime/pi/config/agent/extensions/`; a shared load helper, a unit suite wrapper, a fresh-install knowledge test, the `extension-acceptance` skill, and the two pointers into it (`pi-bump` and the pre-close step). No extension source changes.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| Every shipped extension loads through pi's real resource loader against the installed pin. | `bash tests/test_pi_extensions.sh` | Agent [x] |
| The load gate fails when an extension has a loader error or is absent. | inject a temporary loader error in a copy of the fixture and run the helper | Agent [x] |
| A clean install of the pinned registry lock loads all four extensions and starts an RPC session. | `bash tests/knowledge/knowledge_pi_extensions_fresh_install.sh` | Agent [x] |
| The acceptance rule names the command and the clean result for each check. | `.agents/skills/extension-acceptance/SKILL.md` | Agent [x] |
| `pi-bump` and the pre-close step cite the acceptance rule. | `grep -n extension-acceptance .agents/skills/pi-bump/SKILL.md workflow/coding-agent/prompts/iter.md` | Agent [x] |
| The suite and the lint gates pass. | `bash scripts/run_tests.sh`; `bash scripts/lint.sh` | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| Share one Node helper between the unit gate and the fresh-install probe. | Both ask the same question of a different pi install, so a second loader implementation would be a second thing to drift. | `tests/libs/pi_extension_load.mjs` |
| Run both load paths offline. | The subject is module and config loading, not the live catalog; `PI_OFFLINE=1` removes network and cache state from the result. | this record; the helper |
| Keep the fresh-install probe a knowledge test. | It needs npm and network, so it cannot be a deterministic `make test` unit; the unit gate covers the installed environment. | `tests/knowledge/knowledge_pi_extensions_fresh_install.sh` |
| Put the evidence rule in a project skill, cited from `pi-bump` and Step 7. | The rule is read at the moment an extension or pin changes; a standalone document would be a second place to remember. | `.agents/skills/extension-acceptance/SKILL.md` |
| Add no Makefile target. | Makefile targets belong to the operator; the unit gate is auto-discovered and the knowledge test is invoked by the rule. | this record |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| The shipped `iter.md` cannot link the project-only `extension-acceptance` skill: the linking gate refuses a shipped document that names a repository-only target. The step names the evidence instead, and the skill owns the path. | gate | a reader of the shipped prompt cannot open the rule from the prompt | this record; `workflow/coding-agent/prompts/iter.md` |

## Completed

The load gate, the fresh-install probe, the acceptance skill and both pointers landed. `tests/test_pi_extensions.sh` runs in the suite; `tests/knowledge/knowledge_pi_extensions_fresh_install.sh` runs the pinned registry lock; the skill states the evidence table; `pi-bump` and `iter.md` cite it. The suite reports 1,763 tests across 133 files, and lint is clean across 31 gates.
