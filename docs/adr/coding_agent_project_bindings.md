# Coding-Agent Project Bindings

**Current:** 2026-12-29

## Requirements

| # | Requirement | Meaning |
|---|---|---|
| R1 | The procedure is fixed; only the values vary | a project cannot change what the loop does, only the values it reads |
| R2 | Every binding point is a declared value, never a procedure | the agent must not improvise a method (amended 2026-10-14: no `default` resolution; see the second decision) |
| R3 | A project must bind its mechanics; a required binding that is absent fails fast | superseded 2026-10-14: a project does not run on silent defaults |
| R4 | A mechanism and a convention do not share a form | a rule that says how and a rule that says what are separate |
| R5 | Project knowledge survives the work ledger | pruning the ledger must not lose project context |

## 2026-12-29 -- The work-log convention is retired

**Decision:** the exploration record rules move to `task-list`, and the `work-log` convention leaves the convention corpus.

**Correction 2026-12-29:** the entries below that name `work-log` as a convention, a record arm or a handover owner describe the retired convention.

## 2026-11-16 -- The change pipeline's record arms are optional

**Decision:** The change-pipeline bundle runs when a project provides no `work-log` or `task-list`. The content path is fixed; the record arms are optional, and a skipped arm is named in the report. `work-log` owns `history-cleanup` property 5, the record rewrite, audit check 1, the handover record root, `devlog/AGENT_FEEDBACK.md` and `devlog/discussions`; `task-list` owns the roadmap and changelog record paths in audit check 4. `recovery`'s claim falls back to the operator's description and the repository, and its record step reports instead of writing a handover. `record-correction` keeps the commit fold and skips the record form it cannot serve. The main loop (`iter`, `commit`, `wrapup`) still requires both conventions, and the commit fold is not a record arm.

**Rationale:** The workflow imposes nothing. A project may run the change pipeline without a work log or a task list; the repository still holds the evidence for the content properties, the commit and the recovery. A missing optional convention should not turn into a stop, and a silent content-only pass would let the operator mistake a partial pass for a complete one, so the report names it.

**Rejected alternatives:** require both conventions -- intent failure, it makes the bundle unportable to a project that keeps no ledger; one `--no-records` switch -- execution failure, `work-log` and `task-list` own different paths and one switch cannot name which arm was skipped; skip the whole bundle -- intent failure, the content properties do not depend on the records.

**Evidence:** `audit.sh` hardcoded the record paths in `record_paths_regex`; `recovery` read the handover and roadmap in step 1 and wrote the handover in step 6; `record-correction` assumed all three record conventions. Each is a record arm beside a content path that already ran.

**Edge cases / drivers:** the audit defaults are unchanged; the runbook passes `--records=` and `--record-paths=` when the conventions are absent. A project with `task-list` but no `work-log` keeps the roadmap and changelog exclusions and skips check 1. A project with `work-log` but no `task-list` keeps the feedback and discussion exclusions and drops the roadmap and changelog paths. A project with neither passes `--records=` and `--record-paths=`.

**Correction 2026-12-29:** the handover record is retired; no record arm covers a handover.

## 2026-11-16 -- Git discipline is workflow mechanism

**Decision:** `git-discipline` ships in the `coding-agent` module at `workflow/coding-agent/skills/git-discipline/`, not in the default convention-skill corpus. It is a workflow mechanism: the commit vocabulary, the branch scheme and the fold rules are fixed by the procedure, and a project does not bind them. `history-cleanup` moves under it as `runbooks/history-cleanup/`, behind the thin `/history-cleanup` prompt; `record-correction` stays a prompt. The convention corpus loses `git-discipline`; it keeps `task-list`, `work-log`, `decision-records`, `project-documentation`, `testing` and the optional `evals`. `git` remains an available tool, and the module is the coding-agent workflow rather than a git module.

This supersedes the `git-discipline` row of the convention list in the 2026-10-14 "workflow ships convention-skills" entry. The 2026-10-14 statement that `git` is an available tool rather than a module stands: the coding-agent module is the workflow, not a git module.

**Rationale:** The commit types, the branch names and the fold rules are the same in every project the workflow runs, because the workflow's prompts read them to land a commit and prepare a branch. Treating them as a project binding duplicated a fixed procedure as project policy, and it made a provisioned project seed a git-discipline stub the workflow then had to reason over. The history-cleanup pass is the series arm of the same subject, so it belongs inside the skill rather than beside it. The bundle is the existing coding-agent module, which already carries the prompt set and the mounts.

