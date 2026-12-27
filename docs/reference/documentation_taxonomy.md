---
reader: [agent]
---

# Documentation Taxonomy

This document is the index and view of the documentation ecosystem. It states no obligations and defines no rules; every rule it names links to the policy document that canonically owns it. Read it to learn what documents exist, what each is for, how a record changes over time, and which document governs a question.

## What documents exist

| Document | What it is | Durability | Identification | Governed by |
|---|---|---|---|---|
| Policy document (`docs/**/*_policy.md`) | retired 2026-10-22: a rule set for the whole workflow, which no document holds now. A rule is stated where its procedure enforces it, and a convention in `.agents/skills/` | -- | -- | `docs/adr/instruction_modality.md` states what counts as each modality |
| ADR (`docs/adr/`) | the rationale behind a standing principle: the chosen option, the rejected alternatives, the reasons | durable | sections numbered; decisions `D` | the `decision-records` convention, `.agents/skills/decision-records/SKILL.md` |
| Concept document (`docs/reference/`) | a conceptual model: abstract state transitions, cross-component interactions, principles no single component owns | durable | sections numbered where the document navigates by number | the `project-documentation` convention, `.agents/skills/project-documentation/SKILL.md` -- What each document type owes |
| Architecture document (`docs/reference/`) | implementation design and decisions | durable | sections numbered where the document navigates by number | the `project-documentation` convention, `.agents/skills/project-documentation/SKILL.md`; the freeze rule is in [`system_overview.md`](../reference/system_overview.md) |
| Model source (`tests/model/<subject>/`) | the rule itself, as data a runner executes: the records, the derivations and the laws, each bound to a check | durable | one directory per subject; laws as `L` ids, findings by id | the `testing` convention, `.agents/skills/testing/references/test-homes.md` -- `tests/model/` |
| `readme.md` | entry point for humans and agents: system invariants, architecture layer model, documentation guide path | durable | no item numbers | -- |
| `AGENTS.md` | provider notes, collaboration protocol, role, read discipline, output format rules | durable | no item numbers | -- |
| Roadmap (`devlog/roadmap.md`) | active planning; future and TODO items land here | durable | identity `M` and `T` codes; no renumbering | the project's `task-list` convention |
| Changelog (`devlog/changelog.md`) | the roadmap's archived half; a length boundary, not a correction | durable | append-only; no item numbers | the project's `task-list` convention |
| Handover (`devlog/handovers/<track>/`) | one session's record of the work done | transient | identity `YYYYMMDD-NN`; `F`, `Q`, `D` items | the project's `.agents/skills/work-log/SKILL.md` convention |
| Discussion record (`devlog/discussions/`) | one session's evidence for a decision, as one of four types: story (problem framing), study (feasibility), design (decision exploration), report (post-action record) | reference-durable: owned by an open roadmap row and deleted when that row closes, per the `work-log` convention | identity date, type, slug; `F`, `Q` items | the `work-log` convention, `.agents/skills/work-log/SKILL.md` |

The scheme each class uses belongs to the project's numbering convention, where the project states one; the column above names the scheme and states no rule. The judgement behind a numbered list is `communication-principle-one-addressing-axis` at `$AGENT_HOME/agent/skills/communication-principle-one-addressing-axis/SKILL.md`.

The policy set is every `docs/**/*_policy.md` file, in any folder. The other folders hold no rules.

## Folder taxonomy

A document lives in exactly one `docs/` folder or in `devlog/`. A model source is the one maintained record outside those two places: it lives at `tests/model/<subject>/`, beside the runner that checks it, because code and tests bind to it rather than read it. The folders, the mode each one serves and what each holds are the `project-documentation` convention's, at `.agents/skills/project-documentation/references/organization.md`; the placement rule (each document in exactly one category) is in the same convention, `.agents/skills/project-documentation/SKILL.md`.

`reference/` reaches every session because the image mounts it; `adr/`, `development/` and `devlog/` are this project's, so a session in a provisioned project reads that project's own. `## Reach` states the axis and `scripts/check_reach.sh` holds it to the manifest.

The `devlog/` records sit outside the four modes, and `.agents/skills/work-log/SKILL.md` states why.

## Durability

