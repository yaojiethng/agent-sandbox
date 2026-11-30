---
date: 2026-11-28
milestone: M3.3.8 - The reference and reach layer
type: Implementation
status: Closed
---

# Handover - One skill carries the reference judgement, and the frontmatter states a claim

## Objective

Close the Consolidate row by merging the two reference principles into one skill whose frontmatter an agent can select on and act from, and hold the neighbour relation symmetric by a gate rather than by hand.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| One skill states the reference judgement | the corpus holds `communication-principle-make-your-referents-reachable`; both old directories are deleted; `check_principle_frontmatter.sh` reports 26 principles, 0 findings | Agent [x] |
| The intent states a claim | `metadata.intent` reads "No prerequisite a sentence leans on is left unreachable; the reader who cannot reach it cannot understand what the text says." | Agent [x] |
| The description triggers on an observable act | it opens "Apply when you reach outside the text for a referent" | Agent [x] |
| The neighbours stay symmetric | `asymmetric-neighbour` in `principle_inventory.mjs`; two new cases in `tests/test_principle_frontmatter.sh`, 19 pass; corpus clean | Agent [x] |
| Every carrier names the survivor | `grep -r "write-for-the-reader\|link-what-the-reader-can-open"` finds no live reference outside the handovers and the feedback record | Agent [x] |
| The tree still gates | `bash scripts/lint.sh` clean; `bash scripts/run_tests.sh` passed | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| D1. One skill, not a rename | Both skills carried one intent byte-for-byte identical, so a rename would have left the second statement in place | `docs/adr/principle_skill_shape.md`, 2026-11-28 |
| D2. The intent states a claim, the description an act | A topic cannot be disagreed with and a rule cannot follow from it; the reader's state is unobservable to the agent holding the description, so a trigger phrased on it never fires | same ADR entry |
| D3. `leitwort: reachability`, with the axis restated | The axis's property is the reader's context - no wasted context, no gap, no avoidable load - and `reachability` is one of the means it keeps. `order-for-incremental-parsing` already sets the property-word precedent with `incrementality` | `docs/reference/documentation_taxonomy.md` `## Reach` |
| D4. The mechanism reads "never presupposes context that the reader does not hold" | The operator's wording was "context that isn't real"; *hold* makes the false-hold rung expressible, which "isn't real" cannot | the skill's `metadata.mechanism` |
| D5. The body binds referent and prerequisite in one line | The intent carries the second word and the description the first, so the collision is settled where both are read | the skill's `## The two words` |
| D6. `preserve-original-wording` and `provide-evidence` are reached by prose handoff, not as neighbours | Neither declares an edge today, and asserting adjacency in their files is the operator's call, not the merge's | roadmap row "The `preserve-original-wording` and `cut-metadiscourse` boundaries" |
| D7. The permitted-form case moved into the merged body | Deleting `write-for-the-reader` without it would have destroyed a rule that has no other home | the skill's `## Where the sentence names only the prohibition` |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| `metadata.neighbours` symmetry was held by no gate: `principle-change.md` calls the list symmetric, and removing one back-edge left the frontmatter gate clean | gate | six lists change by hand at every merge, and a one-way edge is invisible from the file a reader opens | closed: `asymmetric-neighbour`, two test cases |
| The corpus held three pre-existing one-way edges, all on `principle-remove-the-passthrough`, and no other file named it in frontmatter or prose | record | the forward entries asserted adjacency that nothing supported | closed: the three dropped, reversible with one word |
| Two carriers used a skill name as their example and would have named a deleted skill | record | the naming-scheme example in `signposting.md` and the citation registry entry both pointed at the old names | closed: both repointed |

## Completed

| File | Change |
|---|---|
| [`communication-principle-make-your-referents-reachable/SKILL.md`](../../../src/reasoning/agent-runtime/pi/config/agent/skills/communication-principle-make-your-referents-reachable/SKILL.md) | new: the two bodies merged, the Why rebuilt on the noticing/not-noticing fork, three anchors, three test questions |
| `communication-principle-write-for-the-reader/`, `communication-principle-link-what-the-reader-can-open/` | deleted |
| [`scripts/principle_inventory.mjs`](../../../scripts/principle_inventory.mjs) | `asymmetric-neighbour`, after the walk, so a back edge in a later file is still seen |
| [`tests/test_principle_frontmatter.sh`](../../../tests/test_principle_frontmatter.sh) | two cases: a one-way edge fails, a mutual pair passes; fixtures made symmetric |
| [`tests/test_principle_inventory.sh`](../../../tests/test_principle_inventory.sh) | fixture corpus made symmetric, because the rule now reads every edge |
| [`principle-remove-the-passthrough/SKILL.md`](../../../src/reasoning/agent-runtime/pi/config/agent/skills/principle-remove-the-passthrough/SKILL.md) | three one-way neighbour entries dropped |
| [`AGENTS.md`](../../../src/reasoning/agent-runtime/pi/config/agent/AGENTS.md) | two index rows become one, under `correct disclosure` |
| [`docs/reference/documentation_taxonomy.md`](../../../docs/reference/documentation_taxonomy.md) | `## Reach` states the axis's property and names `reachability` as one means; the record-lifecycle pointer names the survivor |
| [`docs/adr/principle_skill_shape.md`](../../../docs/adr/principle_skill_shape.md) | the 2026-11-28 entry; the edge-case sentence that cited two skills repointed |
| [`linking`](../../../.agents/skills/linking/SKILL.md), [`project-documentation`](../../../.agents/skills/project-documentation/SKILL.md), [`signposting`](../../../.agents/skills/instruction-authoring/patterns/signposting.md), [`agent_workflow`](../../../docs/reference/agent_workflow.md), [`scope.md`](../../../workflow/coding-agent/prompts/scope.md), [`instruction-cleanup`](../../../workflow/coding-agent/skills/prose-review/runbooks/instruction-cleanup/SKILL.md), [`writing-for-agents`](../../../src/reasoning/agent/skills/writing-for-agents/SKILL.md), [`i-have-adhd.json`](../../../.agents/registry/citations/i-have-adhd.json) | each names the survivor |
| [`devlog/roadmap.md`](../../../devlog/roadmap.md) | the Consolidate row and its `link`-mechanism child closed; the boundary row promoted to its own row, because it can now be worked alone |