**Evidence:** the live references to `git-discipline` are procedure, not project choice: the prompts, the commit-message gate, the branch runbooks and the tests. The only project value a convention would add is a different vocabulary, and no prompt is written to read one.

**Rejected alternatives:** keep `git-discipline` as a project convention -- execution failure, the prompts and the gates read the workflow's vocabulary and a project stub leaves them without one; put it in a new module -- intent failure, the coding-agent module already carries the change pipeline and a second module adds a mount and a settings entry for no separation; merge the skills into one file -- intent failure, the commit rules and the series pass have different consumers and different runtimes; leave `history-cleanup` as a sibling skill -- intent failure, the series properties cite the per-commit properties and the two share one subject.

**Edge cases / drivers:** `recovery` stays a sibling skill and reads git-discipline from the module; its move is a later row. A project that wants a different commit vocabulary cannot bind it, and the workflow's vocabulary stands. The default corpus no longer seeds git-discipline, so `initialize` reports one fewer convention. The `history-cleanup` runbook now declares `task-list` because its audit reads the roadmap and changelog.

## 2026-10-14 -- The workflow declares a project binding surface

**Decision:** The coding-agent workflow defines a binding surface: a set of named project inputs. The procedure stays fixed and a project supplies values. Every policy splits into a mechanism, which becomes a core procedure, and a convention, which becomes a project binding; the policy document as a form is retired. Records fall into three persistence classes - work ledger (operational, prunable), project knowledge (durable, bundled), and rules. `git` is an available tool rather than a module or a binding, and the workflow is git-native. The work ledger is a mandatory capability with a modular form, because the core loop's unit boundary is the ledger's record boundary.

**Rationale:** The policy corpus mixed a mechanism, which already existed as a skill or a prompt, with a convention, which a project legitimately chooses. Duplicating the mechanism as policy prose was the weight the structure carried. Splitting the two lets the procedure stay fixed, keeps the run deterministic, and lets a host project keep its own record layout and formats. A live host project demonstrates the need: it derived its own policies from the shipped procedures and runs a sparser handover format and a single roadmap.

**Rejected alternatives:**

- **A fixed workflow with a host fork.** Rejected on execution: each host forks the workflow, so the workflow has no single maintained form and an upstream fix reaches no host.
- **A delivery-swap abstraction.** Rejected on intent: the core loop's operations - land a commit, read branch and status, create or switch a branch - are git-shaped, so the interface would be git's interface under another name. A non-git delivery is a re-architecture, not a variation, and designing for it now buys nothing.
- **A unified layer scheme across the system's subdomains.** Rejected on intent: the container architecture, the document dependency order, the instruction roots and the image build are on different axes. A unified numbering would have to invent the ordering relationship between them, would displace the load-bearing container meaning of "layer", and would couple four independent designs to a naming problem.

**Edge cases / drivers:** The binding mechanism and its completeness gate are deferred; the default form stands until they land, and a host project's own form stands unchanged. The workflow must not assume the full ledger is present, so distillation precedes pruning and an ADR cites its own reasoning rather than a record that may be gone. The protocol document names the ledger and its paths, so those references resolve through the binding mechanism rather than hardcoding `devlog/`.

### Reserved terminology

This ADR reserves the terms this principle introduces, and the senses of **layer** it replaces. The reservation is to be carried into [`docs/reference/terminology.md`](../../docs/reference/terminology.md).

| Term | Reserved meaning |
|---|---|
| protocol | the fixed loop sequence, gates, mandatory writes and record kinds |
| convention | a project binding value |
| convention | a structure over a subset of content; a skill is provisioned for each |
| convention-skill | the project-owned skill that serves a convention |
| provision | a skill supplied for a convention; a missing provision degrades only its dependents |
| default convention-skill corpus | the workflow's shipped stubs, installed by the initializer; not a run-time default |
| maintenance surface | the fixed set of maintenance skills the prompts invoke, each stating an operation without naming a file |
| mechanics | the storage and format behind a maintenance surface; the bindable unit |
| maturity chain | rule -> skill -> gate -> binding; the direction a convention travels as it is made checkable |
| ownership split | the protocol / convention / default-corpus division |
| binding point, binding set, binding value | the declared input, a unit's set, and the supplied value |
| module | a coherent unit with its own binding set; the form, not the capability |
| standard | a practice with no procedure and no binding, read by judgement |
| host tooling | agent-sandbox-only payload with no binding set |
| persistence class | work ledger, project knowledge, or rules |

