# agent-sandbox Changelog

Completed milestones extracted from `roadmap.md`. Each entry describes what the system can now do and the mechanisms built to enable it.

New entries are appended. Format is defined in the project's `.agents/skills/task-list/SKILL.md` convention.

---

## M1 - Barebones Agent Container

*The agent runs inside an isolated Docker container with network access, driven by a per-project Makefile.*

The core harness was established: Docker image, per-project config system, workspace output channel, and dry-run liveness check. Project identity is defined in a project-side Makefile; the container runs in `standard` mode. This is the minimum viable execution environment all subsequent milestones build on.

---

## M1.1 - Interactive Virtual Workspace / Serve Mode

*The agent can be prompted interactively from a browser on the host without a local OpenCode installation.*

OpenCode runs in server mode inside the container, exposed on a configurable port. Authentication and Windows client access were validated. This enables the operator to issue prompts and observe agent responses in real time through the OpenCode web interface.

---

## M1.2 - Sandbox File Isolation & Diff Workflow

*The agent works on a snapshot of the project and cannot access or modify the host repository directly; all changes are captured as a reviewable diff.*

Project files enter the sandbox via a host-built snapshot in `.bootstrap/`, constructed before the container starts. Gitignored files are excluded by construction; submodules are rejected with a clear error. Agent changes are captured by a modular diff pipeline (`libs/diff.sh`), producing `staged.diff` on exit and `autosave.diff` on interval. Apply scripts consume `staged.diff` and write back to the host via `git apply --3way`.

---

## M1.3 - Invocation Cleanup & Onboarding Workflow

*A single `agent-sandbox` CLI installed on the host dispatches all harness operations; new projects are onboarded via a Makefile and brief without touching the harness internals.*

The per-project conf file was removed in favour of named flags defined in the project-side Makefile with `PROJECT_ROOT` as `$(CURDIR)`. The `agent-sandbox` CLI wrapper handles build-if-missing and `--rebuild`. `start_agent.sh` and `build_agent.sh` are single-purpose scripts; apply scripts are unified into `apply_workspace.sh` with an optional `--branch` flag. Provider scripts and Dockerfile are flattened under `providers/opencode/`. Operator onboarding documentation and a provider-level debug reference are written.

---

## M1.4 - Image Staleness Detection

*The harness warns the operator when the container image is out of date with the current source files before starting a run.*

A SHA-256 digest of all build inputs is embedded as a Docker image label at build time. At start time the digest is recomputed and compared; a mismatch produces a staleness warning and the run continues. Digest computation is centralised in `libs/image.sh` and covers all `libs/` files plus a provider-specific `image-files.txt`. The check applies to both `start` and `dry-run`.

### Superseded

This capability was **removed in M2.1** during the two-container refactor, on 2026-03-18. The implementation rested on `libs/image.sh` and `image-files.txt`, and the system now relies on the operator running `make build` manually. The entry is retained because the milestone completed at the time; see the correction below.

### [CORRECTION - 2026-04-12] Historical Inconsistency Warning

The following Milestone (M1.4) and its associated feature (Image Staleness Detection) was **DELETED** during the M2.1 refactor (2026-03-18). The changelog correctly reflects that it *was* completed at the time, but the code was later removed in favor of Docker layer caching at build-time. This removal led to a regression in the `start` flow where stale images are no longer detected.

---

## M1.5 - Workflow Convergence & Directory Restructuring

*The harness now separates the project repository from harness artefacts into sibling directories, keeping the project's git tree clean, and provides a dedicated operator input channel for passing task files and briefs to the agent before a run.*

Harness artefacts -- snapshot, brief, workspace output -- moved from `PROJECT_ROOT` into a sibling `SANDBOX_DIR`, eliminating harness pollution of the project git tree. The `.bootstrap/` directory was renamed `.agent-input/` and expanded to serve as the unified input channel: snapshot, brief, and operator-placed task files all enter the container through a single read-only mount. Directory names are defined once in `start_agent.sh` and passed to the container as environment variables, giving both host and container scripts a single source of truth. The `apply` subcommand now takes explicit `--project` and `--sandbox` flags, with the Makefile defining both paths so the operator workflow is unchanged. Open user stories (vault onboarding, website dev, knowledge store provider) were resolved or explicitly deferred to M2, and the workflow convergence decision was recorded. The onboarding skill was updated to reflect the new directory layout and modularised so that future convention changes require only variable updates.