A document is durable when it is kept and maintained as a reference after the session that produced it. Maintained documents are durable. A discussion record is reference-durable: its life is the roadmap row that owns it, and `.agents/skills/work-log/SKILL.md` determines when that life begins and ends. This document classifies durability and states no rule about a record's life. A handover decays; a tmp file or chat record is never kept. The durable source of truth of a rule is its model source, where one exists, and the durable source of the approaches considered and the knowledge tests is the ADR. Rules that depend on the durable/transient line link here for the classification.

## Reach

Reach is who reads a document: every session, or the sessions that hold this repository's tree. Reach belongs to the root that carries the document, so every file under that root inherits one value and no document declares its own. What the axis protects is the reader's context: a text leaves no gap it could have filled, and adds no load it could have carried. `reachability` names one of the means the axis keeps: a reference is **reachable** when it resolves in every context its file is read in.

The axis carries one name, `reach`, and a section that holds the paths a reader may open is named by what it holds: the project `AGENTS.md`'s `## Working Directories`, the provider `AGENTS.md`'s `## Container Resources`, and the rule for where a surface ships at `## Delivery`. A heading that named the axis would state it a second time, which is what the retired `## Scope` headings did.

A root with several destinations gives the same file several **contexts**, and a reference from that file must resolve in every one. The records, the resolution and the laws are stated once in the model source `tests/model/reach/`, beside the repository's own gate rather than in a delivered document; `context_of_file` in `src/build/placements.mjs` is the one derivation of a file's contexts, and `scripts/check_reach.sh` decides the rule and holds the table below to that source.

How a document arrives in front of that reader is a second fact, delivery, and the two do not move together. An image-mounted root and a root the project's own setup fills reach the same reader by different routes.

| Delivered by | The roots it carries | Reach |
|---|---|---|
| the image, as a module payload | the roots the manifest mounts at `/opt/sandbox/`, `/opt/workflow/agent/skills/`, `/opt/workflow/agent/prompts/` and `/opt/workflow/agent/modules/` | every session |
| the image, as a provider's config | the roots the manifest mounts at `/opt/workflow/agent/config/` | every session |
| the project's own setup | `workflow/coding-agent/skills/initialize/assets/conventions/`, copied into `.agents/skills/<name>/` | every session, once the project has run `initialize` |
| nothing | the repository-only folders, `docs/adr/`, `docs/development/`, `devlog/`, and the tree itself | a session with the repository tree present |

Which root the manifest mounts where is the manifest's, in `src/build/container-interface.json`, and this document copies no list of roots. `scripts/check_reach.sh` holds the two together: every mount the manifest carries is one this table's routes cover, every mount point here carries something, a folder stated repository-only is reached by no manifest path, and a delivered folder exists in the tree.

Enablement is a property of a module and not a reach value.

A pointer states reach in two values, `every session` and `this project`, because the first three routes reach every session and every reading of them happens inside a provisioned project.

The findings the rule reports, rendered from `tests/model/reach/findings.md`:

<!-- BEGIN GENERATED: reach-findings -->
| Finding | Rule | Fixture | Mutation |
|---|---|---|---|
| `outside-context-root` | the target lies outside every root the context's reader holds | `tests/test_linking.sh`: a target outside the image root | `920` |
| `missing-target` | the target maps to no file in the tree | `tests/test_linking.sh`: a link to `nope.md` | `921` |
| `missing-fragment` | the target file carries no heading for the fragment | `tests/test_linking.sh`: a link to an absent heading | `922` |
| `unseeded-convention` | a shipped file names a convention the seeded corpus does not hold | `tests/test_linking.sh`: a shipped file naming an unseeded convention | `923` |
| `unreachable-span-path` | a path-shaped code-span word in a shipped instruction resolves in no base its reader holds | `tests/test_references.sh`: a planted repository path | `926` |
| `absent-skill` | a backticked token beside the word "skill" names a skill no `*/SKILL.md` provides | `tests/test_references.sh`: a planted absent skill | `250` |
| `undeclared-root` | an absolute mention inside a manifest zone sits under no root the manifest declares | `tests/test_references.sh`: a planted undeclared root | `251` |
| `route` | the taxonomy's delivery routes and the manifest's mounts disagree | `tests/test_check_reach.sh`: the route cases | `925` |
<!-- END GENERATED: reach-findings -->

## Record lifecycle view

