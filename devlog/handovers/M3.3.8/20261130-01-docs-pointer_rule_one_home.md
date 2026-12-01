---
date: 2026-11-30
milestone: M3.3.8 - The reference and reach layer
type: Documentation
status: Closed
---

# Handover - The pointer rule has one home, and the convention that borrowed it dies

## Objective

State the pointer rule once, in the principle that already owns a pointer's wording, and delete the convention that borrowed it: the pattern loses the section that restated it, the gate keeps enforcing it, and every carrier names the new home.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The principle states the four validity points and no rule for choosing to link | four bullet leads present; `grep -c "link when the sentence"` -> 0 | Agent [x] |
| The principle stops delegating the mapping | `grep -c "reference convention"` in the principle -> 0 | Agent [x] |
| The principle states the durability judgement and names no path its reader cannot open | `grep -c "`docs/"` in the principle -> 0; the bullet states the chain | Agent [x] |
| The pattern states the routing points and dispatches for the words | `**The link.**` names the principle; `grep -c "Name the material and the condition"` in the pattern -> 0 | Agent [x] |
| The convention is gone, and nothing names it | `test -d .agents/skills/linking` false; `grep -rln` over `.agents docs src workflow` -> 0 | Agent [x] |
| Each carrier names the owner of the judgement it states | the pointer's wording names the principle (1 file); link resolution names the taxonomy `## Reach` (2 files) | Agent [x] |
| The roadmap carries both closes, the rewritten criteria and the two new rows | `git diff -- devlog/roadmap.md` | Agent [x] |
| The audit of shipped instruction surfaces is recorded | the table below | Agent [x] |
| Every decision this iteration recorded is realized in the files | D1-D14 read against the diff | Agent [x] |

## The audit

The rule reaches every pointer in an instruction surface, so the audit covers the three classes that route a reader to another artifact. A link inside a body is the gate's subject, and a boundary entry is the boundary list's.

| Surface class | Sites | Complaint | Result |
|---|---|---|---|
| Skill descriptions, three shipped roots | 45 | 43 name the situation their first words match | 5 carry no condition clause: `provide-evidence`, `handoff` and `recovery` name the act being performed, so a pointer to them can still fire, and `git-discipline` and `retro` are reached by name |
| A prompt's pointer to another prompt | 37 sites in 16 prompts | 34 handoff pointers name the case, one per case | 3 are not handoffs: a precondition statement in `commit.md`, a path note in `bootstrap.md`, a scope boundary in `gm.md` |
| An `AGENTS.md` row naming a skill | 12 rows, 23 obligation clauses | the row states the obligation and the description routes, so a row carries no routing condition by design | compliant |