---

## M2 - Reasoning/Capability Layer Separation

*The harness now runs as two separated layers -- a capability layer that owns the sandbox worktree and the diff pipeline, and a reasoning layer that runs the agent -- with session state that survives stop/start, resumable sessions, and a dry-run path that verifies the production seam end-to-end.*

M2 carried the two-layer model from concept to production. Each session runs a capability container and a reasoning container with deterministic identity and lifecycle: named compose projects, labels, stop/resume/prune, and per-run volumes or host-backed worktrees. Session persistence matured through autosave hardening, volume lifecycle management, the copy and mount delivery models, and a canonical session identifier; the build and dry-run surface gates on the image digest and an interface contract stamped into images and records. The draft/apply/reject workflow became the controlled port-back channel, guarded on clean-tree verdicts, and the harness's own loop was consolidated -- unified flag parsing, shared test fixtures, fail-closed lint gates, and a real-runtime test suite. Permanently out of scope: SERVE-mode integration, submodule support, multi-service project composition, direct-leaf env-resolution thinness, and worktree-backed delivery (rejected -- see `docs/adr/sandbox_delivery_model.md`).

---

## M2.1 - General Capability Layer Prototype

*The harness now runs two containers per session: a capability layer that owns the sandbox and diff pipeline, and a reasoning layer that runs the agent -- proving the two-container model end-to-end against a real coding project.*

The single container was split into two. The capability layer initialises `sandbox/` from the project snapshot, records a baseline git commit, and writes `staged.diff` on exit via an EXIT trap. The reasoning layer attaches to `sandbox/` through Docker's `--volumes-from` mechanism and cannot start if the capability layer is not healthy -- enforcing the ownership boundary at the infrastructure level. Docker Compose manages the two-container lifecycle; Compose files are generated from templates at each run. Build context for each image is assembled into a `mktemp` directory by `build_context` and discarded after the build, replacing the `image-files.txt` manifest. Onboarded template files carry a version tag; `build_sandbox.sh` detects stale installed files and prints a targeted refresh command. `make onboard` and `make refresh` targets in the repo Makefile handle the dogfood sandbox.

---

## M2.2 - Reasoning Layer Modularisation

*Any reasoning layer provider can now be added under `providers/<n>/` without modifying shared harness scripts or libraries.*

The provider interface was formalised: each provider supplies a `base.Dockerfile` (stable install layers), a `provider.Dockerfile` (runtime config and entrypoint), a serve overlay, and an `.env.example`. The harness discovers providers by glob and injects harness-owned files (`provider-entrypoint.sh`, `dirs.sh`, default config) into the build context at build time. Provider config lifecycle is handled inside the container: `provider-entrypoint.sh` seeds default config into `AGENT_HOME` on first run (seed-if-missing per file), registers an EXIT trap for copy-out, then execs the agent. The host-side persist step in `run_agent.sh` moves copy-out state to `$SANDBOX_DIR/.<provider>/` after container exit, giving each provider persistent config across sessions. Three providers now conform to the interface: OpenCode, Hermes (with a multi-stage base image reducing image size by ~2GB), and Pi. `make start` was hardened to stop any prior session before starting a new one.

---

## M2.3 - Apply Workflow: Capability Layer Diff Pipeline

*The operator can review agent work as shaped commits on a draft branch, confirm via rebase and fast-forward merge, or reject with no trace -- all through a git-agnostic diff pipeline that works identically in both directions between sandbox and host.*

The diff pipeline was redesigned around a single git-agnostic unified diff format with index lines stripped, consumed by `git apply` in both directions. `package-diff` exports uncommitted working tree changes; `package-branch` exports the full committed branch history since `INIT_SHA` as numbered diffs. `make draft` creates a `draft/<name>` branch from the host, applies the numbered diffs sequentially, and commits `.draft-state` as metadata on the branch. `make confirm` validates the draft branch, drops `.draft-state`, rebases onto target, fast-forward merges, and deletes the draft branch -- printing exact recovery commands on rebase conflict. `make reject` returns to the source branch and discards the draft. `make apply` applies a single diff uncommitted for mid-session sync in either direction. No checkpoint git tags, no `make sync`, no `SYNC=1`, and no `ADVANCED_SESSIONS` tracking -- the harness does not bookkeeping which diffs have been applied.

