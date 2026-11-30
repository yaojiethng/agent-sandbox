---
date: 2026-11-28
milestone: M3.3.8 - The reference and reach layer
type: Documentation
status: Closed
---

# Handover - The boundary list holds ambiguous cases, and each entry names the owner

## Objective

Settle what a boundary is, after the audit of `eliminate-metadiscourse` found one of its four entries pointing at the wrong skill and a fifth that had no boundary at all.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The concept is defined once | `principle-skills.md` states the boundary list and its entries | Agent [x] |
| The definition is not mechanism-specific | it names applicability, not an action, so a principle that is not a deletion test uses the same sentence | Agent [x] |
| The term is consistent | `boundary list` and `entry`; the ADR's decision sentence no longer says `boundary part` | Agent [x] |
| The entries name the case, the ambiguity and the owner's action | four entries in the skill | Agent [x] |
| The wrong-side entry is corrected | "sits where the reader cannot use it" now points at `keep-context-in-view`, which owns placement | Agent [x] |
| The tree still gates | `bash scripts/lint.sh` clean; `bash scripts/run_tests.sh` passed | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| D1. The boundary is where applicability is ambiguous | A curated principle is right whenever it applies, so a boundary cannot be about the rule being wrong; it is about which judgement owns the case | `principle-skills.md` |
| D2. The general sentence names no action | "The cases this rule would delete" is one mechanism written into the shape all 26 principles follow | `principle-skills.md` |
| D3. The entries are a list, and the section has no preamble | "Each case below is ambiguous" names the section's own layout, which is metadiscourse by the skill's own description; the heading introduces the list | the skill |
| D4. `boundary list` and `entry` replace `boundary part` | "Part" is the corpus's word for a component of the body, which made "part of a boundary" read as a piece of a relation | `principle-skills.md`, the ADR |
| D5. Two entries merged into one | Both described placement: a point placed away from the reader, and a sentence that sits where it cannot be used | the skill |
| D6. The four historical entries stay | The check showed three still name a confusion a reader can hold, so the ledger is live rather than historical; only the owner of one was wrong | this handover |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| One entry pointed at `single-train-of-thought` for a placement case | record | the assignment was made on 2026-11-16, and `keep-context-in-view` took the placement axis by rename on 2026-11-22 without the ledger being revisited | closed on this skill; the other twelve lists are unaudited |
| The corpus defined a boundary nowhere | record | "a boundary part may follow the test" is a location and no definition, which is how the entries drifted | closed: one sentence in the shape document |
| A preamble restating the section's layout is metadiscourse | record | the skill that removes metadiscourse would have carried one | closed: no preamble |

## Completed

| File | Change |
|---|---|
| [`references/principle-skills.md`](../../../.agents/skills/instruction-authoring/references/principle-skills.md) | the boundary list's definition: ambiguous applicability, one entry per case, the owner and what it does |
| [`docs/adr/principle_skill_shape.md`](../../../docs/adr/principle_skill_shape.md) | the decision sentence reads `boundary list` |
| [`eliminate-metadiscourse/SKILL.md`](../../../src/reasoning/agent-runtime/pi/config/agent/skills/communication-principle-eliminate-metadiscourse/SKILL.md) | the boundary list: four entries, two merged, one owner corrected, no preamble |
| [`devlog/roadmap.md`](../../../devlog/roadmap.md) | this row closed, and the sweep of the other twelve lists opened |
