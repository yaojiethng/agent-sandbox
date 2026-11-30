---
date: 2026-11-28
milestone: M3.3.8 - The reference and reach layer
type: Implementation
status: Closed
---

# Handover - The editing principle argues from alignment, and every link states its purpose

## Objective

Close the audit of `preserve-original-wording` against the two procedures amended this session, in the runbook's order, and record the general link rule the audit produced.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The judgement carries its argument | the body holds `**Why.**` for the first time; 26 of 26 principles now carry one | Agent [x] |
| The intent states the claim | "Alignment holds only while the wording both parties settled on stands..." | Agent [x] |
| The description names the situation, not the rule | it opens "Apply when you are about to edit a word in text the author wrote or approved" and states no mistake classes | Agent [x] |
| The leitwort names the lever | `fidelity`, defined in the opening claim and used in the test's first line | Agent [x] |
| The index row states the obligation | both `AGENTS.md` files carry the same row | Agent [x] |
| Every link states its purpose | `linking` `## The purpose it serves`, with the per-collection form and story S5 | Agent [x] |
| The tree still gates | `bash scripts/lint.sh` clean; `bash scripts/run_tests.sh` passed | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| D1. The Why argues alignment, not custody | The operator's argument: two parties align on a description, the description carries their assumptions, and a reword drifts it silently until it compounds | the skill's `**Why.**` |
| D2. The description states no mistake classes | They are a closed list only the body can carry; naming a few in the description implies the rest do not exist | the skill's `description` |
| D3. `alignment` was refused as the leitwort | It is the property every principle under the umbrella aims at, so as one skill's word it targets nothing. The test: a leitwort names the skill's lever, not the umbrella's goal | this handover |
| D4. `fidelity` replaces `authorship` | It names the property this skill holds and no other does, and the rule rests on whose words these are | the skill's `metadata.leitwort` |
| D5. The word reaches the claim and the measure only | The opening states it and the test names what it measures; a named part would restate the opening and force a cross-reference to learn what the test asks | the skill's opening and `**The test.**` |
| D6. Boundary parts are links, and navigation is their purpose | They are links, so the purpose rule applies; they do not send control, so `**The link.**`'s three parts do not, and no exemption clause is needed | `principle-skills.md` |
| D7. The rule is per link, or once per enumerated collection | Forty paths under a heading are an inventory whose reason is the heading; one link in prose is an argument that must give its reason | `linking` `## The purpose it serves` |
| D8. "read the edit aloud" became "word by word" | The word is the smallest unit that must not move, and a granularity both an agent and an operator can execute beats an idiom only one of them can | the skill's `**The test.**` |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| The description restated the body's mistake list and its disagreement rule | record | a selector learned the rule and still had nothing to match against | closed: the description now names the situation and the acts |
| The row and the description restated each other | record | one meaning, two carriers | closed, with the operator's tradeoff recorded: the pair now differ in lead, obligation against situation |
| The index row was the only carrier that omitted *spelling* | record | three carriers, two memberships | dissolved: the row stopped carrying the list |
| The missing `**Why.**` was the reason the intent had nothing to derive from | record | the chain is Why, then intent, then description, and the audit started at the wrong end | closed by reordering the interview, which found the causal order |

## Completed

| File | Change |
|---|---|
| [`preserve-original-wording/SKILL.md`](../../../src/reasoning/agent-runtime/pi/config/agent/skills/communication-principle-preserve-original-wording/SKILL.md) | new intent, description and leitwort; the opening claim; `**Why.**` added; the test's first line |
| [`AGENTS.md`](../../../src/reasoning/agent-runtime/pi/config/agent/AGENTS.md) | the row states the obligation the skill provides |
| [`linking/SKILL.md`](../../../.agents/skills/linking/SKILL.md) | `## The purpose it serves`, and story S5 |
| [`patterns/signposting.md`](../../../.agents/skills/instruction-authoring/patterns/signposting.md) | the boundary sentence names the purpose rule as `linking`'s |
| [`references/principle-skills.md`](../../../.agents/skills/instruction-authoring/references/principle-skills.md) | the boundary part's definition: it links the owner and names what is excluded |
| [`devlog/roadmap.md`](../../../devlog/roadmap.md) | the row that holds this change, closed in the same commit |