---

## M2.4 - Session and Config Persistence

*The provider configuration lifecycle is established: config is populated at onboarding, provider-level prompts and skills are seeded, and session history persists across container restarts on every supported host filesystem.*

Onboarding now populates provider config and seeds the provider-level prompts and skills into the agent home, with auth tokens stored as environment-variable references in `auth.json` (ephemeral by design - secrets are never written back to host files). Session history persists through a bind-mounted `sessions/` directory, with the cross-device `mv` issue on macOS/Windows Docker Desktop resolved by owning the directory inside the image. A selective bind-mount pattern persists `sessions/`, `prompts/`, and `skills/` while the remaining config stays ephemeral via copy-in, avoiding the cross-filesystem `utime()`/`EPERM` failure mode. Provider-level session resume (continuing a prior conversation) is scoped to M2.6, not this sub-milestone.

---

## M2.6 - Session Persistence (Foundation and Copy Model)

*The agent's working state survives container stop/start cycles: session export is reliable, the volume lifecycle is managed per run, and the volume-backed copy model gives each sandbox a durable and isolated working copy.*

Foundation work made autosave and session-save reliable (EXIT-trap export with return-value capture, `.export-status` metadata, lockfile polling), documented the security model, and audited repository preconditions. The volume lifecycle is per-run: named volumes keyed by run identity, resume via the host identity record and volume labels, conditional teardown (`compose stop` preserves the container, `down -v` destroys the volume), and container persistence across stops. The copy model adds label-filtered volume pruning, multi-volume concurrency with locking and an interactive selector, and draft-branch rollback via savepoint tags when patch application fails partway. A cross-cutting CLI/infra hardening track unified `--help` across subcommands, fixed the docker network-pool leak and the silent build-failure abort, persisted merged compose files under `SANDBOX_DIR/.compose/`, and closed the test-harness `set -e` blind spot so production scripts now run under the real runtime in trace tests. The mount model (M2.6.6) is complete: runnability verified live end-to-end, the delivery contract reworked per operator steering (`--delivery` parsed once at ingestion, default copy, record-recovered in resume), and the env-dependence audit closed. The M2.6 general track consolidated the harness at milestone close: the test suite was deduplicated into shared fixtures and data-driven assert helpers, per-command flag parsing moved into one shared `cli.sh` parser, and the workflow tests split by family (draft / confirm / reject). Session-end teardown prints the resume and draft hints for the session just shut down; the review loop gained fail-closed lint gates with a copy-delivery Markdown `pre-commit` hook, and the review-findings sweep closed the last `set -e` and gate blind spots.

---

## M2.7 - Session Identity and Harness Versioning

*Every session has a stable, traceable identity; containers are named by content hash not timestamp; images carry a build-time content digest for staleness detection; the build pipeline uses repo-root context with subdirectory COPY; and dry-run validates the two-layer seam end-to-end.*

### Container Identity & Lifecycle (Track A)

Session identity moved from raw timestamps to a content-addressed hash model. `SANDBOX_ID` (8 hex chars) identifies a sandbox instance at a specific host commit; `RUN_ID` (6 hex chars) identifies a single session run. Both are derived deterministically: `SANDBOX_ID = sha256(SANDBOX_DIR:HOST_HEAD_SHA)[:8]`, `RUN_ID = sha256(SESSION_TS:SANDBOX_ID)[:6]`. Image names are project-only (no SANDBOX_ID suffix) -- provenance is carried by Docker labels, not image tags. Container names use `RUN_ID`: `sandbox-<project>-<RUN_ID>`, `<provider>-<project>-<RUN_ID>`. `SESSION_STATE` records `host_head_sha`. `make stop` filters by `project-name` + `sandbox-dir` labels with optional `--run-id` and `--prune`. `make prune` provides age-thresholded cleanup (`PRUNE_AGE_DAYS=3`). Artefact paths embed `RUN_ID`.