| Sense of "layer" | Reserved replacement |
|---|---|
| container architecture | keep "layer" - the canonical sense |
| implementation stack | "domain", "sub-domain" and "plane" - see [`container_execution_model.md`](container_execution_model.md) |
| `AGENTS.md` scope | name the file - the provider or project `AGENTS.md` |
| instruction roots | "surface" or "root" |
| record dependency | "class" or "order" |
| agent nesting | "depth" |
| Docker build | keep - Docker's own term |

The M3.3.2 structural moves this principle governs landed, which closes the development state the decision recorded. The convention-skill corpus lands at handover `20261014-05`; it supersedes the interface, the project value file and the gate an earlier attempt in the same iteration produced.

## 2026-10-14 -- The maintenance surface is fixed; the mechanics behind it are bound

**Decision:** The workflow's fixed unit is the **maintenance surface**: the maintenance surfaces the prompts invoke - `roadmap-maintenance`, the `work-log` handover runbook and `doc-maintenance` (the `document` surface retired on 2026-10-29, with no prompt invoking it). Each states an operation - update the task list, log and read a work unit, record a decision, publish knowledge - **without naming a file**; `/gm` owns orientation in its own procedure. The **mechanics** behind a surface - the storage and the format, such as the roadmap file, the handover directory and the changelog - are the bindable unit. The workflow ships the default mechanics, and a project binds its own. This corrects the earlier reading in which a binding point was a path or a format value.

**Amended 2026-11-07:** `check-in` retired as a skill; its survey and inventory folded into the `/gm` prompt.

**Amends:** R2 becomes a declared value with no `default` resolution, and R3 is superseded: a project initializes its bindings, and a required binding that is absent fails fast. The workflow's own values still ship, as the values the initializer proposes rather than a run-time fallback.

**The maturity chain.** A convention matures along one chain, and each step moves discretion into something checkable:

| Stage | Form | Checkable by |
|---|---|---|
| rule | prose in a policy | nothing |
| skill | a `SKILL.md` the agent loads | a malformed file warns |
| gate | a deterministic script the skill bundles | an exit code |
| binding | a declared value the project supplies | the completeness gate |

The direction of travel is down the chain. **Coexistence is required:** a stage is not a migration, a mature workflow still carries unmigrated rules, and a consumer must accept any stage. The skill is the carrier - it packages prose in `SKILL.md`, judgement, a bundled `scripts/` file and data in `assets/` - and the contract and the gate sit beside it, workflow-owned.

**The seams kept open:** the surface states the operation while the mechanics hold the storage; inside a surface the checkable part extracts into a script while the skill keeps the judgement (`work-log`'s handover runbook plus `scripts/check_handover_format.sh` is the one instance; `roadmap-maintenance` and `doc-maintenance` are judgement only); and a mechanics value is a parameter now and a deterministic implementation later, with the surface unchanged. For all three, the surface's contract is stated so a script could implement it, and the mechanics are declared as data rather than prose, so a script can read them.

**The skill specification's limits.** The Agent Skills specification (`agentskills.io/specification`, implemented by pi's `docs/skills.md`) carries all four stages, and a project's version can occupy `.agents/skills/`. It supplies none of the following, so the workflow supplies them:

1. **No typed inputs.** No field declares a required input. `metadata` is "a map from string keys to string values" that "clients can use this to store additional properties", so it can loosely declare a value, but it is untyped, unvalidated and string-to-string. The binding contract is ours.
2. **No enforcement.** "Most invalid fields produce warnings rather than stopping startup." A malformed skill is not a failure. The gate is ours.
3. **No non-agent execution.** A skill is model-loaded, and a bundled script runs only when something invokes it. The gate wiring is ours.
4. **No override.** "Name collisions keep the first discovered skill and produce a warning." Project-over-workflow replacement is not expressible. It is ours, or sidestepped.

`compatibility` is not a binding carrier: it is a free-text environment-requirements string, capped at 500 characters. For structured values, the specification's own carrier is a bundled `assets/` data file - "Data files (lookup tables, schemas)" - which holds our schema rather than a co-opted field.

