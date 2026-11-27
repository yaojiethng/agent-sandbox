# M3.4 - the declaration boundary and the prefactor set

**Status:** open

## Context

M3.4 moves the environment declaration [plane](../../docs/reference/terminology.md#plane) from the harness to the project. A planning session on 2026-11-12 restated the goal and tested the milestone's framing against the tree. Four defects and one gap came out of it, and the operator settled the vocabulary and the owner question.

The milestone was written as a pile of artifacts with no row that asserts the outcome it exists for, and with a close rule ("a sub-milestone closes on a live `spread` run") that cannot apply to its own model and primitive sub-milestones. It named a live test, `spread`, that is dormant and whose reproduction material was never kept, so no row states what a run would prove.

A vocabulary audit found three words carrying more than one sense, and the gate that was built to hold the reserved vocabulary cannot see any of them: `scripts/check_vocabulary.sh` scans only manifest-declared shipped roots with one pattern, qualifier plus `layer`.

## Options Considered

**The plane's owner.** *Contested, with the project as target owner* keeps the transition visible in the model, but contradicts R2 of [`container_execution_model.md`](../../docs/adr/container_execution_model.md), which requires exactly one owner. *The harness owns it today and M3.4 moves it* keeps R2 true as written and gives the milestone a mechanical close check, because `system_overview.md`'s owner cell is the evidence. Chosen.

**The word for an ownership slice.** *Keep `surface` and define it* leaves one word carrying three senses: instruction root, maintenance surface, and the ownership slice. *Name planes by their concern and reserve `interface` for the access contract across one* removes the architecture sense from `surface` and leaves it entirely inside the workflow vocabulary. Chosen. `seam` becomes an unreserved general word, as `unit` already is, and always takes a qualifier.

**The declaration's direction.** *Project to harness only* is what the milestone states, and it is incomplete: the entrypoint installs a hook into every project's `.git/hooks`, and the seeder writes the harness's git identity into every project's `.git/config`. *Bidirectional* states both directions and makes the second one reviewable. Chosen.

**Trust classification.** *The whole declaration is trusted*, *the whole declaration is untrusted*, or *per element*. Not settled; see `## Consequences` and the open question below.

**What proves a prefactor landed.** *The live-run rule applies to every sub-milestone* makes M3.4.1 and M3.4.2 unclosable, since neither changes runtime behaviour. *Four obligations, stated below* lets a prefactor land silently and still be falsifiable. Chosen.

## Decision

The operator's rulings, 2026-11-12:

1. `seam` and `interface` join the `## Usage` treatment `unit` already has in [`terminology.md`](../../docs/reference/terminology.md#usage): not reserved, ordinary in compounds, always qualified, and where a sentence means the plane or the plane's access contract, name that.
2. A plane is named by its concern, so the fifth plane is the **verification plane**, and the environment declaration's access contract is the **declaration interface**.
3. The environment declaration plane is **harness-owned today**; M3.4 moves it to the project. The model keeps R2 intact.
4. The declaration is **bidirectional**: what a project declares to the harness, and what the harness may write into a project's tree.
5. The milestone's objective states the goal in the terms above, and the live-run close rule is scoped to the sub-milestones that consume the run.
6. A prefactor's acceptance is four obligations: **preserved** (the suite is green and no existing test was edited to accommodate the change), **load-bearing** (a gate fails when code bypasses the new structure), **sufficient** (one consumer proves the structure carries the next plane's need), and **diff-scope** (no change to an output format, file layout or CLI surface, or the change is named as one).
7. The sample project is a prefactor instrument, shaped as a base plus named cases. Each case carries the roadmap claim it reproduces, the case, and a check that **fails on the unfixed harness**. Byte-hostile and foreign-format cases belong to it as cases, not as fixtures of their own.

## Consequences

### What the harness writes into a project today

Measured 2026-11-12, against the tree at `HEAD`.

| What crosses | Where it lands | Why it should not |
|---|---|---|
| `.git/hooks/pre-commit`, installed on every copy-delivery start | the project's `.git/hooks/` | [`git_hooks.md`](../../docs/adr/git_hooks.md)'s own scope note forbids imposing the hook on a project checkout; the container path does it to every project |
| the handover-format gate inside that hook | `<project>/scripts/check_handover_format.sh` | requires the project to carry a harness script, and every handover commit fails without it. Undocumented in `git_hooks.md`, which names only the Markdown and ShellCheck gates |
| Markdown and ShellCheck policy | any project staging `.md` or `.sh` | a project's lint policy is the project's; the harness's custom rules do not ship, so the gate degrades to tool defaults |
| `user.email agent@sandbox`, `user.name agent-sandbox` | every seeded project's `.git/config` | authorship is project data, and it breaks a project with a signing or DCO requirement |
| `core.fileMode`, from the host | the project's `.git/config` | a harness decision about the project's git behaviour |
| `agent-sandbox.flatten` | the project's `.git/config` | a harness namespace written into project state |
| `SESSION_STATE` keys | the project's `.git/SESSION_STATE` | already filed as M3.4.3's harness-identity split |

What correctly does not cross, and is the pattern to copy: `Makefile` and `.env` live in `SANDBOX_DIR` beside the project, provider context goes to `AGENT_HOME`, and `.workspace/` and `.compose/<sid>.yml` are host-side.

### The prefactor set

Four, in order: the plan write-back this record lands with, the project-harness contract, the trust posture, and the sample project. M3.4.1 and M3.4.2 follow, then the delivery work. The first two are harness-side and change no runtime behaviour; the fixture changes nothing on its own and is the instrument the rest is read through.

Two scoping defects fall out of obligation 6 above. M3.4.1 has no acceptance-criteria section, so nothing states what "lands silently" means for it. M3.4.2 is not a pure prefactor: `env_load`'s ambient precedence, `SANDBOX_DIR`'s runtime derivation, the timestamp format and the relative-time ladder each change observable behaviour, and they are decisions and visible formats rather than cleanup.

### Resolved 2026-11-12

- **The declaration boundary is two contracts, not one.** The name was shorthand, and it merged a declaration with an imposition: a project declares its environment *to* the harness, and the harness writes *into* the project's tree. The directions have different owners, different trust classes and different authorities, so they are one ADR with two halves, [`project_harness_contract.md`](../../docs/adr/project_harness_contract.md), and the phrase "declaration boundary" is retired.
- **Trust class per element.** Declarative fields are configuration: image, toolchain, dependencies, mounts, volumes, services, lifecycle. Executable fields are code: build steps, hooks, lifecycle commands. The distinction is what makes the posture reviewable, and it is the reason a whole-declaration ruling cannot answer the question.
- **Validation is the bijection, not a run.** Every element of the contract has a grant row in `security.md`, and every grant row names its controls; a gate holds the two sets to each other. A run of the sample project validates the interface when it lands, not the posture.
- **The trust prefactor's split.** State the contract; state the posture; hold the bijection. There is no switchover inside the prefactor: the switchover is the interface's delivery half, which the posture gates.
- **The sample project.** Home `tests/fixtures/sample-project/` with a host-run runner beside `scripts/build_probe.sh`, since onboarding and Docker are operator-side. Base plus named cases, each carrying its roadmap claim and a check that fails on the unfixed harness. The first case set is named in the roadmap row. Byte-hostile paths are generated at run time.
- **M3.4.3 splits.** *State the contract* adds no mount, volume or hook, and can land ahead of the posture; *deliver the contract* follows it. The identity split stays with the stated contract; the hook interface, installation persistence and task logs move under delivery.
- **Ordering.** Contract, then posture, then M3.4.3's delivery half. The sample project gates every live run. The sub-milestone numbers are not the sequence, and the milestone's `## Sequencing` paragraph says so.

## 2026-11-27 - The project boundary cases

A working case log from the M3.4.7 contract iteration, opened 2026-11-27. Each case is a real problem met when agent-sandbox moves to another project. The class is one: a harness policy or a harness artifact crosses into project ownership. The contract states the term; the mechanism stays with the row that owns it. A case is not a settled decision unless it says so.

### The boundary class

The harness works well for agent-sandbox and breaks on another project because the boundary is stated in places and enforced in none. The cases below span several milestones, and that spread is expected: the contract states the terms, the delivery rows enforce them, and some cases belong to a row that already owns them. This record holds the cases; it does not reassign their owners.

### Case 1 - a harness quality policy runs inside a foreign project's git

**Today.** The capability entrypoint installs a harness `pre-commit` into every copy-delivery project's `.git/hooks` on every start. It runs `markdownlint-cli2`, ShellCheck and the handover-format gate. The handover gate expects `<project>/scripts/check_handover_format.sh`, which a foreign project does not carry. The project's own `.githooks/commit-msg` is seeded beside it. Evidence: this record's 2026-11-12 measured table and `docs/adr/git_hooks.md`.

**Why it breaks.** The project never declared the policy, and its own lint rules, or its absence of them, are not the harness's to decide. The agent bypasses with `--no-verify` because the gate has no authority in that project.

**Proposed contract term, not settled.** The harness writes no hook policy of its own. `harness.pre-commit-hook` leaves the harness-to-project element list. A hook is a project declaration (`project.hooks`). The harness may install a project-declared hook on the project's authority, copy delivery only, and writes nothing when the project declares none. agent-sandbox's own Markdown, ShellCheck and handover gates become agent-sandbox's declared project hook, so the harness gets no path its projects do not get. Whatever the harness must enforce - the diff export, the deliverable shape - runs at the harness boundary, not in the project's git.

**Open question.** Does the harness install a project-declared hook on the project's authority, which extends the `commit-msg` mechanism, or does the project own installation end to end so the harness never writes `.git/hooks`?

**Owners.** The contract row owns the term. The M3.4.7 row `The project hook interface` owns the mechanism. The `git_hooks.md` entries that install the harness hook are superseded by that mechanism, not by this record.

### Case 2 - the image carries agent-sandbox's toolchain as if it were the project's

**Today.** The capability and provider images preinstall Python and Node. agent-sandbox uses them, so they read as the normal shape. A Go project gets no Go, and the statechart capability gets no TLA+ or TLC. The image's project-facing toolchain is agent-sandbox's shape, not a project declaration.

**Why it breaks.** Three kinds of dependency are conflated: the agent runtime and what the harness's own scripts need (pi and Node, git, bash, Python where a harness script uses it), the harness's capability dependencies (TLA+/TLC for the statechart skill, a browser and CDP for the browser row), and the project's toolchain and dependencies (Go, or the project's own Python and Node versions). A foreign project receives the third kind by accident and lacks its own. The project boundary is not enforced because the default image silently answers a question only the project can answer.

