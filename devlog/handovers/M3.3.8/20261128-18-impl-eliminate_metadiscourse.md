---
date: 2026-11-28
milestone: M3.3.8 - The reference and reach layer
type: Implementation
status: Closed
---

# Handover - The metadiscourse principle is named for the duty and triggers on the token

## Objective

Close the audit of `cut-metadiscourse` against the rules amended this session: its description trigger was a category, and its index row restated the mechanism instead of stating the obligation.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The name states the duty | `communication-principle-eliminate-metadiscourse`; the body's verb is `eliminate` throughout | Agent [x] |
| The trigger is observable | "Apply when you write a sentence that names the document, the section or the reader's place in it instead of its topic" | Agent [x] |
| The leading word closes the loop | "That is metadiscourse. Eliminate it." | Agent [x] |
| The row states the obligation | the reader's attention belongs to what the text says, the handoff, and the deletion test's division | Agent [x] |
| The boundary names the seam | the author's metadiscourse is a disagreement, not a deletion, per `preserve-original-wording` | Agent [x] |
| Every carrier renamed | 16 files, and no residual reference outside the handovers | Agent [x] |
| The tree still gates | `bash scripts/lint.sh` clean; `bash scripts/run_tests.sh` passed | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| D1. Rename `cut` to `eliminate` | The operator's reason: it is a duty that runs whenever the fault is seen, not a single act. `remove-the-passthrough` sets the precedent of an imperative duty whose body carries an exception | the skill's name, title and five body sites |
| D2. The body's verb moves with the name | Two verbs for one operation is the friction `define-terminology-before-use` exists to prevent | the five body sites |
| D3. The trigger is the token, not the category | "Metadiscourse" is a category, so deciding whether a sentence is one is not something a writer sees while writing; the same fault that the merged reference skill's description had | the description |
| D4. `topic` rather than `subject` | "The subject" carries two senses in a sentence about a sentence's subject; `topic` frees it, and it is the term a writer already holds | the description |
| D5. The description gives the cue, the row the obligation | A description does not repeat the body, so the deletion test left the description and is stated on the row, where the division belongs | description and row |
| D6. No "rewrite" in the description | A licence to reword would override `preserve-original-wording`; the operation is deletion, and post-trim content is already organised into sentences | the description, and the boundary item |
| D7. The boundary runs to disagreement, not to prevention | The operator's reading: metadiscourse in the author's text cannot be deleted, so `preserve-original-wording` turns it into a disagreement | the boundary part |
| D8. "Metadiscourse arrives by rewording" was not written down | The observation is anecdotal, and an operator may introduce metadiscourse too; a fact that holds in some cases and not others is what `principle-vacuous` catches | this handover |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| The description's trigger was a category, so it could not fire | record | an agent holding it would have to classify the sentence against a taxonomy first | closed by the token trigger |
| The index row restated `metadata.mechanism` and stated no obligation | record | the row was a definition, and the only one on the shelf that gave a reader no reason | closed by the reframed row |
| The boundary with `preserve-original-wording` was unstated in both directions | record | a writer could reword the author's prose to remove metadiscourse and believe both principles endorsed it | closed on this side; the other side is not changed |

## Completed

| File | Change |
|---|---|
| [`eliminate-metadiscourse/SKILL.md`](../../../src/reasoning/agent-runtime/pi/config/agent/skills/communication-principle-eliminate-metadiscourse/SKILL.md) | renamed; the description, the title, five body sites and one boundary item |
| [`AGENTS.md`](../../../src/reasoning/agent-runtime/pi/config/agent/AGENTS.md) | the row leads from the obligation and names the division |
| 14 further carriers | `project-documentation`, `task-list`, `signposting`, `scope.md`, `writing-for-agents`, the eight neighbour principles, and the roadmap |
| [`devlog/roadmap.md`](../../../devlog/roadmap.md) | the row that holds this change, closed in the same commit |