**Edge cases / drivers:** The script layer is out of scope; only the seams are cut, so a script can slot in later. T5 (linear-style task tracking, an append-only changelog, handover rotation) and T6 (structured task logs) change the mechanics behind the surface, not the surface, which is why the surface must not name a file.

## 2026-10-14 -- The workflow ships convention-skills, and the seam is a handoff

**Decision:** The workflow ships a **default convention-skill corpus**, not a default convention corpus. A **convention** is a structure over a subset of content; the total list of conventions is the list of subsets a skill must be provisioned for, and a missing provision degrades only the workflows that depend on that subset. Each shipped convention-skill is a **stub** that states a skill is expected, that what was found is a stub, and a few open questions offered without direction. The `initialize` skill installs and updates the corpus into the project's `.agents/skills/`. A workflow step states its handoff to a convention-skill explicitly; when the skill is absent the handoff fails, and the agent reasons over it with the steering it has loaded. This supersedes the default-corpus decision above.

**Rationale:** The workflow imposes nothing on the project. It is a procedural layer, non-deterministic by nature; if it were deterministic it would be code. A run-time default would answer for a project that never chose, and a gate would police a project whose hooks the workflow does not control. A handoff states the need and the failure and leaves the reasoning to the agent.

**Rejected alternatives:**

- **A declared binding interface checked by a gate.** Superseded: a gate is a lint, and a lint over a project's bindings cannot run, because the workflow does not control the project's commit or lint hooks.
- **A project value file.** Superseded: the project's convention is a skill it owns, not a value it supplies, so the structure and the content live together.
- **A run-time default.** Superseded: a default answers for a project that never chose. The shipment is seed material, and its stub states a failure.

**Edge cases / drivers:** The convention list is the set of subjects that carry a maintenance surface: `task-list`, `work-log` (handovers and discussions), `decision-records`, `project-documentation`, `git-discipline`, `testing` and `evals`, of which `evals` is optional. `iteration_protocol` is the protocol, not a convention. A convention may cover more than one structure, and `work-log` carries two. The corpus lives in the `initialize` skill's `assets/` and ships with the skills cell, so no new layout surface is needed. The writing standard that governs all communicated text - chat, code comments, records and documents alike - is the `communication` standard, not a convention: it has no structure and no provision, and it lives in the project's always-loaded steering. Moving the conventions out of the shipped maintenance skills is deferred to the policy-form retirement.

**Correction 2026-12-29:** the handover record is retired; the exploration record rules move to `task-list` and `work-log` is retired.

## 2026-10-14 -- The handoff names a convention and its path

**Decision:** A workflow step that needs a project convention names the convention and the path `initialize` installs, `.agents/skills/<convention>/SKILL.md`, and reads that file for the project's structure. When the file is absent or holds the seeded stub, the step states that and hands control to the agent; the workflow prescribes neither a stop nor a continuation, because at that point control has already passed to the agent, which reasons over the failure with the steering it has loaded. The workflow keeps the procedure; the project's convention-skill holds the structure.

**Rationale:** The path form is deterministic. pi keeps the first discovered skill when two share a name, so a name alone would let load order decide where a step reads; a path does not. The failure is stated rather than handled because the workflow imposes nothing: the agent's steering, not the workflow, decides what a missing convention means.

**Rejected alternatives:**

- **Name the convention alone and rely on skill discovery.** Rejected: a name collision resolves by pi's load order, not by the step.
- **State the need in prose and let the agent resolve the layout.** Rejected: the least checkable form, and the path is known at ship time.
- **State the failure and continue on a workflow default.** Rejected: a default answers for a project that never chose, which the decision above forecloses.
- **State the failure and stop.** Rejected: stopping is the agent's steering's decision, not the workflow's, since control has already passed.

**Edge cases / drivers:** Each prompt states the conventions it needs in its own `## Project conventions` block, and the `initialize` skill names the corpus. The devlog's `AGENT_FEEDBACK.md` record has no convention; the fit is a third `work-log` structure. `communication` takes no handoff, being a standard read from the project's steering. The wiring of the prompts and skills is a separate iteration.

## 2026-10-14 -- The policy form is retired by subtraction

