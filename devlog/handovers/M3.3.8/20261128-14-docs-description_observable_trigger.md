---
date: 2026-11-28
milestone: M3.3.8 - The reference and reach layer
type: Documentation
status: Closed
---

# Handover - A description triggers on an act the agent can observe

## Objective

Close the gap the merge exposed: the signposting pattern asked a description to name a situation, and a condition only a whole-document read can settle satisfied that ask while never firing.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The pattern states what makes a situation observable | `signposting.md` `**The description.**` names the act the writer performs at the moment the situation arises | Agent [x] |
| The whole-document case is named as the failing example | the paragraph quotes "never supplies X anywhere in the text" and says the rule applies it once the text exists | Agent [x] |
| The test can reject such a description | `**The test.**` asks "Is this description ever matched, would an agent doing the work see what the first words name, without reading the whole document or another file?" | Agent [x] |
| The field's own sheets agree | `principle-skills.md`'s `description` row and its exemplar sentence carry the same clause; `SKILL.md` step 4 carries it | Agent [x] |
| The tree still gates | `bash scripts/lint.sh` clean; `bash scripts/run_tests.sh` passed | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| D1. `situation` stays the object; the paragraph gains no second noun | The operator settled the term: a description lists situations, and the pointer section already says a branch triggers. Two nouns for one thing was the alternative | `signposting.md` |
| D2. The positive requirement leads, the failing form follows as an example | `writing-for-agents` holds that a prohibition drags the banned behaviour into context; the rule is what to name, and "never supplies X" is the evidence that the rule was missing | `signposting.md` |
| D3. "A description is a trigger" was cut before it landed | It restated the sentence above it, which already says the description's job is to be matched against the work in hand. Only the new requirement was added | this handover |
| D4. No gate, and no review-runbook question | The judgement is whether a described act is observable, which no script settles; the review brief already sends a reviewer to the `patterns/` files, so a second pointer would be a copy | `runbooks/review.md` unchanged |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| The rule admitted the very description this iteration rejected | record | a description could pass every stated requirement and never fire, and nothing reported it | closed by this change |
| `principle-skills.md` already distinguished a situation from a property, and the distinction did not catch it | record | a whole-document absence is a situation, so the two-term distinction was not the missing one | closed: the clause now names observability rather than the situation/property axis |

## Completed

| File | Change |
|---|---|
| [`patterns/signposting.md`](../../../.agents/skills/instruction-authoring/patterns/signposting.md) | `**The description.**` gains the observability paragraph; `**The test.**` gains the matching question |
| [`references/principle-skills.md`](../../../.agents/skills/instruction-authoring/references/principle-skills.md) | the `description` row reads "a situation the agent can observe while working"; the exemplar sentence gains the whole-document clause |
| [`SKILL.md`](../../../.agents/skills/instruction-authoring/SKILL.md) | step 4 names the same bar |
| [`devlog/roadmap.md`](../../../devlog/roadmap.md) | the row that holds this change, closed in the same commit |
