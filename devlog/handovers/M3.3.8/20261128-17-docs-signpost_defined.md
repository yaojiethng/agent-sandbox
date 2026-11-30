---
date: 2026-11-28
milestone: M3.3.8 - The reference and reach layer
type: Documentation
status: Closed
---

# Handover - The signpost is defined once, and metadiscourse names its target

## Objective

Close the collision the audit found: our word for the name-and-description pair is the standard term for the prose the sibling principle deletes, and that sibling's description named only what to remove.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The word carries one sense | `signposting.md` `**The signpost.**` states the pair, and refuses both the prose sentence and the heading | Agent [x] |
| The sibling is named where the contrast is drawn | the same sentence names `cut-metadiscourse` at `$AGENT_HOME` | Agent [x] |
| The sibling's description states the positive target | "give the sentence its subject, and the deletion test decides what goes" | Agent [x] |
| The description triggers on something observable | a sentence's subject, which the writer can see | Agent [x] |
| The body's second sense of "signpost" is gone | both occurrences read "the headings" | Agent [x] |
| The tree still gates | `bash scripts/lint.sh` clean; `bash scripts/run_tests.sh` passed | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| D1. Define, do not rename | "Signpost" spells a pointer better than any alternative, and the fix is one clause where the term is defined | `signposting.md` |
| D2. The definition refuses two senses, not one | The corpus used "signpost" for the prose sentence (the pedagogic sense) and for the headings (its own body); both are now named and separated | `signposting.md`, `cut-metadiscourse` |
| D3. `cut-metadiscourse`'s description states the target, not the ban | `writing-for-agents`: a prohibition drags the banned behaviour into context; the positive target is what a writer can act on | the skill's `description` |
| D4. The description hands the mechanism to the body | "the deletion test decides what goes" is a division of labour, not a restatement of the test | the skill's `description` |
| D5. The path is a `$AGENT_HOME` code span, not a relative link | The first attempt used `../../../` and the reach gate reported `missing-target`: a project-layer file cannot reach the provider tree by a relative path | this handover |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| The corpus's own word for its naming surface is the standard term for the prose it forbids | terminology | a writer reading "signpost" in composition's sense writes "in this section we will", which the sibling deletes | closed: one definition, stated where the term is defined |
| `cut-metadiscourse` used "signpost" for headings in two places, a third sense | terminology | three senses across one corpus, and the gate reads none of them | closed: both read "the headings" |
| Shipped prose carries 13 metadiscourse markers, and one was written in `signposting` this session | record | the principles are not what fails; the moment of writing is | recorded, not fixed: no gate can read a sentence's subject |

## Completed

| File | Change |
|---|---|
| [`patterns/signposting.md`](../../../.agents/skills/instruction-authoring/patterns/signposting.md) | `**The signpost.**` defines the word and refuses the other two senses |
| [`cut-metadiscourse/SKILL.md`](../../../src/reasoning/agent-runtime/pi/config/agent/skills/communication-principle-cut-metadiscourse/SKILL.md) | the description states the target; the body says "the headings" in both places |
| [`devlog/roadmap.md`](../../../devlog/roadmap.md) | the row that holds this change, closed in the same commit |
