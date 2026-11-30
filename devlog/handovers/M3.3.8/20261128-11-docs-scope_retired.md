---
date: 2026-11-28
milestone: M3.3.8 - The reference and reach layer
type: Documentation
status: Closed
---

# Handover - Retire `scope` from the reach family

## Objective

Give the reach axis one name, and stop the section that holds a reader's paths from stating it a second time under the heading `Scope`.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| No layer section is headed `Scope` | `grep -c '^## Scope' AGENTS.md src/reasoning/agent-runtime/pi/config/agent/AGENTS.md` returns 0 for each | Agent [x] |
| Each heading names what its table holds | `## Working Directories`, `## Container Resources`, `## Delivery` | Agent [x] |
| The gate holds the new headings without a second list | `scripts/check_instruction_surfaces.sh` `layer_path_section` is the only declaration | Agent [x] |
| The subject table names each layer's new section | `bash tests/test_instruction_surfaces.sh` 11 passed | Agent [x] |
| The taxonomy names the axis once and defines `reachability` | `docs/reference/documentation_taxonomy.md` `## Reach`, paragraph two | Agent [x] |
| `context` is unchanged and gains no bare use | `git diff` touches no `context_of` and adds no bare `context` | Agent [x] |
| The tree still gates | `bash scripts/lint.sh` clean across 30 gates, `bash scripts/run_tests.sh` 1769 passed | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| D1. The sections are named by their subject, not by the axis | `## Reach` would have made each table a second statement of the axis, which is the defect the rename removes. Each section already opened by naming its own subject, so the heading was the sentence's noun. | [`documentation_taxonomy.md`](../../../docs/reference/documentation_taxonomy.md) `## Reach` |
| D2. `scope` keeps the sense it holds outside the reach family | `security.md` `## Scope`, the 23 `### Scope` registry subsections, the policy frontmatter and the retry-outcome field all mean the extent a statement, field or verdict governs. That is one sense, and it is not the axis. | `devlog/roadmap.md` `##### M3.3.8` |
| D3. `context` stays, with a constraint instead of a rename | It carries the file's reading, the agent's window and Docker's build input in one corpus. Dissolving it now costs 49 sites and decides nothing, so a new sentence qualifies it rather than adding a bare use. | the roadmap row's text |
| D4. The gate declares the two headings in one function | The subject table names one section per heading and cannot say which holds the paths, so the mapping lives in `layer_path_section` and the finding messages read it rather than repeating a literal. | `scripts/check_instruction_surfaces.sh` |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| The vocabulary gate rejected "the project layer's", while the same phrase is unremarkable in `docs/development/` | gate | the shipped-doc scan bans the qualifier-plus-`layer` sense and the maintenance doc escapes it, so the same sentence is legal in one file and not another | not fixed here; recorded for the surface whose subject it is |
| The heading change makes the two layers' tables non-parallel by name | record | a reader seeing two differently named tables may not recognise them as one axis's projections | closed by the taxonomy's paragraph two, which names both in one sentence |

## Completed

| File | Change |
|---|---|
| [`AGENTS.md`](../../../AGENTS.md) | `## Scope` becomes `## Working Directories` |
| [`src/reasoning/agent-runtime/pi/config/agent/AGENTS.md`](../../../src/reasoning/agent-runtime/pi/config/agent/AGENTS.md) | `## Scope` becomes `## Container Resources` |
| [`docs/development/instruction-surface-conventions.md`](../../../docs/development/instruction-surface-conventions.md) | `## Scope` becomes `## Delivery`, its three self-references, and the two subject-table rows |
| [`scripts/check_instruction_surfaces.sh`](../../../scripts/check_instruction_surfaces.sh) | `layer_path_section`, `layer_paths` taking a heading, four messages |
| [`tests/test_instruction_surfaces.sh`](../../../tests/test_instruction_surfaces.sh) | fixtures carry both new headings; the renamed-heading case names the new literal |
| [`docs/reference/documentation_taxonomy.md`](../../../docs/reference/documentation_taxonomy.md) | `## Reach` names the axis, defines `reachability`, and states why a heading names its subject |
| [`devlog/roadmap.md`](../../../devlog/roadmap.md) | the parent row retitled; the `scope` sub-row closed; the third sub-row's carrier renamed |