**Proposed contract term, not settled.** The harness supplies its own runtime and its own capability dependencies, and nothing else by default. Every project toolchain, dependency and build step is a project declaration, prepared from that declaration. The harness prepares what the project declares; the mechanism - a project-supplied image, declared install steps, or a selected catalog - is the declaration interface's and the image build's, not this contract's. A shipped capability's toolchain is harness-owned: if the statechart skill needs TLA+, the harness ships it, prepares it on demand, or states the prerequisite where the skill is invoked; it never becomes a silent project dependency.

**Open question.** Is a capability's toolchain always harness-owned, with on-demand preparation as the mechanism, or may a capability declare a prerequisite the project must supply? The recommendation is harness-owned, because a skill the harness ships cannot silently depend on a toolchain a project may not have.

**Owners.** The contract row owns the ownership term. M3.4.6 owns the image contents, the declaration-interface row under M3.4.7 owns preparation from a declaration, M3.4.3 owns install persistence across runs, and the state-machine capability row under M3.3.6 owns the TLA+ prerequisite.

### Case 3 - the harness assumes one flat repository

**Today.** The session guarantee assumes one project root with one `.git`: the seeder enumerates one git tree, the mount materializes one worktree, the identity writes and the hook install target one `.git`, and `SESSION_STATE` holds one `init_sha`. A home-repo folder that is not itself a git repository, with nested repositories or submodules, is refused or breaks a session late. The export reads the same one tree: one `init_sha`, one changed-file set, one branch. A nested repository's commits are invisible, and a tracked gitlink is refused before the session starts. A large `node_modules` is gitignored and never enters copy delivery, so the project's own dependencies are absent.