### Build Pipeline & Staleness Detection (Track B)

Temp-dir build context replaced with repo-root Docker build context and subdirectory-relative COPY instructions in all 4 Dockerfiles. `src/build/context.sh` deleted. `build_image()` simplified (no temp-dir digest). COPY contract tests replace property-based assembly tests. Two-sig model: `container-sig` label baked at build time, `preflight()` warns on mismatch (non-blocking). Harness-sig deferred.

### Pre-flight Validation & Dry-run Seam

Generic pre-flight in shared entrypoint: all 7 lib files checked, AGENT_HOME validation, agent command presence. Provider-specific pre-flight hook (`providers/pi/preflight.sh`) for bind mount checks and settings.json merge. Dual-layer dry-run seam testing: capability checks, reasoning checks, host-side verification in three phases.

### CLI & Makefile Extensions

`--diff-type=uncommitted|all-changes` flag for `agent-sandbox apply` with `DIFF_TYPE` Makefile variable. `--no-renames` flag for `package_branch` to avoid rename conflicts during `git apply`.

### Deferred

- Harness-sig -- self-contained binary with semantic versioning for runtime drift detection. See `roadmap_future.md`.
- Autosave/session-save reliability -- moved to M2.6.

### Not in scope

- Process improvements (fast-track criteria, decision recording, stale skill reference) -- not milestone-scoped.

### Superseded

The two-stage derivation in `## Container Identity & Lifecycle` and the `RUN_ID` rename below were both superseded in M2.6, on 2026-08-31. The session-identity fold replaced them with a single canonical `SESSION_ID = sha256(canon(SANDBOX_DIR):HOST_HEAD_SHA:SESSION_TS)[:6]`; `SANDBOX_ID` retired. See `docs/adr/session_identifier.md`.

### [CORRECTION - 2026-08-19] Session identity token renamed: RUN_ID -> SESSION_ID

The container-lifecycle identity token `RUN_ID` was renamed to `SESSION_ID` (terminology sweep, session `20260819-13`, the run->session phase). `SESSION_ID` identifies one container lifecycle (start -> run -> teardown). Its derivation is unchanged (`sha256(SESSION_TS:SANDBOX_ID)[:6]`). [SUPERSEDED in M2.6 -- the session-identity prefactor fold: derivation is now `SESSION_ID = sha256(canon(SANDBOX_DIR):HOST_HEAD_SHA:SESSION_TS)[:6]`; `SANDBOX_ID` retired. See `docs/adr/session_identifier.md`.]

Renamed surfaces (current code/docs):

- Identifier token `RUN_ID` -> `SESSION_ID`
- `SESSION_STATE`/`.draft-state` key `run_id` -> `session_id`
- Docker label `agent-sandbox.run-id` -> `agent-sandbox.session-id`
- Compose registry filename `.compose/<run-id>.yml` -> `.compose/<session-id>.yml`
- `--run-id` CLI flag -> `--session-id`
- Container/volume/project naming embeds the session id

