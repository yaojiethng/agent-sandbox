---
name: instruction-authoring
description: "Writing or reviewing a prompt or a skill: settle its purpose and who must read it, its type and frontmatter, write the body, then the title and description a reader routes on. Use when authoring, reviewing or placing one."
---

# instruction-authoring

What a prompt or a skill is belongs to [`agent_workflow.md`](../../../docs/reference/agent_workflow.md); this skill says how to write one. A prompt or a skill is written in one order, and this is it. Where a step needs more than a line, it names the file that holds the rest.

## Draft in this order

1. **Settle the purpose, the concern and the reach.** An artifact carrying two modes is two artifacts, and `principle-single-source-of-truth` with `communication-principle-keep-context-in-view` holds that judgement. When the artifact is a principle, its purpose is settled by [`runbooks/principle-change.md`](runbooks/principle-change.md) before the body is written. The purpose decides who must read it, and that decides the root: every session reads it, so it goes into the image, as the provider's config when it is the runtime's own or as a module's payload when a module's enablement should gate it; this project only, so `.agents/skills/`. Reach and delivery are two facts, per [`documentation_taxonomy.md`](../../../docs/reference/documentation_taxonomy.md#reach). Never `$AGENT_HOME/agent/skills/`, which the image reseeds at every start. A document that hands off to a sub-agent states the target's whole owned-file set, and that set is closed under its test surface: for each changed file, search the test tree for its basename, and the brief names what the search returns.

2. **Settle the type and the frontmatter.** A model must fire it without being named, or it must carry files beside its body: a skill, a directory. Neither, and it is a prompt, one file the operator starts by name, and the smaller format. A skill installed from upstream is not written here: `skill-fork` inherits its content and registers the source it came from. One that wraps a script or a command stops at the command line, per [`prose-entrypoint.md`](patterns/prose-entrypoint.md). A judgement that applies to any text makes it a principle skill, `principle-` in the name, whose fields and body are [`references/principle-skills.md`](references/principle-skills.md), written by the operator, so [`runbooks/principle-change.md`](runbooks/principle-change.md) carries a question sequence and this procedure's drafting steps do not apply; a judgement about the writing of an instruction is a pattern in this skill rather than a principle. The artifact is defined at [`docs/reference/terminology.md`](../../../docs/reference/terminology.md#principle-skill). A skill only the operator fires carries `disable-model-invocation: true`, and a principle skill never does, because a writer reaches for one mid-draft. A prompt taking an argument states its shape in `argument-hint` and forwards the text with `> $ARGUMENTS`. A leading word, when one earns it, is `metadata: leitwort:`, and `communication-principle-maximize-conceptual-leverage` chooses it.

3. **Write the body.** The shape a workflow document's body takes, and the forms it may take, are [`body.md`](references/body.md). A body carrying more than one mode, or a code-bearing form, splits into siblings per [`nested-patterns.md`](patterns/nested-patterns.md), with the parent `SKILL.md` as a router. A prompt's format rules are [`prompt-conventions.md`](references/prompt-conventions.md), a skill's are [`skill-conventions.md`](references/skill-conventions.md). Where the clauses come from the operator, the meaning is theirs and the arrangement is the drafter's, per `communication-principle-preserve-original-wording`, and a check goes where its input first exists, per `principle-check-placement`.

4. **Write the title and the description last, from the body.** The description is the only context a model holds when it routes to a skill, so [`signposting.md`](patterns/signposting.md) governs it: it names a situation the agent can observe while working. A skill only the operator fires is written from the operator's list. The title names the subject, not the mechanism.

5. **Review it.** [`review.md`](runbooks/review.md), on the operator's word, and fix what it names before the work is called done.

6. **Release it.** An artifact not yet released lives in `.agents/drafts/`, a root no gate scans and no dispatch reads. Landing there costs nothing: an unreleased artifact is parked, not reviewed, and its residence in that folder is the whole of its state, so the file itself carries no status line. Release is one commit that moves the file into its live root, confirms the frontmatter parses, runs the documentation pass and passes the gates. It takes the operator's word, and no agent releases its own draft. It also takes a review when the artifact was written by an agent - a worker, a dispatched seat, or the session's own new text - and is offered one, not required, when the operator wrote it; an author the session cannot attribute takes the review.

## What this skill carries

| File | Holds | Open when |
|---|---|---|
| [`references/prompt-conventions.md`](references/prompt-conventions.md) | the rules a prompt follows | the artifact is a prompt |
| [`references/skill-conventions.md`](references/skill-conventions.md) | the rules every skill follows | the artifact is a skill |
| [`references/principle-skills.md`](references/principle-skills.md) | what a principle skill carries: its six fields, its body, the five questions that file it | the artifact is a principle skill |
| [`references/body.md`](references/body.md) | the body shape a prompt and a skill share, and the three forms: runbook, advisor, reference | step 3 |
| [`patterns/handoff.md`](patterns/handoff.md) | the four moves an iteration's last step makes to the next | the body ends by handing on |
| [`patterns/signposting.md`](patterns/signposting.md) | how to choose a name, a title and a description | step 4 |
| [`patterns/nested-patterns.md`](patterns/nested-patterns.md) | what stays inline and what earns a file | the body outgrows one |
| [`patterns/prose-entrypoint.md`](patterns/prose-entrypoint.md) | a skill that wraps a script stops at the command line, and the script owns the call | the artifact wraps a mechanism |
| [`runbooks/principle-change.md`](runbooks/principle-change.md) | the whole change to the principle corpus: the five intents, the overlap case, the edges and the conflict docket | a principle is added, merged, split, renamed or removed |
| [`runbooks/review.md`](runbooks/review.md) | the rule-loss and length review | step 5 |

## What each modality owes the writer

The five modalities and the rule that nothing gates the choice are in [`agent_workflow.md`](../../../docs/reference/agent_workflow.md#instruction-modality); this table states what each owes the writer.

| Modality | What it means for the writer |
|---|---|
| `rule` | Clear, deterministic logic and a verifiable outcome. Where a machine can decide it, represent it as code or as a gate rather than as prose. |
| `fact` | Presented alongside its evidence. An assertion without evidence is a claim. |
| `judgement` | The instruction states the criteria and the handling method a gate would apply, and the agent is trusted to execute them. |
| `permission` | A suggestion - "usually we do this" - and whether to take it up is the agent's. Suggested practice and conventions read as permissions, not as rules. |
| `claim` | Verified before anything treats it as a fact. |

The modal strength is the scale, and `strength` is its short form. It is not the enforcement strength: a modality can carry necessity and still be caught only by a reader.

The definitions are [`terminology.md`](../../../docs/reference/terminology.md#modality), the scale is [`modal strength`](../../../docs/reference/terminology.md#modal-strength), and the derivation is [`instruction_modality.md`](../../../docs/adr/instruction_modality.md). A reviewer who disagrees says so in prose.
