---
reader: [agent, operator]
---

# Terminology

> Registry of reserved technical terms. Add new terms under their own header; keep each term's identity, scope, and relationships together under it.

## Usage

These are reserved technical terms: use them with exactly the meanings defined below, and do not use either as a bare noun or loose synonym in prose or code. Historical records and past handovers are not retro-renamed. Deprecated tokens are noted in the relevant term's entry.

The bare noun is never left unqualified. A size of text is a [language unit](#language-unit): give the full term at its first mention in a document and `unit` after it. Every other sense carries its own qualifier, a `work unit`, a `test unit`, a `unit of a pass`, a `unit of measure`, and `unit test`, `unit suite` and `test unit` are compounds that stand as they are. It is not a synonym for a record entity: where the sentence means the [iteration](#iteration), the delivery commit, the branch, the handover, the roadmap row or the numbered item, name that. `harness unit` and `operator unit` are the session and the iteration.

Two compounds are reserved, and only these two: `capability layer` and `reasoning layer`. The word `layer` alone is ordinary, so qualify it by what stacks; the execution extent and the environment ownership of a session are the [sub-domain](#sub-domain) and the [plane](#plane), not a stack position. `scripts/check_vocabulary.sh` fails the qualifiers that stand for those harness concepts.

## thing

Banned as a noun. It names no referent, so nothing in the text can be checked against it: write the artifact, the file, the value, the clause, the field, the row, the command or the output instead. `scripts/check_vocabulary.sh` holds the ban over the shipping instruction surfaces, and the gate skips the heading that states the word; a record keeps it.

**Last updated:** 2026-11-22

## kind

Banned as a noun in prose. The five sentence classes are `rule`, `judgement`, `permission`, `fact` and `claim`, and a [modality](#modality) names the axis that classifies them; this word was that axis's earlier name, and a sentence that reaches for it owes the class it means. It survives as a name rather than a noun: the schema key in `.agents/registry/sources/`, the column in the code-review registers, and the reach model's filename. `scripts/check_vocabulary.sh` holds the ban over the prose of the shipping instruction surfaces: a fenced block, an inline code span and an HTML comment are blanked before the scan matches, so a backticked name passes and `kindly` carries the letters without the word. The heading above is the one prose line that states it; a record and an ADR keep it.

**Last updated:** 2026-12-04

`seam` is not a reserved term. It is ordinary for where two parts meet, and it is always qualified by what meets: a hook seam, a dispatch seam, a container seam. Where the sentence means the [plane](#plane), name the plane; where it means how a caller crosses one, name the interface.

`interface` is not a reserved term. It names the contract a caller crosses a boundary by, and it is always qualified by the boundary: a declaration interface, a container interface, a tool interface, a provider interface. It is never a bare synonym for a [plane](#plane), which names the ownership of the concern rather than the access to it.

## modality

The base a sentence appeals to and the modal strength it carries: what a reader owes, or what a reader must accept, and with what strength. Classified as `rule`, `judgement`, `permission`, `fact` or `claim`.

### Identity

- `rule`, `judgement`, `permission`, `fact`, `claim`
- the base is deontic when the sentence states what a reader owes, and epistemic when it states what is the case
- the modal strength is necessity, graded, or possibility, which RFC 2119 names MUST, SHOULD and MAY
- the ADR's historical word for a modality is `kind`
- formerly `norm`, `norm kind` and `sentence kind`, all deprecated; `statement` is the former name of `claim`

### Scope

The sentences of instruction text: a prompt, a skill, and the conventions they read. It does not classify an artifact, where `kind` in `.agents/registry/sources/` names a skill, a runbook, a prompt or an instruction.

### Relationships

- A `rule` names the artifact that fails when it is broken.
- A `fact` carries its evidence, or is marked as an inference.
- A `permission` names what grants it.
- A judgement's home is a `principle skill`; the artifact's definition is that entry, and the modality axis does not classify it.
- The decision, the framework it follows and what that framework gave us, and why the classification is a standard rather than a gate: `docs/adr/instruction_modality.md`.
- The obligations each modality owes are the `instruction-authoring` convention's.
- The scale is `modal strength`; `strength` is its short form, and `force` is the ADR's historical word.

**Last updated:** 2026-11-14

## modal strength

The strength a sentence carries, on the scale of necessity, graded, or possibility. It is the second axis of a `modality`, beside the base.

### Identity

- `necessity`, `graded`, `possibility`, which RFC 2119 names MUST, SHOULD and MAY
- the scale is ordered: necessity is the strongest, possibility the weakest
- short form: `strength`, used where the sentence is already about modality; the first mention in a document is the full term
- the ADR's historical word for the scale is `force`; the reserved term is `modal strength`

### Scope

One sentence of instruction text. The strength is intrinsic to the statement: it does not measure the author's confidence, the enforcement that holds a rule, the commitment the act carries, or the text's granularity.

### Relationships

- The five modalities are a base and a modal strength: `rule` (deontic necessity), `judgement` (deontic graded), `permission` (deontic possibility), `fact` (epistemic necessity), and `claim` (epistemic possibility).
- `modality` composes the base and this scale; the `modality` entry cites it.
- The framework and the rejected ranking by strength: `docs/adr/instruction_modality.md`.
- What each modality owes a writer: the `instruction-authoring` convention.

**Last updated:** 2026-11-14

## workflow document

A prompt or a skill: instruction text an agent executes. Its form is a second axis, decided by what the body carries rather than by the carrier.

### Scope

- The carrier: a prompt, one file the operator or a model starts by name; a skill, a directory a reader opens by name.
- The form: a runbook, an advisor, a reference or a helper, each of which may be either carrier.

### Relationships

- A workflow document is instruction text, a wider class that also holds the conventions and references a workflow document reads.
- The authoring rules are this project's `instruction-authoring` convention, which does not ship.

**Last updated:** 2026-11-03

## principle skill

A skill that helps a reader produce or choose the criteria a piece of work needs, rather than apply a fixed procedure.

### Identity

- the general form is `principle-<slug>`; the domain-narrowed form is `<type>-principle-<slug>`, where `<type>` names the domain
- a workflow document whose carrier is a skill: a directory with `SKILL.md` and the siblings it names
- a meta-level narrowing of the general skill interface: a general skill applies a procedure, while a principle produces or chooses the criteria that procedure needs
- the norm it states carries a modality; the skill is the artifact, the norm is the content
- formerly called a "judgement skill"; `judgement` is a modality, not the artifact

### Scope

- the text or artifact the judgement applies to; the description names the situation the reader is in
- the corpus is the set of these skills where a reader holds them; this tree's inventory reads the repo-owned provider root
- the `<type>-` prefix narrows the domain of application, not the class; a principle without the prefix is general
- not a procedure, a runbook, a prompt or a modality

### Relationships

- `modality` holds the norm's base and modal strength, and does not classify an artifact; a judgement's home is a principle skill
- `workflow document` holds the carrier and form
- the body shape is a convention (`docs/adr/principle_skill_shape.md`); the frontmatter gate is `scripts/check_principle_frontmatter.sh`
- the admission mechanism is `metadata.neighbours`, decided by the `instruction-authoring` change runbook, which does not ship and held by `scripts/check_principle_frontmatter.sh`
- the authoring rule is the `instruction-authoring` convention's step 2

**Last updated:** 2026-11-16

## session

One container lifecycle, from container start to teardown. The harness unit of execution. Has a resume path and a persisted state file.

### Identity

- `SESSION_ID` (formerly `RUN_ID`, deprecated)
- `SESSION_TS`, `SESSION_STATE`

### Scope

Session-scoped resources: the container lifecycle, the compose project, the named volume, the session-diffs channel.

### Relationships

- A session may contain zero or more [iterations](#iteration).

**Last updated:** 2026-08-19

## iteration

One work cycle that produces a handover and a commit. The operator unit of governance. Targets one sub-milestone step; recorded in `devlog/handovers/<track>/`.

### Identity

- Handover `YYYYMMDD-NN`; governed by `iteration_protocol.md`

### Scope

Iteration-scoped resources: a draft branch, a diff bundle.

### Relationships

- An iteration is hosted within exactly one [session](#session).
- The `iter` prompt (formerly `new-iteration`, formerly `new-session`) opens an iteration.

**Last updated:** 2026-08-19

## staleness

A session's or image's divergence from the current project or build content, in one of two distinct dimensions:

- **sandbox staleness** -- the session's recorded `host-head-sha` differs from the current project `HEAD`. Means the git state the sandbox was built from is out of date (the repo has moved on). Computed over the `.compose` registry record (`host-head-sha` vs current `git rev-parse HEAD`).
- **image staleness** -- retired. The interim `agent-sandbox.container-sig`-based comparison (image content vs recomputed source signature) is removed (P3, 2026-09-19). Image identity is now the recorded image-ID digest (`agent-sandbox.agent-image-digest` / `agent-sandbox.sandbox-image-digest`); the container-boundary contract is the interface-contract version, ADR `docs/adr/interface_contract_compatibility.md`.

### Identity

- sandbox staleness: `agent-sandbox.host-head-sha` vs current `HEAD` (registry-truth).
- image staleness: retired (2026-09-19); image identity is the recorded digest.

### Scope

- Applies per session (sandbox staleness); image staleness is retired.
- Staleness is **surfaced** in `resume --list` and used as a **selection criterion** in `prune` (Rule 1); it is not a blocking resume gate.

### Relationships

- `session_stale` (`resume_agent.sh`/shared lib) computes sandbox staleness.
- Image staleness detection is a superseded principle: the settled direction retires list-time staleness in favour of recorded version identity -- see `docs/adr/drift_state_coherence.md` and `docs/adr/harness_versioning.md`. Until that implementation lands, the behaviour above is current.

**Last updated:** 2026-08-21

## role

The tag a brief is dispatched under: `_IMPLEMENTER`, `_REVIEWER`, `_ADVISOR_CODE`, `_ADVISOR_DOCS`, `_ORCHESTRATOR`. A brief names its role, and the role names what runs it.

### Identity

- These five tags; no other tag is dispatched. The advisor is two tags because its two review shapes ran on different models, which a conditional inside one role line could not express, so the condition became the role.
- Recorded as the tag that prefixes a line of the role table.

### Scope

A role is scoped to one brief and is resolved before a worker starts. A request names a role and a number of seats n. The role's line supplies the candidates: its entries filtered to those that can be attempted now, m of them. Seats fill by rotating through the candidates, so seat i takes candidate ((i - 1) mod m) + 1. A request with n at most m runs distinct models, and a request with n above m repeats them in written order. Seats fire in turns: a turn launches its seats concurrently and ends when its slowest attempt does, and every outcome is read at that boundary, so the candidate set has one writer per turn.

### Relationships

- Resolved from the [role table](#role-table) into a [role line](#role-line).
- Occupied by one or more seats. A seat is one occupant of a role in one run; it is not a synonym for the role, and it does not select its own assignment.
- Heterogeneity is a request for more than one distinct model from the same list, which the seat walk takes in written order. It is not a second list and not a second role.

**Last updated:** 2026-10-23

## role table

The one file that names a role's assignments: `.agents/model-recommendations.md`, committed to the repository.

### Identity

- Path: `.agents/model-recommendations.md`.
- A caller that must read another table names it in `DISPATCH_REC_FILE`.

### Scope

One line per role. Each line holds a preference list: distinct assignments in preference order, separated by `;`, the first being the preferred one. A request that needs more than one distinct model takes them from the head of the list in that order. The table's own `Format:` line states that grammar, and it is the only place the grammar is stated.

### Relationships

- Read by the dispatch library to resolve a [role](#role).
- An edit changes routing with no code change, and a reordering is also an edit, because the order is the preference.
- Where the installed copy and the committed copy disagree, the committed copy is the table and the installed copy is stale.

**Last updated:** 2026-10-22

## role line

One line of the role table: a role tag, a colon, and that role's preference list.

### Identity

- `_ROLE: <assignment>; <assignment>`; the `;` separator and the written order are both meaningful.
- The `Format:` line of the role table states the grammar.

### Scope

One line per role. A role with no line is absent, which is a failure rather than a default.

### Relationships

- Holds a preference list of [assignments](#assignment).
- Its candidates are the entries that can be attempted now, in written order, m of them.
- A request for n seats fills seat i from candidate ((i - 1) mod m) + 1, so the first m seats are distinct models and seat m + 1 repeats the first.
- A seat whose attempt ends retryably retries its own assignment in the next turn.
- A seat whose attempt ends unretryably drops that candidate as unreachable and takes the candidate after it in the remaining rotation, wrapping to the first when the failed one was last, in the next turn.
- A request whose role has no candidate is refused, and the refusal names why.
- Truncating the list at its first entry discards the fallback rather than selecting the preference.

**Last updated:** 2026-10-23

## assignment

One entry of a role line: a model id, the runtime that serves it, and an optional thinking level.

### Identity

- `<provider>/<model>`, optionally followed by `at <level>`, so a whole entry reads `deepseek/deepseek-flash at high`.
- Deprecated tokens: **pair**, **triple**, **recommendation**.

### Scope

Enough to launch one worker: the model id selects the model, the provider derives the runtime, and the level is passed when the line carries one.

### Relationships

- One of the preference list on its [role line](#role-line).
- Distinct within its role line: two entries naming one model are one assignment, and the repeat is ignored.
- Its [agent-runtime](#agent-runtime) is derived from its [provider](#provider) and its model by one declared map, so the provider alone does not decide it.
- Its model id begins with a provider prefix. That prefix names a provider and never the runtime.

**Last updated:** 2026-10-23

## harness

The whole setup a session runs in: the project tree's skills and prompts, the agent-runtime, the images, and the execution environment.

### Identity

- `agent-sandbox` is the harness.
- The harness payload is the skills and prompts it ships, not the agent-runtime it installs.

### Scope

One harness serves any mounted project. It owns the container boundary, the build, the delivery and the instruction surfaces; the project owns its own content.

### Relationships

- Contains one or more [agent-runtimes](#agent-runtime).
- A subsystem of the harness is not the harness: the shared image tier, the test runner and the dispatch seam each name their own subject.
- The word is not a synonym for `agent-runtime`, for a provider, or for the image tier that installs the agent-runtimes.

**Last updated:** 2026-11-07

## provider

The namespace a model id belongs to: the part before the first slash.

### Identity

- `deepseek`, `opencode`, `opencode-go`, `openrouter`.
- Deprecated as a name for the executable: use [agent-runtime](#agent-runtime).

### Scope

A provider is served by one agent-runtime, declared in one map. Nothing in the provider's name decides that map.

### Relationships

- `<provider>/<model>` composes a model id.
- `opencode` and `opencode-go` are provider prefixes; `opencode run` invokes the agent-runtime of the same name.
- Served by one [agent-runtime](#agent-runtime), chosen from the map rather than inferred from the prefix.

**Last updated:** 2026-11-07

## agent-runtime

The executable that runs a worker: `pi` or `opencode`.

### Identity

- `pi`, invoked with `-p`.
- `opencode`, invoked with `run`.
- Short form: `runtime`.
- Deprecated tokens: **backend**, and **provider** in the launcher sense.

### Scope

Chosen by the dispatch library from the assignment's provider and its model together: within the OpenCode provider set a model id ending `-free` runs on the CLI and every other model runs on pi, and an assignment with no model refuses rather than defaulting. No caller names an agent-runtime, and no worker chooses one.

### Relationships

- Serves one or more [providers](#provider), per the declared map.
- Located at the [launch site](#launch-site) that resolves. An agent-runtime that cannot be located is a failure to launch, not an assignment to another agent-runtime.
- An agent-runtime is not a model provider: `opencode` names both an agent-runtime and a set of provider prefixes, and the two senses never share a field.
- The word is not a synonym for the [harness](#harness): the harness contains the agent-runtime.

**Last updated:** 2026-11-07

## launch site

A place that starts a worker.

### Identity

- The entrypoint: `src/reasoning/agent-runtime/pi/config/agent/skills/dispatch/scripts/dispatch.sh`, which prints the command for a role or runs it with `--run`.
- The library it calls: `src/reasoning/agent-runtime/pi/config/agent/skills/dispatch/scripts/dispatch/`, which resolves a role and derives the runtime.

### Scope

A site may resolve, launch, or both. Only the library resolves a [role](#role). A site that resolves is dispatching. A run that pins its assignment instead, for an invocation that must not move when the table changes, still goes through the door and resolves nothing: its input is its own contract, stated in one place. Its attempt is recorded, so it is evidence about the route and not about how resolution chooses.

### Relationships

- A site that launches calls the library for the assignment, so one role resolves one way everywhere.
- Resolution is the default, and a pin is the caller's override of it: a pinned run resolves nothing, so it says nothing about how the resolver chooses, while its recorded attempt still teaches the memory what the route did.
- A runtime-specific launcher beside the entrypoint is a duplicate of it, not a fourth site.
- Not a **carrier**, which is a file that states dispatch behaviour in prose.
- Two sites that disagree about one step are drift, not two mechanisms.

**Last updated:** 2026-10-22

## outcome

What one attempt at an assignment ended in.

### Identity

- `success`, `transient`, `quota`, `capability`, `timeout`.
- `unknown`, reported with its denominator: per attempt, per request, or per distinct failure text.
- Deprecated tokens: **result**, **class**.

### The classes

Each class answers whether another attempt can succeed, and when. What must change first is the verdict's scope, a separate field, so the two never share one word.

| Class | Means | The signal | The caller |
|---|---|---|---|
| `success` | the worker ran and returned | exit 0 with output | stop, record |
| `transient` | the same request may succeed on the same model, now | connection reset, 5xx, overloaded, stream cut, an empty body under a 200 | advance; the horizon is seconds |
| `quota` | a rate or plan limit with a reset horizon | `429`, `Rate limit exceeded`, `FreeUsageLimitError`, `GoUsageLimitError`, `Insufficient account funds` | advance now, and cool the route until the horizon |
| `capability` | the model cannot do this task, whatever its health | `Model is unavailable`, `Model access is disabled`, `FreeTierError`, `can only be used from within`, `Provider is not configured`, `invalid_request_error`, `Failed to deserialize`, `Invalid API key` | advance only when the repair is another model or another provider; otherwise stop |
| `timeout` | the attempt exceeded its wall-clock budget without an answer | no exit inside the budget | stop and report; a second attempt costs the same budget |
| `unknown` | the text matched nothing declared | any refusal text outside the list | stop, and record the text with its denominator |

A caller advances to the next assignment when the class is `transient` or `quota`, or when the class is `capability` and its scope is the model or the provider. It stops for `success`, `timeout`, `unknown`, and for `capability` whose scope is the request or the account.

Three boundaries the classes turn on, each with a case behind it:

- A plan limit is `quota`, not `capability`, because it has a horizon and lifts. Only an expired key or an unknown user is an account fault that never lifts.
- `invalid_request_error` and `Failed to deserialize` are `capability` with scope `request`, and they stop. Another model receives the same request.
- `timeout` is ambiguous between a slow provider and a model too slow for the task, and no text separates them. The record carries the duration beside the class, and the class stops by default.

### Scope

One outcome per attempt. It decides whether the next entry of the preference list is tried.

### Relationships

- A retryable outcome, meaning `transient` or `quota`, yields to the next assignment; `capability` yields only when its scope is the model or the provider.
- The report the library returns on failure is a verdict, not an outcome: it names the role and the attempt, and the provider's sentence is what the entrypoint prints beside it.
- Recorded against the assignment it belongs to, not against the route alone.
- The share of `unknown` is the classifier's own health, so it is reported with the denominator it was counted over.

**Last updated:** 2026-10-22

## attribution

The claim that a failure belongs to the request, to the route, or to the harness that built the request.

### Identity

- One of `request`, `route`, `harness`.
- Carried by an outcome's scope where the verdict names it, and by a record's provenance.
- Deprecated tokens: **cause**, where it means the cooldown class. The class says how long a route waits; the attribution says whether the route should wait at all.

### Scope

Decided from evidence, not from the error text alone. A failure the same request also produces on a second model is the request's. A failure a second route does not produce is the route's. A failure no recorded pair covers is not established, and is reported as a gap rather than graded either way.

### Relationships

- A `request` or `unclassified` attribution leaves a route record untouched, in every [store](#outcome) that holds one, so a malformed call cannot demote a healthy model.
- A route record keeps the [scope](#outcome) of the failure that cooled it, so the report names what would have to change before a retry can succeed.
- Its evidence is the per-actor census and the cross-model pair. An absent pair is a finding, not a zero.

**Last updated:** 2026-10-24

## provenance

The observation an attribution rests on.

### Identity

- The error text, the request shape, the call site, the working directory, the session, or a replay.
- Named with the record it came from, so a reader can re-derive the claim.

### Scope

Every attribution names its provenance. An attribution with none is a guess, and a guess cools a route for an hour.

### Relationships

- The [attribution](#attribution) is a decision; the provenance is what it was decided from.
- A report of a cooling route names the scope beside the class, which is the provenance of that cooldown.
- The session store records no call site. The working directory and the session are the nearest provenance it keeps, and a question the store cannot answer is recorded as a gap.

**Last updated:** 2026-10-24

---

## capability layer

The container that owns the sandbox: it controls what working content the agent can reach, and it is isolated per project.

### Identity

- the sandbox volume, the seed pipeline and the diff pipeline

### Scope

- the execution and delivery half of a session; `docs/adr/agent_sandbox_two_container_separation.md` states the split and `docs/reference/two_layer_model.md` the conceptual model.

### Relationships

- Paired with the [reasoning layer](#reasoning-layer), which attaches to it with `--volumes-from`.
- Varies by project: its tool surface and sandbox contents are what the project requires.

**Last updated:** 2026-12-04

---

## reasoning layer

The container that runs the agent: the model, the conversation, the injected context and the operator interface.

### Identity

- the agent runtime, one per provider

### Scope

- the interface and decision half of a session.

### Relationships

- Paired with the [capability layer](#capability-layer), which starts first and owns the sandbox.
- Varies by operator: model, interface, cost and deployment context; swappable without changing how project content is reached.
- Isolated from the host, and not per project.

**Last updated:** 2026-12-04

---

## domain

The problem field the harness serves: agentic engineering.

### Identity

- agentic engineering

### Scope

- the whole system: its two-container runtime, its instruction surfaces and its operator workflow.

### Relationships

- Divides into [sub-domains](#sub-domain).
- The model is `docs/adr/container_execution_model.md`.

**Last updated:** 2026-10-15

---

## sub-domain

A division of the [domain](#domain) by execution extent: infrastructure, single-agent execution, multi-agent orchestration.

### Identity

- infrastructure; single-agent execution; multi-agent orchestration

### Scope

- the execution extent a harness part serves, not the number of files or containers.

### Relationships

- Divides into [planes](#plane).
- Multi-agent orchestration is not started.

**Last updated:** 2026-10-15

---

## plane

An ownership slice within a [sub-domain](#sub-domain): host substrate, session guarantee, environment declaration, project data and caches, verification plane. Each plane owns one concern and has exactly one owner.

### Identity

- host substrate; session guarantee; environment declaration; project data and caches; verification plane

### Scope

- the ownership of one environment concern: the operator, the harness, or the project.

### Relationships

- Planes resolve bottom-up within a sub-domain; the session guarantee is the invariant boundary of single-agent execution.
- A plane has one owner at every point of a move: the plane's owner is named, and the target ownership is the work, not a present state.
- Not a [capability layer](#capability-layer) or a [reasoning layer](#reasoning-layer).

**Last updated:** 2026-11-12

---

## language unit

A language unit is a size of text, taken as the span a judgement reads. Two families, split by the relation inside each. The grammatical units compose into one another: each is made of the unit below. The text units are spans whose parts are related rather than composed. The vocabulary is borrowed from the grammar's rank scale, and the list of units is this repository's, because no settled scale exists above the sentence.

### Identity

- grammatical units: `term`, `phrase`, `clause`, `sentence`
- text units: `passage`, `document`
- short form: `unit`, in a document after the full term's first mention

### Scope

- The size a judgement inspects, not the meaning it inspects. Modality is the perpendicular axis: what a unit means, what it does to its reader, and with what strength, are [modality](#modality) and [modal strength](#modal-strength), and neither is a size.
- Not the span a comparison runs between artefacts, where the units are the file and the corpus.
- A judgement about a file, a queue, or a check's position in a workflow declares no unit.

### Relationships

- The borrowing, and what this repository keeps, rewrites, adds and drops: `.agents/registry/citations/halliday-rank-scale.json`.
- The grammatical units are what ASD-STE100 Issue 9 sections its rules by: Section 1 Words, 2 Multi-word nouns, 3 Verbs and 4 Sentences. The text units are its writing types: Section 5 Procedural, 6 Descriptive with the paragraph rules 6.4 to 6.6, and 7 Safety.
- `phrase` is the language unit neither the corpus nor STE holds a rule at.
- Not a [capability layer](#capability-layer), a [reasoning layer](#reasoning-layer) or a [plane](#plane).
- Not grain, which is how finely a unit is divided: an iteration has a grain, a section has a grain, and a language unit is the unit divided.

**Last updated:** 2026-11-19