**Why it breaks.** The project's shape is treated as the harness's shape. The project data plane owns the source layout, the repositories and the dependency trees, and the session guarantee encodes a flat one-repo layout. The friction is not one bug: the seeder, the mount, the identity writes, the hook install and the diff export each assume one `.git`. The same assumption is on the way out: the export names one repository, one branch and one commit range, so a nested repository's changes never reach the host.

**Already owned.** The M3.4.8 row `The home-repo pattern's repository shapes are audited against the delivery model` owns the supported shapes and where a refusal fires, with the measured evidence in `20261119-report-open-home_repo_repository_shapes.md`. M3.4.3's harness-identity split owns the one-record facts. Case 1's hook term interacts: a project-declared hook is per repository, not per project.

**Proposed contract term, not settled.** The project is a **root**, not a repository. The declaration unit is the project root, which may be a non-git folder that contains repositories. The harness's writes and grants name the root or the repository they land in, and never assume one `.git`. The session guarantee's one-tree boundary is stated as a boundary, and a shape the delivery model does not support is refused where the shape is created. Which shapes are supported is M3.4.8's audit, not this contract's.

**Open question.** Is the contract's unit the project root - git or not, possibly containing repositories - or the git repository? The recommendation is the root, because a home-repo folder is a real project and the declaration must be able to sit above its repositories.

