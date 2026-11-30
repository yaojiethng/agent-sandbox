---
date: 2026-11-28
milestone: M3.3.8 - The reference and reach layer
type: Documentation
status: Closed
---

# Handover - A link to a skill states the handoff, not the destination

## Objective

Close part 2 of the signposting gap: the pattern governed a skill's name and description and left the line that sends an agent to a skill ungoverned, so a link could name a destination and nothing else.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The pattern opens on what each surface decides | three sentences: the name and description decide invocation, a link decides whether the agent follows, and the skill should be used | Agent [x] |
| The link's wording is stated | `**The link.**` carries the four criteria as bullets, in the operator's words | Agent [x] |
| A principle leads from its obligation | one sentence in the section | Agent [x] |
| The worked pair is in the file | the `anchor-what-you-reach-for` weak and strong forms | Agent [x] |
| The structure owner points at the wording owner | `linking` `## Where the handoff is` names `signposting.md` `**The link.**` | Agent [x] |
| The tree still gates | `bash scripts/lint.sh` clean; `bash scripts/run_tests.sh` passed | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| D1. The body sits in `signposting`, not `linking` | `linking` owns whether a target is linked and where the handoff sits; the sentence that accompanies the link is the same object as the name and the description, which this pattern already owns | `signposting.md` |
| D2. The opening states the purpose, not the silence | the reason the wording matters is that the skill should be used; a silent-failure argument explained the absence of a gate, not the work | this handover |
| D3. Two metadiscourse cuts before it landed | "decides something else" announced a contrast, and "That is the whole reason the wording matters" pointed at the paragraph; both were cut whole | this handover |
| D4. The link is a description at a second moment | the reader already holds the name, so the sentence answers whether control passes now rather than whether to invoke | `signposting.md` |
| D5. The operator's wording is kept, including its hedge | "We are presumably dispatching to the skill for something" stands as written; a first-person hedge is the operator's voice, and rewriting it changes what was said | this handover |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| The pattern's own opening listed three surfaces and asserted nothing about any of them | record | a reader could not tell what the pattern buys, which `principle-vacuous` catches | closed: the opening now makes three claims |
| `linking` `## Where the handoff is` stated placement and left wording to drift | record | two conventions appeared to own the handoff and neither did | closed: one sentence points at the owner |
| The file's title still says "name and the description" | record | it holds, because the link carries a description; no second title was needed | none |

## Completed

| File | Change |
|---|---|
| [`patterns/signposting.md`](../../../.agents/skills/instruction-authoring/patterns/signposting.md) | the opening replaced by the three released sentences; `**The link.**` added before `**The signpost.**` |
| [`linking/SKILL.md`](../../../.agents/skills/linking/SKILL.md) | `## Where the handoff is` names the wording owner |
| [`devlog/roadmap.md`](../../../devlog/roadmap.md) | the row that holds this change, closed in the same commit |