This is a durable name change to reserved-term vocabulary (see [`docs/reference/terminology.md`](../docs/reference/terminology.md)). Historical records (this changelog's M2.7 entry, earlier handovers, the study/ADR `20260722-*session_identity*`) use the former `RUN_ID` name and are not retro-renamed; read them as referring to `SESSION_ID`. Resume uses force-fresh semantics: pre-rename volumes are rejected at the volume-label gate ("older harness version... start fresh").

### [CORRECTION - 2026-05-21] Pre-flight checks: wrong container, silent failures, set -e regression

Three issues corrected in the pre-flight check block added in M2.7:

1. **Wrong container:** CRITICAL checks for INPUT_DIR and OUTPUT_DIR asserted mounts that only exist in the agent container, not the sandbox container. Removed from sandbox-entrypoint.sh; the brief.md WARN check was kept (non-fatal).

2. **Silent failures:** `"$@" 2>/dev/null` suppressed the underlying error message from failing check commands. Fixed to capture stderr and append to FAIL/WARN output.

3. **set -e regression:** The initial stderr capture pattern (`_err=$(cmd 2>&1 >/dev/null)`) propagated non-zero exit through command substitution, causing `set -e` to kill the shell immediately. Fixed by using `if _err=$(cmd 2>&1 >/dev/null); then` so errexit is suppressed by the `if` clause.

A diagnostic test (`tests/knowledge/diagnose_preflight.sh`) was added to verify all three fixes and prevent future regressions.

---

## M3.1.1 - Backpressure mechanisms

*Every commit now gets immediate gate feedback: a host-side `pre-commit` hook gates staged Markdown and shell files, the full lint gate is cheap enough to run on every commit, and the test suite runs files in parallel under a per-file deadline that reports a reason on failure.*

The sub-milestone owns the backpressure mechanisms and their cost. A host-initiated install model gives the host checkout a staged Markdown + ShellCheck commit hook (the rejected host-exposure posture of mount delivery is preserved; see [`docs/adr/git_hooks.md`](../docs/adr/git_hooks.md)). The lint gate runs shell, lib-contract, and markdown checks concurrently -- ShellCheck once per file in parallel, the sourced-lib return-not-exit and guarded-read rules, and the doc-wrap and doc-ascii rules for prose. The test suite dispatches files in parallel under a pure-bash per-file deadline, with a reason on rc-driven failures; a per-file `# TEST_DEADLINE:` declaration lets a heavy harness file name its own budget.

The harness itself was hardened: subshell-per-test isolation with fail-fast, per-test-unit accounting, an untyped fixture allocator, and the capture-and-assert helper (see [`docs/adr/test_harness.md`](../docs/adr/test_harness.md)). The whole suite was then read through against a fixed inventory frame -- what each test asserts, why it matters, and whether the assertion bites -- into a 319-row JSON register with bite checks and BDD write-backs, closed by a findings-to-tasks plan session and a rectification campaign that moved units to their subject files and pinned the coverage gaps (`20260925-01` through `20260925-23`; the record that held the register is retired, handover `20261028-14`).

Failure signalling was settled as a family of conventions (rule 3.5 plus reason-key fixes), the dry-run harness moved to one probe and one channel, the mutation tier landed operator-triggered behind `MUTATION=1` (catalog and replayable runner; its cadence is an M4.1 decision), and the runner accepts subset selection without dropping the whole-suite gate. The read-through record itself compacted into the settled report with its evidence folded into the register (iteration `20260927-01`). Suite 998/0 across 66 files; lint clean at close.

### [CORRECTION - 2026-10-02] The entry is renumbered from M3.1 to M3.1.1

M3.1 became a parent when M3.1.2 was created to own the gates own upkeep, so the completed work sits at M3.1.1 and this entry is filed under that id. The text is unchanged. Renumbering a closed entry is a change its mechanics do not provide -- `roadmap_policy.md` corrects a closed changelog entry by marker and successor, not by edit -- and it was done at the operator direction, recorded in handover `20261002-23`.

---

## M3.2.1 - Loops as Workflows

*The loop procedures now live in workflow prompts while the policies state only the rules, so a reader finds each rule in one place and each procedure in one runbook.*

The minor and major loop procedures moved out of `iteration_policy.md` and `roadmap_policy.md` into `/iter`, `/plan`, `/milestone-start` and `/milestone-close`, with the policies keeping the invariants and linking their runbook. The policy and procedure deconfliction passes read 196 rules and 235 steps against a canonical-owner test, retiring `milestone_policy.md` and folding the milestone grain into `roadmap_policy.md`. The loop taxonomy and its two-grain state diagram took one home in the concept document, and the transition rules and rejected alternatives took another in the loop-workflow ADR.

`/document` landed as the docs-session runbook, `task-queue` and its `taskq` extension as a general sequencing primitive, and `/wrapup` as the shared close mechanics for `/iter`, `/plan` and `/document`; `/iter` collapsed from three gates to two. The policy set was declared as every `docs/**/*_policy.md` file, each carrying a `description` and a `scope` in frontmatter, and the reasoning layer gained one shared runtime base.

---

## M3.2.2 - Audit and Review Workflow Cleanup

*Every audit and review use case now has one owner, so an agent reaches a pass once instead of choosing between copies of it.*

The stray audit and review payloads are gone. `prose-review` and `code-review` became shells whose runbooks and patterns sit in one directory each, the handover-audit pair merged, `.agents/audits/` dissolved, and the vendored reviewers' surviving rules became pattern entries rather than carriers of their own. The bash rules took ids from `p-1` to `p-61` with the wrong form beside each, and the container rules a second set. Two prompts retired because nothing invoked them: `/document`, and `/maintenance`, which had never had a caller. The instruction surface was cleaned in the same milestone: ten principle descriptions now trigger on the act of writing rather than on a property the finished text has, the layer index names each principle before its rule, and the document stating the layer rules lost its archaeology and a procedure telling a maintainer to let a gate prove a copy that no gate reads.

---

## M3.3.1 - The prompt, skill and `AGENTS.md` interaction contract

*An instruction surface now declares where it runs, what it can reach and what loads it, and every reference it carries resolves in the image it runs in.*

The contract between prompts, skills and the two `AGENTS.md` layers is settled and structural. The surfaces are declared once as data in `src/build/container-interface.json`, one reader serves every gate, and a link in a surface's file must land inside the reach its cell grants; a reference now takes the absolute path its document has in the image, so the repository-relative form fails the gate. The policy form is designed away, each policy splitting into a mechanism a procedure runs and a convention the project's convention-skill holds, with a default convention-skill corpus that `initialize` installs and a handoff at `.agents/skills/<convention>/SKILL.md`. The five hand-maintained `CONTEXT.md` files are gone, the harness and the workflow module each ship as one declared payload, and the reviewer dispatch became one provider-layer skill with a script and a stub-`pi` test.

---

## M3.3.4 - The prose standards as principles

*A writer reaches one principle whose name states the judgement it holds, and every principle says which claim it applies and what test finds a breach.*

The prose standards left the policy documents and became convention skills. Each carries one judgement, a name that states it, a claim drawn from a single declared table, and a pattern that shows the wrong form beside the right one. The corpus holds one shape, and a gate reads it, so a principle written next year meets the same six parts as the exemplar a writer copies.

The rules that outlived their documents landed where they are enforced. The norm ledger records an observer for every prose line and derives the label from it, so a rule states its observer and a judgement states that it has none. The reach axis became a property of the root a document ships in, held to the manifest by a gate, and the two shipped reference documents state whose tree they describe. One gate now covers every instruction document's frontmatter, its declared reader and, where it is a principle, its shape.

---

## M3.6.1 - Disable and ship OpenCode dispatch

*An agent can now dispatch a read-write worker onto the free OpenCode tier that pi cannot reach, and a later pass over the same unit runs in place against a named revision.*

The reasoning container carries both harnesses, so a brief names a role and the runner seam picks pi or the OpenCode CLI from the provider that role resolves to. The unproven model-failover extension is off behind a flag, the seam refuses a role whose backend cannot run, and the dispatch script keeps its log and its change set as the evidence the run leaves. Attribution moved from a clean tree to a named base revision, with a pre-state stash commit as the recovery point for work a second pass needs to see, and the script gained the check it lacked. The build half is measurement and design rather than applied change, fixing what each tier costs and what invalidates it.

---

## M3.3.2 - Retire the policy form

*Every rule now lives where it is enforced: a procedure holds its mechanism, a convention skill holds its judgement, and no policy document stands as a form.*

Eight policy documents were split by kind and deleted. Each mechanism moved to the runbook that runs it, each convention to the project's convention-skill, and the remainder to the surface that enforces it, so the protocol is the one document that survives as a contract rather than a policy. The audit that checked the split walked every retired policy against its absorbing surfaces, restored nine rules no carrier held, and traced each deliberate cut to its record. The policy map's authority doctrine was rewritten to the kind test, the maintenance surface was declared in the workflow statechart, and the image stopped shipping the policy folder.

---

## M3.6.3 - Route and decide

*A dispatch's model is chosen by the committed role table and the route memory rather than by the agent invoking it, and every choice is recorded, tested and reproducible.*

A role resolves to an ordered list of assignments and the runtime follows the assignment, so a brief names a role and never a model, and the live recommendation values are committed with an explicit operator override. The route machine keys `<provider>/<model>`, decides from a typed outcome whose scope says what would have to change before a retry could succeed, and stops the walk where no model repairs the fault. A seat run fires several of a role's models on one brief, a pin seats every seat on one assignment for a reproducible run, and a conformance check holds every launcher to the seam. The seam then shed its accumulated shapes: one command renderer, one resolver, one assignment constructor, and one decision per rule, each held by a unit suite and a mutation gate.

---

## M3.3.3 - The skill maintenance pipeline

*A skill's origin and adaptation travel with it: an upstream skill can be forked, stripped, recorded and bumped from one store, and a writer of a prompt or a skill reaches one instruction-authoring surface.*

The source store became the record: each forked artifact carries an edge with its upstream revision, its local path and its adaptation note, and `fork-and-strip` and `source-bump` are the procedures that read and move it. The provenance was backfilled across the tree, package tracking and collision reporting landed beside it, and the first operator-supplied batch proved the pipeline end to end. The authoring surface consolidated into `instruction-authoring`, absorbing `skill-scaffolder` and the prompt conventions, and the instruction surface's links, generated table and onboarding seed were corrected in the same milestone. The discussion-record lifecycle was stated and gated in the same milestone.

---

## M3.5.4 - The git and change model

*A branch reaches the trunk by one path -- prepare, queue and accept -- and the branch tree and the record vocabulary now name their carriers once.*

The change flow is three primitives over a derived mergeability value: `prepare-rebase` makes a branch fast-forwardable, `/merge-queue` orders the ready set, and `accept-fast-forward` advances the trunk by a compare-and-swap. The branch tree is fractal, with a track per milestone and the prepare obligation at every level; recovery and correction are separate families. The unit vocabulary now names the iteration, the delivery commit, the branch, the handover, the roadmap row and the item, and a gate holds the distinction.

---

## M3.6.4 - The reasoning image refactor

*The reasoning images are the three tiers the layer design settled, every build input is pinned to the artifact it resolved to, and a build's run is recorded rather than recalled.*

The shared tier is `agent-runtimes`: pi installs frozen from a committed lockfile, and the OpenCode CLI arrives as one pinned binary, because its package publishes a binary per platform and per C library and the frozen install shipped four of them for one executable. The provider bases were deleted, the build-skip mechanism went with them, and docker's layer cache became the only reuse rule. Fifteen build inputs carry a pin at the strictest form their class supports, with the pins file recording what each resolved to and how to move it, and the one class that cannot reach the strict form names its own end. The build then became measurable: the context is the declared inputs, and `scripts/build_probe.sh` records each tier's digest, size, cache state and seconds, so three host runs show the removal costing nothing and the runtime tier falling from 703.7MiB to 264.7MiB once the platform matrix was replaced by one binary.

---

## M3.7.1 - Gate boundary capability

*A draft now forks from the package's recorded branch point, carries its own branch-local record, and is confirmed or rejected without a committed metadata file.*

The package and draft prompts are one path: the bundle records its branch point, an explicit `BRANCH_FROM` overrides it, and both confirm-hint routes state it. Draft, confirm and reject write and read the source and fork point under `branch.<draft>.*`; every package and confirm transition names its guard, invariant, test and mutation row, and a gate holds the transition table to the chart.

---

## M3.3.5 - The eval pipeline

*A maintainer can run a behaviour eval as a repository case, with a calibrated control, a declared design and a graded result reproducible from the case file.*

The eval harness now takes a case declaration for the fixture, measure, prompt and configurations, validates it before a run, and records a capped `--cells` batch with its stop state, per-cell assertions and analysis. The `/gm` case calibrated its control eight times, then measured the current-milestone rule in both cell orders; the rule aligned 6/8 and 7/8 against the control's 3/8 and 5/8 and landed. The procedure was then tested against its own archived results: a stored verdict was reproduced by a clean-context agent, the arithmetic re-derived the stored figures, and a null pair came back inconclusive. The instruction-cleanup case was retired with its old fixture, because it measured a prompt and carriers that no longer exist.

---

## M3.7.2 - The change model and its refinements

*A branch's whole life from fork to deletion is one model, so the operator reads one lifecycle and the agent prepares one surface.*

The ADR, the reference and the model home now state the same lifecycle -- `working`, `ready`, `drafted`, `accepted` and `deleted`, with mergeability as the axis -- and the chart and transition table are regenerated from the test home and gated. The two-lane transition evidence, the branch-preparation surface, the loop-document split and the retirement of the concluded work-log design record landed. `history-cleanup` is the operator-invoked series pass for the PR reviewer, independent of `prepare`, and the commit message is enforced and seeded.

---

## M3.3.7 - The principle corpus admission

*The principle corpus now admits and changes a principle through one decision, and its index names each principle at the moment it fires.*

The change runbook holds the five decisions a principle settles, the frontmatter gate holds the fields that carry them, and the neighbour list is symmetric and gated. The close narrowed the rewrite rule to fixing a mistake and raising every other change, moved the voice rule onto the shipped surface beside the operator's structure rule, merged the mental-model mapping into the terminology principle so one rule covers both directions of a mismatch, stated a skill's description as a pointer in the authoring pattern, and banned a noun that names no referent, with the vocabulary gate holding it across every shipping instruction surface.

---

## M3.6.5 - The OpenCode provider is removed

*OpenCode is gone as a session runtime: `pi` is the only provider image, and the pinned OpenCode CLI remains the dispatch agent-runtime.*

The provider image, its onboarding guide, the instruction-transport generator and the test fixtures that used OpenCode as a second provider are deleted, and the provider contract, lifecycle, quickstart, security and onboarding documents describe `pi` alone. Serve mode went with it -- the Makefile `SERVE` flag, the `--serve` CLI mode, the port, the browser URL and the compose overlay -- because no remaining provider implemented it. The future roadmap's W1 narrowed to sandbox-only vault validation, and the duplicated runtime documentation was removed in favour of pi's shipped documentation.

---

## M3.4.2 - The resolution model and record primitives

*Every setting resolves through one precedence ladder, every key-value record reads and writes through one pair, and the CLI, the paths and the timestamps each have one declared owner.*

Identity now resolves once at the chain entry, with an absolute record path and one path normalizer, and the record is a single cached primitive read by key rather than exported. The dispatcher forwards a resolved argv through one catalogue whose fields, flags and JSON rendering come from one table, and the CLI contract holds the leaf handoff and path invariants with its gate. The timestamp format has one owner, including a UTC date window and a structural gate, and the relative-time ladder has one home.

---

## M3.5.1 - The work-log record layer

*A handover is a track record: its milestone's folder holds it, one gate holds its shape, and its derived reads come from the template and the session transcript rather than from prose restated across the prompts.*

A handover files under `devlog/handovers/<milestone>/`, and the track ends when its milestone closes: the changelog heading is the closure predicate, and a retired track is deleted, its removal commit the archive. The format gate reads the section set from the work-log template, so the format is declared once, and it fails a record whose folder and `milestone` field disagree and a record left at the handovers root. The check-in reads the record's `status` and the parts it carries, and recovery reads its evidence from the session transcript rather than treating the record as the only account.

---

## M3.5.6 - The discussion record corpus

*A discussion record exists only while a roadmap row needs it: the corpus holds no record without an owner, its vocabulary is `open` and `ended`, and a gate holds the tenancy that decides its deletion.*

The record layer lost three things it had been carrying: its archive, its cutover exemption and its placement test. Eighty archived records were placed against what a live row still needed, six graduated into the live folder and the rest went, and every surviving record now carries one state token and one status shape. Deletion is decided by tenancy alone: a row that ends, whether it completes or is cancelled, re-points or deletes every record it names in the same commit. The lifecycle gate now holds three findings -- an unowned record, a closed row that names one, and an open row that names a file which is not there -- and the same rule covers the plan-stage working documents under `.agents/drafts/`, so a task's drafts are cleaned up with it.

---

## M3.3.8 - The reference and reach layer

*A reader can now ask which files a session reads and reach one answer: the reach axis is named once, the reference principle is consolidated, and the reach gate holds every citation to the same rule.*

The reach axis moved to `documentation_taxonomy.md` and each projection cites it, while the reach gate reports links, fragments, conventions, mentions, routes and models in one pass. The reference principles merged into `communication-principle-make-your-referents-reachable`, the pointer rule gained one home, and boundary and see-also relations are explicit. Durable documents now point at durable carriers, with the taxonomy naming the model source among its records.

---
