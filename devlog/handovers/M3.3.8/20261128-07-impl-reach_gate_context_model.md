---
date: 2026-11-28
milestone: M3.3.8 - The reference and reach layer
type: Implementation
status: Closed
---

# Handover - Resolve a reference per context, and one reader per session

## Objective

Replace the reference rule's single path space with the per-context model the ADR settled, so a file the image ships and the entrypoint seeds is checked at both destinations and a link one reader cannot follow is a finding.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| A source with two destinations yields two contexts | `node -e '...context_of(...)'` over `src/reasoning/agent-runtime/pi/config/agent/AGENTS.md` prints `/opt/workflow/agent/config/agent/AGENTS.md` and `/home/agentuser/.pi/agent/AGENTS.md` | Agent [x] |
| A link one context reaches and another misses is a finding | `bash tests/test_linking.sh` -> `test_link_resolves_in_every_context_of_the_file` | Agent [x] |
| A prompt reaches a sibling root of its own image | `node -e 'check_file(..., "src/reasoning/agent/prompts/iter.md", "[x](/opt/workflow/agent/skills/writing-for-agents/SKILL.md)")'` returns no finding | Agent [x] |
| A prompt may not reach a repository-only path | the same call with `../../../docs/adr/a.md` returns `outside-context-root` | Agent [x] |
| The Markdown rule and the gate read one implementation | `grep -c 'image_path_of\|sources_of' scripts/lint/linking.mjs scripts/lint/reach_gate.mjs` returns 0 for both | Agent [x] |
| The suite and the lint umbrella pass | `bash scripts/lint.sh` and `bash tests/test_linking.sh` | Agent [x] |
| The slice this iteration covers is smaller than the ADR's file table | the ADR lists 12 files; this iteration changes 5 and deletes none | Operator |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| D1. A context is a **reader plus a placement**, not a placement alone | The first implementation gave each context one root, and the tree proved it wrong within a minute: a prompt linking a sibling image root is valid, because one session holds every destination. The reader carries the root set; the placement supplies the file's path in it. | ADR [`instruction_surface_declaration.md`](../../../docs/adr/instruction_surface_declaration.md), 2026-11-28 entry |
| D2. A cell whose runtime path sits inside the repository joins the working-tree reader | Its path is the project's, not the image's. A container that mounts the project reads it through the mount, which the manifest already declares. | this record |
| D3. Four documents changed their links from an image path to a code span | A project-tree document linking `/opt/...` is a pointer its offline reader cannot follow. The `linking` convention already says to name such a target rather than link it; the gate now applies the rule in the mirror direction. | the four files in Completed |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| The ADR's file table said one context per placement; the tree falsified it on the first run, 74 findings, most of them valid links from a prompt to a sibling image root | design | the model needed the reader level, and D1 records it | ADR 2026-11-28 entry, D1 here |
| `check_file` emitted the convention-name findings with an empty seeded set while the adapter emitted them again with the real one | implementation | double reporting; the rule now emits links only and the adapter owns the corpus | this record |
| The fixture suite asserts on message text, so ten tests pinned the old wording; the behaviour was unchanged | test | the assertions now name the finding kind, which is the stable contract | `tests/test_linking.sh` |
| The fixture tests read the real repository for target existence while the manifest comes from the repository root, so a fixture target must exist in the fixture's own tree | test | the new fixture creates its target rather than relying on the real tree | `tests/test_linking.sh` |
| Four shipped-but-project-read documents linked an image path, and no reader on a bare checkout could follow them | record | the gate found four dead pointers the old rule allowed | the four files in Completed |

## Completed

| File | Change |
|---|---|
| [`src/build/container-interface.mjs`](../../../src/build/container-interface.mjs) | `placements()`, `readers()` and `context_of()` added beside `pairs()` |
| [`scripts/lint/reach_gate.mjs`](../../../scripts/lint/reach_gate.mjs) | the rule: link parsing, per-context resolution, the finding kinds, the convention-name check |
| [`scripts/lint/linking.mjs`](../../../scripts/lint/linking.mjs) | reduced to the Markdown adapter: the exempt trees, the Active-record rule, the seeded corpus, the call |
| [`tests/test_linking.sh`](../../../tests/test_linking.sh) | a case for the `every` quantifier, and the assertions moved to the finding kinds |
| [`AGENTS.md`](../../../AGENTS.md) | the `write-locations` mention is a code span, not a link to an image path |
| `.agents/skills/work-log/runbooks/handover-maintenance/SKILL.md` | the `roadmap-maintenance` mention is a code span |
| `.agents/skills/work-log/runbooks/handover-maintenance/chain.md` | the `record-correction` mention is a code span |