A record moves through stages. Each stage is a readable summary; the rule that governs it lives in the policy it names.

- **Place.** Pick the folder category before drafting. Rule: the `project-documentation` convention, `.agents/skills/project-documentation/SKILL.md` -- Drafting.
- **Author.** A record document starts with a confirmed skeleton. Rule: the `project-documentation` convention, `.agents/skills/project-documentation/SKILL.md` -- Drafting.
- **Format.** Every `docs/` document opens with the same header block. Rule: the `project-documentation` convention, `.agents/skills/project-documentation/SKILL.md` -- How a document opens.
- **Maintain.** A durable record is written for its reader, not for the session that produced it. Judgement: `communication-principle-make-your-referents-reachable` at `$AGENT_HOME/agent/skills/communication-principle-make-your-referents-reachable/SKILL.md`. Procedure: the `project-documentation` convention, `.agents/skills/project-documentation/SKILL.md` -- Drafting.
- **Check.** A record must satisfy the document lint gate to close. Rule: the `doc-maintenance` procedure, `.agents/skills/project-documentation/runbooks/doc-maintenance/SKILL.md` -- The lint rule set.
- **Correct after close.** A claim record is rewritten in place; a state record gains its marker and successor. Rule: the `record-correction` procedure, `workflow/coding-agent/prompts/record-correction.md` -- Correcting a record.
- **Reference a missing document.** A missing document is an error unless its link carries `[REMOVED]`. Rule: the project `AGENTS.md` -- Missing Documents.

## Promotion topology

Documents promote along a path, and each step is an obligation whose source of truth is a policy or a convention-skill.

- **Discussion to ADR.** A discussion doc settles into an ADR when the change stabilizes a principle whose consequences reach beyond the change, and the record lives until its row closes. Rule: the `decision-records` convention, `.agents/skills/decision-records/SKILL.md` -- When one begins, and A discussion record lives until its task does.
- **Concept to ADR.** The concept document is the parent; the ADR is the explainer that records why the model was chosen. Rule: the `decision-records` convention, `.agents/skills/decision-records/SKILL.md` -- The record set.
- **Model to ADR.** The model source states the rule a runner executes; the ADR records why that rule beat its alternatives and what it replaced, never what the model says. Rule: the `decision-records` convention, `.agents/skills/decision-records/SKILL.md` -- The record set.
- **Concept to architecture.** The concept states the model; the architecture document carries the implementation design. What a concept document describes is in the `project-documentation` convention, `.agents/skills/project-documentation/SKILL.md` -- What each document type owes.

## Boundary

Skill files, prompt templates, tmp files, and chat records are not maintained documents. A handover is a transient session record, not a maintained document. The rule that governs what counts as authoritative is in [`agent_workflow.md`](agent_workflow.md#instruction-modality). The rules that govern a handover are in the project's `work-log` convention (`.agents/skills/work-log/SKILL.md`).

Everything under a project's `.agents/` is project-scoped: that project's sessions read it and no other project's session does. A document read more widely names a path there only where a mechanism that ships guarantees the path exists, so a shipped document names the convention a project may state rather than the one it has.

## Audience dispatch

| Reader question | Open |
|---|---|
| "I am new here -- what documents exist and which do I need?" | this document |
| "What is a concept document against an ADR or a discussion?" | Promotion topology |
| "Where does a model live, and what does it owe?" | the `testing` convention, `.agents/skills/testing/references/test-homes.md` -- `tests/model/`; the model source's row in The record table names its durability |
| "Where does this file go?" | Folder taxonomy (this document); the placement rule is in the `project-documentation` convention, `.agents/skills/project-documentation/SKILL.md` -- Folder tree |
| "What modality is this sentence, and where is its source of truth?" | [`agent_workflow.md`](agent_workflow.md#instruction-modality) |
| "How do I write the prose?" | the `communication-principle-*` corpus, indexed in the provider `AGENTS.md` |
| "What content is forbidden in an architecture document?" | `communication-principle-dont-forecast-undone-work`; the `doc-maintenance` register names the symptom |
| "What does the lint check? What must a record satisfy?" | `.agents/skills/project-documentation/runbooks/doc-maintenance/SKILL.md` -- The lint rule set |
| "How do I correct a closed record?" | `workflow/coding-agent/prompts/record-correction.md` -- Correcting a record |