**Decision:** Each policy splits by subtraction: the mechanism goes to the procedure that already runs it, the convention goes to the project's convention-skill, and the remainder is the rule. A rule a procedure enforces is stated where it is enforced; a rule that binds the procedures to each other keeps a document. On that rule the eight policies become two documents: `iteration_protocol`'s Principles and Iteration Invariants keep a protocol document, because they bind every runbook, and `documentation_policy`'s Communication Standards keep the `communication` standard, because they govern every text. **Revised 2026-10-22:** the standard's judgements became `communication-principle-*` skills and its rules the `project-documentation` convention, so `iteration_protocol` is the one document that survives; the file is deleted. The other six dissolve. Amended 2026-10-21: the standard survives as the `communication-principle-*` skill corpus rather than as a document, because those judgements were filed as skills and a rule with an owner admits no document beside it, so one document remains. The per-policy map is in `20261014-design-settled-retire_the_policy_form`; each policy is one slice, ordered `handover_policy` through `iteration_protocol`.

**Rationale:** A section often carries the mechanism and the convention at once, so assigning each section one label forces an artificial choice. Subtraction needs no label: what remains after the mechanism and the convention are removed is the rule by construction, and the document count then follows from a property of the remainder rather than a judgement about the section.

**Rejected alternatives:**

- **Assign each section to one kind.** Rejected: it forces a choice where a section carries two kinds, and the label hides the rule.
- **Dissolve every policy.** Rejected: the iteration invariants and the communication standards bind the procedures to one another, so no single procedure can hold them.

**Edge cases / drivers:** The map is at section grain; a section that straddles the line is resolved by the same subtraction in the slice that moves it. `Drop the policy bundle` lands after the last policy leaves, because a shipped prompt reads a policy where it ships. `testing_policy` sits outside `docs/policies/` and is in scope, so the convention count and the document folder are independent.

## 2026-10-14 -- The split test is cross-cutting, and a record's shape is its template

**Decision:** A handover element is protocol when a fixed workflow procedure's behaviour depends on it, and convention otherwise. On that test the frontmatter is protocol - the four keys, the `type` vocabulary and its commit mapping, and the `status` vocabulary, because `iter`, `wrapup`, `commit`, `/gm` and `milestone-close` read, write or branch on them - and the body is convention, because only the procedures of the record's own subsystem read it. The `milestone` field carries a protocol role, since a fixed procedure depends on the assignment, and a convention format, since the task list owns the identifier.

No artifact states the contract as a whole. Each procedure states the part it reads or writes, and nothing restates the whole:

| Part | Stated by |
|---|---|
| the four keys, the `type` vocabulary and its commit mapping | `iter`, the writer |
| the `status` value it sets | `commit` and `milestone-close` |
| the `status` values it reads | `/gm` |
| the keys and roles it validates | the `work-log` handover runbook, as checks, restating no vocabulary |

The record's shape is its template, `.agents/skills/work-log/assets/handover.md`, which carries the frontmatter block and the section set. The `work-log` convention-skill states the controlled vocabularies, because a vocabulary is a rule and not a shape. The shipped corpus ships the template as a stub; a project fills it, so the corpus asserts no record shape on a project.

**Rationale:** The boundary is the point where a fixed procedure breaks when an element changes. A procedure is fixed, so whatever it reads by name must hold; where only the record's own subsystem reads an element, the project may reshape it, and the subsystem adapts through the handoff.

**Rejected alternatives:**

- **Rule versus structure.** Rejected: the handover `type` is a convention under that test, and a fixed procedure's behaviour depends on it, so the test misclassifies it.
- **A workflow contract file beside the prompts**, or **the contract in `iteration_protocol.md`.** Rejected: both invent a second artifact to state what the template already states.
- **The contract in the `work-log` handover runbook.** Rejected: it puts the interface every writer reads inside the check that reads the writers.
- **All of the format and lifecycle as convention.** Rejected: a project that renames `status` breaks `/gm` and `milestone-close`, which the workflow cannot adapt.
- **The gate reads the project's format.** Rejected: the gate is the project's own artifact, so it enforces the project's structure, and the workflow owns no format for it to read.

**Edge cases / drivers:** The handover check held project structure - the storage path, the section set, a date window, a gate path and two policy references - which the `Retire handover_policy` slice extracted to `work-log`; the runbook now names a section by role. The shipped procedures still use the project's word "handover" for the iteration record, 251 times across 20 files. The follow-up is recorded as its own roadmap row.

**Correction 2026-12-29:** the handover record, its template and its protocol/convention split are retired.