**Owners.** The contract row owns the unit and the write-target rule. M3.4.8 owns the supported-shape audit and the refusal placement. M3.4.3 owns the session-record split. M3.7's `A session exports every branch it cut` row owns the export surface, and the per-repository export is the same gap at repository grain. Case 2 owns the dependency tree.

### Case 4 - a shipped instruction names a skill the project does not hold

**Today.** A shipped prompt or skill names another skill, and the agent tries to read it. In agent-sandbox the named file exists; in another project it may be absent, because the harness's skill root and the project's `.agents/skills` are different scopes. A mention is not a link, so no gate checks that the target exists in the image the session reads.

**Why it breaks.** The instruction surface assumes agent-sandbox's corpus. The reach/scope axis owns this: a shipped file names a target the reader's scope holds, or names a repository-only target in a code span. The contract's environment elements do not reach the instruction surface, so this case is outside this contract's scope.

**Owner.** M3.3.8's reach/scope axis, the `linking` convention and `scripts/check_reach.sh`; the context fan-out graph and the instruction-lifecycle rows are the instruments.

### Case 5 - the conventions are agent-sandbox's shape, and other projects churn

**Today.** The workflow conventions - handover records, the task list, ADRs, the feedback record - are written for this repository's practice. A project with less strict conventions meets them as churn: records it did not ask for, gates it did not choose, a change pipeline that assumes one commit and one handover. The workflow bundle already runs without `work-log` and `task-list` (handovers `20261116-08` to `-11`), so convention optionality has a precedent.

**Why it breaks.** The conventions are an instruction-surface imposition, not an environment write. The contract's two directions do not reach them. It is the same class as Cases 1 to 3 with a different owner.

**Owner.** The M3.4.7 row `The convention separates the host contract from project style` owns which rules are the host contract and which a project may vendor over; `instruction-surface-conventions.md` states the precedence, and the message check reads the project's rule.

### Case 6 - the installed instruction surface is a copy that drifts

**Today.** The repo's provider layer is copied to `$AGENT_HOME/agent/` - the brief and `skills/` - and baked into the image for the extensions. A fix in the repo does not reach the installed copy, and a retirement leaves the old skill in place. Measured 2026-11-20: 44 installed principle skills against 28 in the payload, nine with stale content, and six retired skills still loaded. Extensions are image copies, so a change needs a rebuild. `check_instruction_surfaces.sh` compares `AGENTS.md` and never reads `skills/`; the roadmap row that owns the gate is scoped to that one file. The row's 2026-10-29 text says the gate never reads the installed copy at all, while the 2026-11-20 re-check says it compares `AGENTS.md`; one of the two records is stale.

**Why it breaks.** The installed surface is a derived artifact with no complete drift check. The repo is the source; the installed copy is what a session reads. A copy is legitimate only while something catches its drift, which is `principle-justify-materialization-cost`'s condition.

**Owner.** The M3.1.2 row `The installed layer copy has no gate` is the closest, but it is scoped to one file. The feedback entry `[O] 2026-11-20` is the measured evidence and states the durable fix: compare the directory, allow a declared personal install, and fail on a retired file. The extension half is the image build (M3.4.6) and the rebuild limit recorded in `task_queue_primitive.md`.