**One criterion changed during verification.** It read "each carrier states the principle instead", and two of the three carriers state where a link resolves, which is the taxonomy `## Reach`'s subject. Naming the principle there would have moved a rule onto the wrong owner, so the criterion now reads as the table shows and the two files cite the taxonomy.

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| D1. The shape stays owned by `signposting.md` `**The link.**` | `**The link.**` binds any link to an instruction whose purpose is recommending an invocation, so a prompt's pointer was inside its subject already; a second copy in `linking` would collide with it | this handover |
| D2. The prompt case changes two of the four elements and none of the judgements | A prompt's handoff condition is the step that ends, and its division is which prompt runs which part; the observable condition and the check are the same | this handover |
| D3. "One per case" is stated for a pointer that serves several situations | A pointer can fire in more than one, and `/iter` names `/wrapup` and `/commit` with a case each, so the rule that a pointer names each one has no owner | this handover |
| D4. No gate joins the iteration | "Names the situation" is a judgement no gate reads, so the evidence is the audit table over the sixteen prompts; the reach gate keeps its structural checks | this handover |
| D5. `linking` `## The check` names the rule's home as well as the adapter | It names `scripts/lint/linking.mjs` as the rule and the rule has lived in `scripts/lint/reach_gate.mjs` since handover 20261128-08 | this handover |
| D6. The link half gains the three properties the description half already holds | The description names the situations one per case and in its first words, and states that a whole-document condition never fires; the link half states the observable condition alone, so the two halves of one pattern disagree about the same surface | this handover |
| D7. The rule covers three surfaces: a skill's description, a prompt's pointer and an `AGENTS.md` line | `instruction-authoring` covers any instruction surface, which is anything that ends up in agent context, so the always-loaded line is inside its scope and only the description's wording falls short of it | this handover |
| D8. The rule's home is `**The pointer's text.**` in `make-your-referents-reachable` | the part already owns a pointer's wording, the principle ships and has an `AGENTS.md` row, and the principle's next sentence already delegates the rest to a project convention, which is `linking` | this handover |
| D9. The three-anchor treatment table dissolves | the unreachable-target case is a gate finding, the openable case is a gate finding in its negative form, and inlining is not a link; the gate holds the membership data in the manifest, the record layout and the seed corpus | this handover |
| D10. One iteration, not two | the operator's ruling: the rule lands and `linking` dies in the same commit, so the tree never states a pointer twice | this handover |
| D11. The audit covers the shipped instruction surfaces | a skills' descriptions and link sentences, the prompts' pointers, and the `AGENTS.md` rows; a link inside a body is the gate's subject, not the audit's | this handover |
| D12. The durability classification stays with `documentation_taxonomy.md` `## Durability` | it states the durable/transient line once and asks rules that depend on it to link there; a copy in the project `AGENTS.md` would state it twice | this handover |
| D13. The ADR-chain row merges into this one | its only statement is in `linking` `## What to link`, which this iteration deletes, and its residual is one line plus the citation the taxonomy asks for | this handover |
| D14. No gate is added or removed | the adapter's header already states the record trees, the Active-record rule and the path; a gate that judges whether a link states its purpose cannot read a purpose, so it is written back as a row marked not yet implemented | this handover |
| D15. The pattern keeps one dispatch sentence and no copy | the operator's read of the delete: `**The link.**` was a clear dispatch from `instruction-authoring` to the rule, and the weak/strong pair is evidence the bullets cannot carry; the dispatch stays and the example moves to the principle | this handover |
| D17. The principle governs a reference already chosen, not the choice to make one | its intent is that no prerequisite is left unreachable, so a disclosure decision is a second claim: four rewrites failed because they answered a question the principle does not own | this handover |
| D18. The split is by question, not by surface | `signposting` states when an instruction needs another, what the target adds, one route per judgement and where a handoff sits, because those are routing; the principle states the four validity points of a pointer's sentence, because those are reachability | this handover |
| D16. A carrier's dead reference is removed, not repointed by me | both files state where a link resolves, whose owner is the gate and the taxonomy, not the pointer's wording; a link to this repository's taxonomy from a convention file is reachable only because this project dogfoods the harness, and substituting one owner for another was my inference, not the row's | this handover |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| F1. `linking` `## The check` names the rule's home as the Markdown adapter | record | a reader follows the section to a file that imports the rule and owns three exemptions, so the gate's behaviour and its stated behaviour differ | this iteration, D5 |
| F2. The sixteen shipped prompts already name the situation their pointers fire in | record | the delta is the missing statement, not a set of broken carriers, so the iteration edits two documents and no prompt | this iteration, as the audit's result |
| F3. M3.3.8's pointer criterion is the one this row closes, and the ADR chain is the other open criterion-bearing row | record | the milestone's remaining AC-bearing rows are now one | next iteration |
| F4. No shipped skill links an ADR | record | the ADR chain's instruction case has no carrier to copy, so that row states the chain and creates the first instance rather than correcting one | the ADR-chain row |
| F5. The row was sliced from a draft skill, and its rationale is variance rather than style | record | A must-have target behind a weakly worded pointer fires in one run and not the next, and nothing reports it, so the pointer cannot be judged by reading it once; the operator set the general rule and the skill-description half by hand on 2026-11-21, handover 20261122-12. | this iteration, as the statement the pattern gains |
| F6. The corpus states no progressive disclosure of its own | record | the link-or-inline judgement lives in the vendored `writing-for-agents` and yields at the sync; the principle keeps its one-line preference meanwhile | a new roadmap row |
| F7. The Markdown rule's name is `linking`, and its file is `scripts/lint/linking.mjs` | record | deleting the convention leaves a rule of the same name, so a reader searching for `linking` finds the gate rather than a convention; the rule's header states what it enforces | kept as is, stated in the gate's header |
| F8. The taxonomy asks each rule on the durable/transient line to link `## Durability`, and no rule does | record | the citation the classification requests is unpaid, so a reader meets the line in one document and the rules that depend on it elsewhere | this iteration, in the principle's pointer part |
| F9. The whitelist-based reachability gate was refused, not pending | record | the ADR rejects a per-file allow-list because it duplicates the manifest; the landed rule is the union of destinations in `reach_gate.mjs`, so no workshoped gate is outstanding | no row; recorded so the question need not be reopened |
| F10. The story-per-rule check retires with its only carrier | record | `tests/test_linking.sh` asserted that every rule section cited a user story, and `linking` was the corpus's only carrier of the practice; the two cases are removed with the subject | no row: no other convention states the practice |
| F11. Two carriers state link resolution, whose owner is the taxonomy | record | the acceptance criterion as written asked both to name the principle, which would have moved a rule to the wrong owner; it was corrected at verification rather than followed | closed in this iteration |
| F12. The first cut deleted the dispatch and the evidence with the copy | record | a pattern that stops mentioning the link leaves an author of a skill unaware that the rule exists, and the example carried the rule's only demonstration; both are restored, the copy kept deleted | closed in this iteration, D15 |
| F13. A shipped prompt names a project convention the seed corpus lacks, and the gate cannot see it | record | `scope.md` and `iter.md` name `.agents/skills/instruction-authoring/runbooks/principle-change.md`; the gate's rule matches only `.agents/skills/<name>/SKILL.md`, so a path into a convention's subfolder escapes the unseeded-convention check, and `instruction-authoring` is not seeded | a new roadmap row, not yet implemented |
| F14. The two sections stay, though the reach rule is the gate's | record | a gate fires after the link is written, so a skill author still needs the rule while writing one; the pointer's wording has no gate at all, which is why it moved to the principle and this did not | no row, stated here |
| F15. The rule took three cuts to reach plain language | record | 2713 characters and eight bullets; then three questions at 1669; then the operator read it cold and the terms were undefined, so what held the choice to link and how held the wording, and each term is now stated where it is used. The part is 1725 characters on the measure that counts the whole block, 3 bullets, and every term defined in place | closed in this iteration |
| F16. The durable-carrier bullet named a path a shipped reader cannot open | record | the principle ships and `docs/reference/documentation_taxonomy.md` does not, so the name was a target no reader of that skill could reach, and the bullet supplied no alternative; it now states the judgement and names no path | closed in this iteration |
| F17. Three shipped skills already name a repository path in a code span | record | `define-terminology-before-use` names `docs/reference/terminology.md`, `principle-check-placement` names `/opt/sandbox/docs/reference/agent_workflow.md` and the same terminology file, and `retro` names `docs/`; a code span passes the reach gate, so the class has no gate | a new roadmap row |
| F18. Four attempts at the pointer part failed for one reason | record | each answered "when to link", which is progressive disclosure, inside a principle whose claim is validity; the diagnosis came from the operator and the fifth attempt splits by question | closed in this iteration, D17 and D18 |
| F19. The disclosure judgement has no corpus owner | record | the vendored `writing-for-agents` states it as the information hierarchy and the branching test, and `signposting` `**The link.**` holds one instance; the row names the gap | the new roadmap row |