**Proposed requirement, not a contract term.** The installed surface is one checked projection of the repo: `AGENTS.md`, `skills/` and `extensions/` each either match the payload or are a declared personal install, and no retired file remains. This is an instruction-surface and image concern, not an environment-declaration element.

### Case 7 - the host command surface is split across two contexts

**Today.** The operator keeps two terminals: one for git, one for make. `make draft` runs in the sandbox directory; its hint asks for a `git rebase`; the rebase belongs in the project checkout, so the operator switches tabs and returns to the make tab to confirm. `make` is a wrapper that cannot carry the git step itself. The layout puts the wrapper and the repository in different directories, and the change pipeline's hint names a step the caller must run elsewhere.

**Why it breaks.** The operator's workflow is one change pipeline, but the tooling presents it as two. `make` is a second idiom beside the CLI, which is the T4 evaluation's question; the hint crosses from one context to the other; and the copy model below is what makes the contexts separate.

**Already owned.** T4's `One question for the sandbox's invocation definition` row owns the carrier: make as incumbent, the direct CLI as the floor, candidates an open class with Nix recorded. M3.7.2's host verb set owns `make draft`, `make confirm`, `make reject` and `make apply`, and the rule that a flag deepens a verb. The change pipeline's `prepare`, `draft` and `confirm` own the hint.

**Proposed requirement, not a contract term.** One host command surface, invoked from one context, carries the whole change pipeline, including any git step the pipeline names. A hint names a step the caller can run in that context, or the surface runs it.

**The layout half.** The copy model is the reason the contexts are separate: the project snapshot lives in `sandbox/`, the provider layer is another copy, and the host repo is not mounted. If the layout collapses, the two contexts merge; the command surface still needs one carrier. No open row owns the layout question; the two-container ADR states the split, M3.4.3 owns the container definition and M3.4.8 owns onboarding.

### Case 8 - the sandbox container has no job beyond autosave, and the project environment lands in the agent half

**Today.** The two-container split gives the capability layer the sandbox volume and the diff pipeline, and the reasoning layer the agent. The agent works in `sandbox/` through a shared volume. The capability layer was meant to be the project's environment, where services run and the project's dependencies live. In practice the project's dependencies do not pass through to it; an install the agent runs lands in the reasoning half; and a service the agent starts runs in the reasoning container, not the sandbox, because the sandbox has no Docker socket and the agent cannot exec into it. The only benefit the split delivers in practice is autosave. The agent can work around the dependency gap with an initialization skill, so it is friction rather than a block.

**Why it breaks.** The split's rationale is that the capability layer varies by project type and the reasoning layer by operator preference. That requires the capability layer to carry the project environment. Today it carries a volume. The project's dependencies and services, the two things that vary by project, sit on the reasoning side, which is supposed to be project-agnostic. The split is inverted.

**Already owned.** The two-container ADR `agent_sandbox_two_container_separation.md` states the split and its rationale. M3.4.3 owns the container definition, M3.4.4 owns service topology and port publish, and M3.4.8 owns onboarding. The initialization workaround has no row.

**Proposed requirement, not a contract term.** The capability layer either carries the project environment - dependencies, services, and the interface the agent uses to reach them - or it is not worth a second container. The decision is milestone-grain: fuse the containers, or keep two and give the capability layer the project environment and an interface. The contract's ownership terms survive either choice; the write targets and the service element's delivery do not.

### Design input - the devcontainer is the incumbent project declaration

**What it is.** A `devcontainer.json` is a project-checked-in declaration of a development environment, consumed by an editor or the Dev Container CLI. It names a base image, a Dockerfile or a compose file, installable `features`, mounts, environment, forwarded ports, a remote user, and lifecycle commands (`onCreateCommand`, `postCreateCommand`, `postStartCommand`, and their siblings). It is a development-environment description, not a trust boundary; it commonly runs with the developer's Docker access and can request more.

**Does it define a toolbox.** "Toolbox" is not a devcontainer specification term. The specification has the image, `features` as installable OCI units, and the lifecycle commands; the toolset is whatever those produce. A curated "toolbox" - a company base image, a meta-package, a Nix profile - is a convention layered on top, not a required field. So a devcontainer always defines an environment, and therefore a toolset, but not a named toolbox, and not always a rich one.

**Why it matters here.** The devcontainer is the incumbent format for exactly the project-to-harness elements the contract states: image, build, toolchain, dependencies, mounts, volumes, services, lifecycle, hooks, configuration and durable state. Asking a project that already carries one for a second, harness-specific manifest is the duplication Case 5 describes. The contract should stay format-agnostic: it names the elements and their ownership, and the declaration-interface row chooses the format and may accept a devcontainer as one source. The 2026-10-16 decision already records `devcontainer` as the reversal word for the harness-specific manifest.

**Open question.** Should the interface row read the project's devcontainer where one exists, or require the harness-specific manifest and treat a devcontainer as an import? The contract does not decide it; the reference should state that the format is the interface row's call.

### Design input - the devcontainer is a declaration, not an interface

The devcontainer answers "what does the project need to run". It is read once, by the harness, which prepares the environment; the agent works in the prepared environment and does not read the declaration. If the agent reads the devcontainer too, the declaration has two readers and its authority splits: the harness builds one thing, the agent infers another, and the two drift. The same rule as the record layer: one writer, one reader.

The devcontainer is a unified declaration of the **environment**, not of the **work**. It covers image and build, toolchain and dependencies through features, mounts, environment, ports, services through a compose file, and lifecycle commands. It does not cover the project's check and test commands, how a run is observed, what evidence it leaves, the harness's write grants, or secrets handling. Its lifecycle commands are setup, not acceptance. So the environment has three declarations with three owners:

| Declaration | Answers | Owner | Reader |
|---|---|---|---|
| Environment (devcontainer or the harness manifest) | what the project needs to run | project | harness |
| Grant set (the contract's security table and harness writes) | what the harness allows and writes | harness | harness |
| Verification contract (M3.4.5) | how the project's work is checked | project, enabled by harness | agent |

The agent interacts with the prepared environment and the verification contract. It does not interact with the devcontainer. The devcontainer's services are a declaration; whether the harness runs them is the trust posture's and the container model's, which is Case 8's gap.

**Open question.** Is the verification contract the missing third declaration, separate from the devcontainer's lifecycle commands, or should the project's check commands live in the environment declaration too? The recommendation is separate, because setup and acceptance are different questions with different readers.

### Design input - "project" means the mounted project, not the harness

Three actors, three sets of checks:

| Actor | Checks | Owner | Where they run |
|---|---|---|---|
| The harness (agent-sandbox the software) | its suite and gates | harness | the harness's dev loop and its own boundary |
| The mounted project (the repository the session works on) | its own lint, test and build | project | inside the prepared environment |
| The session's acceptance | the verification contract, which names the mounted project's checks and the evidence | project, enabled by harness | inside the prepared environment |

When agent-sandbox is the mounted project, dogfooding makes the first two coincide. That is an instance, not the definition. The contract's `project.*` elements name the mounted project; the harness's own checks are outside the contract. The verification contract is the mounted project's, not the harness's.

**Open question.** Does the verification contract name only the mounted project's checks, with the harness's checks stated at the harness boundary, or does it also carry harness-required evidence for a delivered project? The recommendation is the former: a harness-required check is the harness's gate, not the project's contract.

### Design input - dogfooding has three harness versions in one session

| Version | What it is | Identity |
|---|---|---|
| In-process | the harness code running the session: the entrypoint, pi, and the image's scripts | the image digest |
| Subprocess | the copy a command invokes: the image's `/opt/sandbox/`, or the mounted project's `scripts/` | the path the command names; the mounted project's HEAD for the latter |
| Write-back | the diff against the mounted project's `init_sha`, delivered as a branch | the branch point and HEAD |

When the mounted project is agent-sandbox, the in-process version and the mounted version can differ, and the agent's changes are in the mounted version. The agent can run the mounted version's scripts in a subprocess, but the environment is the image's, so a change that needs an image rebuild cannot be tested end-to-end in the session. The agent needs the three identities exposed, not inferred.

**Already owned.** T9 owns the identity labels and their invariants. M3.4.3's harness-identity split owns `HARNESS_STATE` and the session record. M3.4.6 owns the image identity. M3.7 owns the export. The contract's `mounted project` term is the naming half and does not decide the mechanism.

**Proposed requirement, not a contract term.** The session exposes the image digest, the mounted project's HEAD and `init_sha`, and the write-back target. The reference states that a change requiring an image rebuild is tested on the host, not in the session.

**Open question.** For dogfooding, should the session run the mounted copy of the harness in a subprocess by default, so the agent tests what it edits, or keep the image fixed and make the three identities explicit? The recommendation is the latter for now; a rebuild or dogfood mode is a later milestone.

### Design input - five versions, two authorities, and a test is a pair

The five are real, but they are not five artifacts of one kind. Two are authorities; the rest are derived copies or points in time.

| The version | Artifact | Identity | Derived from | What it decides |
|---|---|---|---|---|
| Started when the container started | the image | image digest | built on the host | the runtime and the baked config and skills |
| Started when the container started | the mounted project baseline | `init_sha` | the host project at seed | the source the session starts from |
| A subagent would read | the installed config and skills | `$AGENT_HOME/agent/` | the image, copied at start; it can drift in-session | what a subagent loads |
| Installed in a separate dir for testing | the test-install | the install dir's version | the mounted project | the install path under test |
| Tested against | the mounted harness at `/sandbox` | the mounted HEAD | the mounted project | the source under test, running on the image runtime |
| Written back | the write-back | branch point and HEAD | the mounted project | the host delivery |

**Two authorities:** the image, which is the runtime, and the mounted project, which is the source. The installed config and skills and the test-install are derived copies and need a drift check. The write-back is the mounted project's delta, not a third source.

**A test is a pair.** Every result names the source under test and the runtime that ran it. In a dogfooding session the source is the mounted HEAD and the runtime is the image; a change that needs a rebuilt runtime is not tested by that pair, and the claim must say so. That answers "did we really test against that version": only the pair that actually ran, never the write-back alone and never the image alone.

**Already owned.** T9 owns the labels and their invariants. M3.4.3's harness-identity split owns `HARNESS_STATE` and the session record. M3.4.6 owns the image identity. The verification contract under M3.4.5 owns the claim. The contract's `mounted project` term is the naming half.

**Open question.** Should every test claim name the pair - source version and runtime version - and should the write-back carry that pair? The recommendation is yes: it is the only form that cannot claim a test the session did not run.

### Design input - the testing and in-container harness legs

**Project tests construct the harness from the tree.** A project test that exercises the harness builds it from the project tree and runs that build; it never uses the harness's own runtime copies (the image's `/opt`, or `$AGENT_HOME`). The base toolchain is the environment, not a harness version. The test pair is the worktree HEAD plus the base toolchain. The suite runs with `$AGENT_HOME` at a fixture and a `PATH` that does not resolve to the installed harness; a test that executes an image harness path fails. Settled 2026-11-27.

**The in-container pi reloads from the worktree.** The binary and the loaded set are frozen at start, and `/reload` stays operator-invoked. The loaded set points straight at the mounted worktree's provider config, with no session-local assembly: `.pi/extensions` and `.pi/prompts` symlink to the worktree's config directories, and `.pi/settings.json` `skills` carries the absolute paths to both skill roots. `/reload` re-reads the same paths, so the content is the worktree's current state and the image's copies are untouched. The `.pi` write is excluded from the diff, and mount delivery's host worktree needs the same exclude and cleanup. The provider `AGENTS.md` is assembled by the harness, so it is not covered by this seam. Settled 2026-11-27.

### Design input - a derived install is reproducible from a committed input

The symlink points at the worktree, and the worktree may contain things that are not committed: `node_modules`, a build output, a generated file. Those are derived installs, and they are allowed only while a committed input reconstructs them.

| Kind | Example | Committed | Role |
|---|---|---|---|
| Source | an extension `.ts`, a `SKILL.md` | yes | the loaded set |
| Install input | `package-lock.json`, a declaration | yes | reconstructs the install |
| Install state | `node_modules`, a build output | no | a cache, never the source |
| Session state | `.pi` symlinks, the excluded scratch | no | not loaded, not delivered |

**The rule.** The loaded set may read a derived install, but the install must be reconstructible from a committed input: `npm ci` from the lockfile, a build from committed sources, a declared toolchain. An install with no committed input is not allowed to be a reload input, because the write-back cannot carry it and the next environment cannot reproduce it.

**The gate.** Before `/reload`, the test leg installs from the committed input in the clean test-install, not from the ambient `node_modules`, and runs the tests there. A worktree `node_modules` that does not match the lockfile is a cache miss, not a test subject. A package installed only in `$AGENT_HOME` or only in the image is not in the loaded set at all, which is the point.

**The delivery.** The diff carries the source and the install input; the next environment reconstructs the install. The pair is the worktree HEAD plus the lockfile hash and the base toolchain. The install state is not a version and is not carried.

**Open question.** Does the reload gate run the clean install from the lockfile every time, or only when the install input changes? The recommendation is every time the source changes in a way that could affect the install, and at least once per session; a stale `node_modules` is the failure the rule exists to catch.

### Problem - the agent home mixes owners

**What is wrong.** `SANDBOX_DIR/.pi` is one directory serving three owners: the harness's provider config and skills, the session state (sessions, auth), and a package install. The session loads uncommitted content from it, so the loaded set is not the worktree and the install is not derived from a committed input. One `SANDBOX_DIR` can host several worktrees, so tracks share the directory outside every branch.

**Why the obvious fix does not hold.** Moving `.pi` to `PROJECT_DIR` and gitignoring it does not survive the copy seed: the seed enumerates git and excludes gitignored content by design, because that is the secret boundary. A tracked `.pi` enters the diff. A per-project `.pi` is a single-writer hazard across parallel sessions of one project; a per-run `.pi` restores the isolation at a duplication cost.

**What is not decided.** How many roots the split needs, which root owns which kind, whether the image config stays a copy or becomes a settings path, and how the session state is isolated. The implementing session decides. This record states the problem and the constraints, not the solution.

**Constraints already settled.** In a dogfooding session the loaded set points at the worktree. A derived install is allowed only while a committed input reconstructs it. An install outside the worktree is not in the loaded set. The base toolchain is the environment, not a harness version. The provider `AGENTS.md` is assembled, not discovered.

### The case register

| # | Case | Contract term? | Owner |
|---|---|---|---|
| 1 | Harness Markdown, ShellCheck and handover gates installed into a foreign project's git | yes: hooks are project-declared, and the harness writes no hook policy | contract row for the term; project hook interface row for the mechanism |
| 2 | The image carries agent-sandbox's Python and Node as if they were the project's; a Go project and a TLA+ capability have no toolchain | yes: the harness carries only its runtime and capability dependencies; project toolchains are declared | contract row for ownership; M3.4.6 image, the M3.4.7 interface row and M3.4.3 persistence for preparation |
| 3 | The harness assumes one flat repository; a non-git home repo with nested repositories or submodules breaks on the way in and on the way out, and a large dependency tree is absent from copy delivery | partly: the contract can state the unit (the project root) and that writes and exports name their repository; the supported shapes are M3.4.8's | contract row for the unit; M3.4.8 for shapes and refusals; M3.7 for the export surface; M3.4.3 for identity; Case 2 for dependencies |
| 4 | A shipped instruction names a skill the project does not hold, and the agent tries to read it | no: the instruction surface is not an environment element | M3.3.8 reach/scope, the `linking` convention and `check_reach.sh` |
| 5 | The workflow conventions are agent-sandbox's shape and churn a project with looser conventions | no: the conventions are an instruction-surface imposition | the M3.4.7 row `The convention separates the host contract from project style` |
| 6 | The installed `AGENTS.md`, skills and extensions drift from the repo; a fix does not propagate and a retirement leaves a stale copy | no: the installed surface is not an environment element | M3.1.2's installed-copy row (scoped to one file) and the `[O] 2026-11-20` feedback entry; the extension half is M3.4.6 |
| 7 | The host command surface is split across two contexts: `make draft` in the sandbox and a hinted `git rebase` in the project checkout | no: a host command-surface and layout question | T4's invocation-definition row for the carrier; M3.7.2's host verb set; the change pipeline for the hint; the layout question has no open row |
| 8 | The two-container split leaves the capability layer with only the volume and autosave, while the project's dependencies and services land in the reasoning half | no: a container-execution-model decision | the two-container ADR states the split; M3.4.3 container definition, M3.4.4 service topology, M3.4.8 onboarding; the initialization workaround has no row |
