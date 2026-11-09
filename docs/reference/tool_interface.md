---
reader: [operator]
---

# Tool Interface

External contract between the agent-sandbox harness and onboarded projects: what the harness guarantees, what a project must provide, and the naming conventions that bind them.

Internal implementation is in [`execution_model.md`](execution_model.md).

## Image Naming

| Image | Name pattern | Purpose |
|---|---|---|
| Capability layer | `sandbox-<project>` | Sandbox, seed pipeline, diff pipeline |
| Reasoning layer language runtime | `agent-base` | The shared language runtime set every reasoning image inherits |
| Reasoning layer agent-runtime tier | `agent-runtimes` | The registry-package agent-runtimes, installed once and inherited by every provider |
| Reasoning layer base | `<provider>-base` | A source-built agent-runtime's install layer; not project-specific |
| Reasoning layer | `<provider>-agent-<project>` | Provider-specific agent-runtime |

`<project>` is `PROJECT_NAME` from the project-side Makefile. `<provider>` is the provider name (e.g. `opencode`, `pi`). Base images contain no project-specific content. A source-built agent-runtime's base is built once per provider, and the shared `agent-runtimes` tier is built once for all providers; the reasoning layer image inherits from the base or the tier and is built per project.

## Container Naming

Container names match image names exactly -- `container_name:` is set explicitly; Docker Compose does not append an index suffix. One session per project can run at a time. `docker inspect`, `docker logs`, and `docker stop` address containers by name directly.

| Container | Name |
|---|---|
| Capability layer | `sandbox-<project>` |
| Reasoning layer | `<provider>-agent-<project>` |

## Commands

### `make start PROVIDER=<provider> [SERVE=1] [REFRESH=1] [REBUILD=1] [INTERACTIVE=1]`

Stops any running session for this project, builds missing images if needed, seeds the sandbox volume from the project, and starts a NEW agent session. The terminal attaches to the agent TUI.

**Default behaviour:** always starts a new session with fresh identity. To resume a previous session, use `make resume` (see below) -- `start` carries no resume path.

`PROVIDER` is required (unless `INTERACTIVE=1`). Fast path supplies it explicitly. Optional flags:

- `SERVE=1` -- start the agent in serve mode instead of attaching a TUI: the terminal returns to the shell immediately, the agent runs in the background and is accessible via browser at `http://127.0.0.1:SERVE_PORT`. Stop with `make stop`. Serve is provider-specific (see the serve-overlay table under Container Naming).
- `REFRESH=1` -- rebuilds sandbox and provider images + starts a new session. Base image is reused if it exists.
- `REBUILD=1` -- rebuilds everything from scratch including the base image + starts a new session. Supersedes `REFRESH=1` if both are set.
- `INTERACTIVE=1` -- the interactive **config wizard** (flag `--interactive`, the explicit slow mode): pick a provider from the available providers (`pi`, `opencode`) and an image build policy (default / refresh / rebuild), review the settings, then confirm to start. `.env` values (`name`/`project`/`sandbox`/`env`) come from the Makefile automatically and are not entered in the wizard. Args already supplied override the wizard rather than being re-prompted -- e.g. `make start PROVIDER=opencode INTERACTIVE=1` skips the provider picker. Aborting exits cleanly without starting a session.

**Leaves behind:** `session/` (per-export `<EXPORT_TIME>-<SESSION_ID>/`) and `autosave/` (single `<SESSION_ID>/`, replaced on a successful tick) subfolders in `.workspace/session-diffs/`; updated provider session state in `.<provider>/`.

### `make resume SESSION_ID=<id>`

Resumes a previously-started session. The session inventory is the `.compose/<session-id>.yml` registry; each `start`/`stop` records the session it created/stopped. Resume always continues the session in standard mode (agent TUI attached); it never starts a new session, never rebuilds missing images, and never resets the volume.

- `SESSION_ID=<id>` -- resume that specific session silently (recommended).
- `LIST=1` -- list resumable sessions newest first by raw `session-ts` in a table (`SESSION | PROVIDER | BRANCH | AGE | WORK | STATE`), capped at 10 rows with a footer naming the remainder. `PROVIDER` is the bare provider name. `AGE` is the age of the last lifecycle event (`started 3m ago`), read from `.compose/<session-id>.log` and overridden by live docker state, and `-` with no events. `WORK` is the newest checkpoint under `.workspace/session-diffs` (`<N>c`, plus `+u` when `uncommitted.diff` is non-empty), or `--` when the session never exported. `STATE` is how many commits the project HEAD is ahead of the recorded `host-head-sha` (`1 commit ago`, `not in tree` when the sha does not resolve, `-` when unrecorded). A `[SANDBOX_STALE]` label joins the branch cell when that sha differs from HEAD, and none appears when the record is fresh or unknown. Recorded image digests are identity rather than freshness, so the list makes zero docker calls. Dry-run records are excluded because teardown destroys their volume, and prune still reaches them. Accepts `PROVIDER=<n>`.
- `INTERACTIVE=1` -- interactive picker over the session inventory + confirmation before resuming; the deliberately slow mode. Picker marks `[SANDBOX_STALE]` sessions and paginates at 10 rows. Accepts an optional `PROVIDER=<n>` filter.
- `PROVIDER=<n>` -- filter the session inventory by provider; use with `LIST=1` or `INTERACTIVE=1`.

`--interactive` always shows the picker and asks for confirmation, even when only one session matches -- explicit interactivity is deliberate, not a shortcut.

### `make dry-run PROVIDER=<provider>`

Rebuilds both images from current source first, then runs two passes against one seeded volume. Pass 1 starts the bearers, verifies their diagnostics records and the image-identity roundtrip, then stops with the volume kept, as `make stop` does. Pass 2 starts them again on that volume without re-seeding, as `make resume` does, and verifies again. A final teardown destroys containers, network and volume. No agent starts and no input is accepted, so the run produces no diff. `PROVIDER` is required. `FAST=1` skips the rebuild and runs the existing images, a looser check. Without it, a dry-run is an end-to-end run of current source, and a passing one also proves the resume path because pass 2 re-runs the probes against initialized session state.

Dry-run machinery self-identifies: its session id is prefixed `dryrun-`, which flows into the compose project, container, network, and volume names and the registry record filename. Use the prefix to attribute leftover resources after an abnormal exit; orphaned dry-run resources are swept by `make prune` (registry-truth Rule 2).

The check set and the bearer/orchestration responsibility split are defined in `devlog/discussions/archive/20260828-design-settled-dry_run_phase_split.md`.

### `make build [TARGETS=<target>[,<target>...]]`

Builds images. Safe to run at any time; does not start or stop any containers.

`TARGETS` is optional. Accepts comma-separated values: one or more provider names, `sandbox`, or `all`. Default: `all`.

| TARGETS value | Builds |
|---|---|
| `all` (default) | Sandbox image + every discovered provider |
| `pi` | `pi` provider only |
| `pi,opencode` | `pi` and `opencode` providers |
| `sandbox` | Sandbox image only |
| `pi,sandbox` | `pi` provider + sandbox image |

`REBUILD=1` forces a full rebuild from scratch (including base images). Without it, cached layers are reused when nothing has changed.

`make start` also builds implicitly through `REFRESH` or `REBUILD`, and always builds the sandbox alongside the provider because a session needs both. `make build TARGETS=pi` leaves the sandbox image alone.

Each subcommand runs as its own process: `build` through `scripts/build.sh`, and the workflow verbs (`apply`, `draft`, `confirm`, `reject`) through `scripts/workflows/`. Each parses its own flags, so each one also runs directly, as in `bash scripts/workflows/apply.sh --project=<path> --sandbox=<path> --diff=<file>`.

### `make prune [STALE=sandbox] [PROVIDER=<n>] [AGE_DAYS=<n>] [INTERACTIVE=1] [DRY_RUN=1]`

Registry-based prune (Rules 1+2) over the `.compose/<session-id>.yml` session registry. Prune is **always a complete pass** -- Rule 1 removes stale records, Rule 2 removes resources whose session now has no record (orphaned); simulation is `DRY_RUN=1`, confirmation is `INTERACTIVE=1`. There is no partial/`SCORE` split.

**Rule 1 -- stale records.** A `.compose/<session-id>.yml` record is selected when it is stale by the `STALE` criterion and older than `AGE_DAYS` (default 3). The only criterion is sandbox staleness, meaning the record's `host-head-sha` differs from the current project HEAD (registry-truth, `docs/reference/terminology.md` `## staleness`); recorded image digests are identity rather than freshness. Removing a record leaves its resources to Rule 2, which cleans what a missing record orphans.

- `STALE=sandbox` -- the only accepted kind, and unset behaves the same. Any other value errors.
- `PROVIDER=<n>` -- narrow Rule 1's selection to records of that provider (same filter as `make resume`).

**Rule 2 -- orphaned resources.** Resources labeled `agent-sandbox.sandbox-dir` whose `session-id` has no matching `.compose` record are removed: containers (`docker stop`+`rm`), networks, and volumes. Delivery-scoped: copy -> volume + containers; mount -> registry resources only. Worktrees are **never** touched.

- `INTERACTIVE=1` (flag `--interactive`) -- show the prune plan (records + orphaned resources), print the equivalent non-interactive command, then confirm with a y/N prompt before acting.
- `DRY_RUN=1` (flag `--dry-run`) -- print the plan without acting.

### `make apply DIFF=<path> [BRANCH=<branch>] [FORCE=1]`

Applies an exact diff file to `PROJECT_DIR` using `git apply` with index lines stripped. Does not commit -- changes land unstaged for operator review. An empty diff file (no `diff --git` headers) is skipped with a warning; nothing is applied and the command succeeds.

`DIFF=<path>` (flag `--diff=<path>`) is **required** and must be the full path to an exact diff file. `apply` performs no channel, bundle, or auto-resolution -- it applies the specified file directly.

`BRANCH` is optional. If supplied, checks out or creates the named branch before applying. `FORCE=1` applies with `--reject`, creating `.rej` files for conflicts.

**Interactive mode:** `INTERACTIVE=1` (flag `--interactive`) prints a git-oneline-style preview of the changes (the files the diff touches and the total file count), then asks for confirmation with a single y/N prompt before applying.

### `make draft [BUNDLE=<name>] [CHANNEL=<channel>] [BRANCH_SUMMARY=<slug>] [DIFFS=<start>..<end>]`

Creates a `draft/<SESSION_ID|SESSION_TS>-<slug>-<sha6>` branch (the session identity when set, session timestamp as fallback) on `PROJECT_DIR` and applies `patches/*.diff` sequentially, then `uncommitted.diff` if present. Empty bundle members land as message-bearing empty commits (with a warning); an empty `uncommitted.diff` is skipped with a warning.

The fork point is read from the bundle's `.branch-point`; `BRANCH_FROM=<sha>` overrides it. A bundle without a valid `.branch-point` is refused unless `BRANCH_FROM` is given; the refusal names that override.

The `--channel` flag (aliased as `CHANNEL=` in Makefile; shorthand `FROM=<channel>`) controls which directory the router searches. Resolves from the `session` channel (`session-diffs/session/`) by default. `BUNDLE=<name>` names the bundle to apply (name-only -- absolute paths rejected) and is required in non-interactive mode: with no bundle named, the command exits non-zero and points at `INTERACTIVE=1`. The router no longer auto-selects the newest bundle.

**Channels:**

- `session` (default) -- resolves from `session-diffs/session/`
- `autosave` -- resolves from `session-diffs/autosave/` (shorthand: `FROM=autosave`)
- `bundles` -- resolves from `output/bundles/` (shorthand: `FROM=bundles`)

`DIFFS=<start>..<end>` selects a sub-range of patches. `BRANCH_SUMMARY=<slug>` overrides the branch name suffix.

**After the draft:** `make draft` prints the changed files and hands over to `make confirm` or `make reject`. When the bundle replaces the source history, it prints the `NEW=1` route and the two commands that move the source onto the series. `make apply` is the separate path for a diff without a branch.

**Interactive mode:** `INTERACTIVE=1` (flag `--interactive`) guides the operator through a two-step numbered picker: channel selection and bundle selection. When both `BUNDLE=<name>` and a channel (via `FROM=` or `CHANNEL=`) are supplied with `--interactive`, the picker is skipped -- the resolved patch list is shown and confirmed with a single y/N prompt. After selections are made, the equivalent non-interactive `make` command is printed (e.g. `Running: make draft CHANNEL=session BUNDLE=<name>`) before execution. When `BUNDLE=<name>` is provided and the named bundle is not in the displayed list, it is injected as option 0 in the bundle picker and becomes the default. When more bundles exist than the display limit (10), `n` and `p` navigate between pages. Interactive mode is opt-in; a non-interactive run requires an explicit `BUNDLE=<name>`.

### `make confirm [TARGET_BRANCH=<branch>] [NEW=1]`

Rebases the current `draft/` branch onto `TARGET_BRANCH` (default: the source branch in the draft branch record), fast-forward merges, and deletes the draft branch. This path is fast-forward / conflict-free-rebase only.

`NEW=1` (flag `--new`) creates `TARGET_BRANCH` at the draft tip instead. `TARGET_BRANCH` must name a branch that does not exist yet; the command exits non-zero otherwise. It deletes the draft, leaves the source branch untouched, and prints -- does not run -- the direction that moves the source branch onto the rebased series:

```text
git switch <source-branch>
git reset --soft <TARGET_BRANCH>
```

### `make reject`

Discards the current `draft/` branch and returns to the source branch in its record. If that branch no longer exists, it prints the manual return commands and leaves the draft intact. Artefacts unchanged.

### `make package-branch [BUNDLE_SUMMARY=<text>] [BASELINE=<sha>]`

Host-side export. Packages all project changes as `patches/*.diff`, `uncommitted.diff`, `all-changes.diff`, and `changed-files/`. Delegates to `agent-sandbox package-branch`, which writes to `OUTPUT_DIR/bundles/<EXPORT_TIME>-[-<LABEL>-]<SESSION_ID>/`.

`BASELINE=<sha>` diffs against an explicit SHA. Without it, the baseline is `git merge-base <init_sha> HEAD`: `init_sha` without a rebase, and the branch point after one -- the commit the host still holds, so the exported diffs apply onto it.

## Execution Modes

| Mode | Make target | Effect |
|---|---|---|
| `standard` | `make start PROVIDER=<n>` | Normal execution; agent TUI attaches to terminal |
| `serve` | `make start PROVIDER=<n> SERVE=1` | Provider-specific serve mode (see below) |
| `dry-run` | `make dry-run PROVIDER=<n>` | e2e check: rebuild current source, exercise the container pipeline, verify, tear down |

**Serve mode is provider-specific.** The serve overlay lives in `src/reasoning/agent-runtime/<n>/docker-compose.serve.yml` in the repo -- never copied to `SANDBOX_DIR`.

| Provider | Serve behaviour |
|---|---|
| `opencode` | OpenCode runs in server mode; port exposed at `SERVE_PORT` on `127.0.0.1`; `OPENCODE_SERVER_PASSWORD` controls authentication |
| `pi` | No terminal and no port. A supervisor runs the Telegram bridge, which drives `pi --mode rpc` on the session named by `TELEGRAM_SESSION_ID`; its conversations live in a directory of its own under the state directory, not in the agent session directory that every container of the project shares; the operator's doors are `docker logs -f` on the session container and `touch .pi/telegram/reload`, and the chat commands are the agent's `/tg-bridge` template |

## Mount Shape Guarantees

| Host path | Capability layer path | Reasoning layer path | Mode | Owner |
|---|---|---|---|---|
| `$CHANGES_DIR` (derived: `$SANDBOX_DIR/.workspace/session-diffs`) | `/home/agentuser/workspace/session-diffs/` | -- | RW | Harness -- diff pipeline output |
| `$INPUT_DIR` | -- | `/home/agentuser/workspace/input/` | RO | Operator -- populated before a run |
| `$OUTPUT_DIR` | -- | `/home/agentuser/workspace/output/` | RW | Agent -- written during a run |
| `$SANDBOX_DIR/.<provider>/agent/{prompts,sessions,skills}` | -- | `/home/agentuser/.<provider>/agent/{prompts,sessions,skills}` | RW | Harness -- provider state; mounted by the provider overlay, beside the config files the image seeds |
| SESSION_ID-scoped named volume (`{{SESSION_ID}}-sandbox-data`) | `/home/agentuser/sandbox/` | `/home/agentuser/sandbox/` | RW | Docker -- owned by capability layer; shared via `--volumes-from`; persists across `compose down` |

`PROJECT_DIR` is never mounted. `sandbox/` is a named volume filled by the seeder at session start; it survives `docker compose down` (named volumes are kept) so session state supports resume, and is removed by `down -v` or prune Rule 2. The reasoning layer can only access it while the capability layer is running.

## Onboarding

See [`../reference/project_onboarding_guide.md`](../reference/project_onboarding_guide.md) for the full onboarding procedure.

An onboarded project provides the following in `SANDBOX_DIR`:

| File | Source | Purpose |
|---|---|---|
| `Makefile` | Copied from template by onboard | Defines `PROJECT_NAME`; delegates to `agent-sandbox` subcommands |
| `.env` | Written by onboard | Machine-specific runtime variables; never committed |
| `AGENTS.md` | Stub written by onboard; operator-completed | Agent context brief |
| `.<provider>/` | Copied from `src/reasoning/agent-runtime/<n>/config/` by onboard | Provider config; operator fills in secrets; never committed |

`docker-compose.yml`, `docker-compose.copy.yml`, `docker-compose.mount.yml`, `docker-compose.dry-run.yml`, and `docker-compose.serve.yml` are repo-owned templates -- never written to `SANDBOX_DIR`. The merged result of `compose_generate` is written to `SANDBOX_DIR/.compose/<session-id>.yml` and persists after the session (see [`execution_model.md` -- Compose Generation](execution_model.md#compose-generation)). The delivery overlays (`docker-compose.copy.yml` / `docker-compose.mount.yml`) are selected by the caller's `--delivery` (`copy|mount`) at generation time -- see the delivery-overlay note in [`execution_model.md`](execution_model.md#compose-generation).

## `.env` Runtime Variables

| Variable | Default | Owner |
|---|---|---|
| `PROJECT_DIR` | Operator-supplied at onboard | Operator |
| `SANDBOX_DIR` | Operator-supplied at onboard | Operator |
| `SERVE_PORT` | Operator-supplied | Operator -- host port for serve mode; default `46553` (matches the provider serve overlays' fallback) |
| `AUTOSAVE_INTERVAL` | `60` | Operator |

`SANDBOX_IMAGE_NAME` and `AGENT_IMAGE_NAME` are derived at run time via `src/build/image.sh` and are not stored in `.env`. Provider-specific variables are appended from `src/reasoning/agent-runtime/<n>/.env.example` at onboard time.

### Runtime-derived paths (not stored in `.env`)

These paths are derived from `SANDBOX_DIR` at run time by `dirs_resolve` in `libs/dirs.sh`. They are not stored in `.env` because they are strict functions of `SANDBOX_DIR` -- storing them would introduce drift risk without providing any configurable behaviour.

| Variable | Derivation |
|---|---|
| `CHANGES_DIR` | `$SANDBOX_DIR/.workspace/session-diffs` |
| `INPUT_DIR` | `$SANDBOX_DIR/.workspace/input` |
| `OUTPUT_DIR` | `$SANDBOX_DIR/.workspace/output` |

Inside the container, the workspace directory is named `workspace/` (visible) instead of `.workspace/` (hidden). The `WORKSPACE_DIR_NAME` override (`workspace`) is set in `sandbox-entrypoint.sh` and `dry_run.sh` before calling `dirs_resolve`.

## Capability Layer Contract

Guarantees the capability layer makes to the reasoning layer. Enforced by the harness -- a conforming provider does not need to re-verify them.

**Readiness signal:** When the capability layer reports healthy, `sandbox/` is fully initialised. The reasoning layer may treat a healthy status as the unconditional signal to proceed.

**Volume ownership:** `sandbox/` is a SESSION_ID-scoped named Docker volume owned by the capability layer. The reasoning layer accesses it via `--volumes-from`. The volume persists across `docker compose down` (resume re-attaches it); teardown removes it only via `down -v` or prune. Inaccessible if the capability layer is not running.

**Sandbox initialisation:** Before reporting healthy, the capability layer will have:

1. Had its volume seeded by the one-shot seeder service -- repository (`.git` copied natively) plus the git-enumerated working tree
2. Received `SESSION_STATE` from the seeder, carrying `init_sha` (HEAD at seed time -- the fixed lower boundary for `package-branch`)
3. Validated the volume itself: git state and `SESSION_STATE` must exist, or the container start aborts with a readable error

## Provider Interface

A conforming provider supplies the following under `src/reasoning/agent-runtime/<n>/` in the repo:

| File | Required | Purpose |
|---|---|---|
| `base.dockerfile` | Only for a source-built agent-runtime | The agent-runtime install only, inheriting `agent-base` (Node, Python, uv, CLI tools, lint gates); tagged `<provider>-base`. A provider whose agent-runtime installs from a registry package omits it and inherits the shared `agent-runtimes` tier instead |
| `provider.dockerfile` | Yes | Provider layer inheriting from `agent-runtimes`, or from `<provider>-base` for a source-built agent-runtime; tagged `<provider>-agent-<project>` |
| `docker-compose.serve.yml` | Yes | Static serve mode overlay; referenced directly by `run_agent.sh` |
| `config/` | Optional | Onboarding and image template. `agent-sandbox onboard` seeds it into `$SANDBOX_DIR/.<provider>/` and renames `env.stub` to `.env` there; the provider's `provider.dockerfile` also copies it to `/opt/workflow/agent/config/`, from which the entrypoint seeds `AGENT_HOME` at every start. The operator fills in secrets on the host, and no secret reaches an image. |
| `docker-compose.<provider>.yml` | Recommended | Provider-level overlay applied in all modes; **required if provider needs API keys or env vars** |
| `setup.sh` | Optional | Sourced by `run_agent.sh` before compose generation; exports provider-specific vars |

**Important: API keys in `.env` are NOT automatically passed to containers.** Docker Compose only passes environment variables that are explicitly declared in a compose file's `environment:` block. If your provider requires API keys (e.g. `ANTHROPIC_API_KEY`, `OPENCODE_API_KEY`), you **must** create `docker-compose.<provider>.yml` and declare them there. See `docs/development/provider_onboarding_guide.md#step-7-optional----setupsh`.

Providers do not supply `build.sh` or `run.sh` -- the harness manages all build and container lifecycle. `src/reasoning/entrypoint.sh`, baked as `/opt/sandbox/bin/provider-entrypoint.sh`, is injected into every provider image by the harness via the build context -- providers do not author it.

See `docs/development/provider_onboarding_guide.md` for the full provider contract and step-by-step implementation guide.

The reasoning layer builds in tiers, and the agent-runtime install's mechanism decides which one a provider joins. `src/reasoning/base.dockerfile` builds the shared image `agent-base`, cached across all providers on the machine. `src/reasoning/runtimes.dockerfile` builds `agent-runtimes` on top of it, holding both registry-package agent-runtimes. A provider whose agent-runtime installs from a registry package inherits `agent-runtimes` and needs no base of its own; a provider whose agent-runtime is a source build adds a `<provider>-base` between the two. Its `provider.dockerfile` builds `<provider>-agent-<project>`. The shared base is the single owner of the language runtime set, so an agent finds the same Node, Python, uv, and lint gates whichever provider it runs under.

A `provider.dockerfile` sends a repository directory to an image directory with `COPY`, and sets the image's environment with `ENV`. That layout is declared once in `src/build/container-interface.json`, and `scripts/check_container_layout.sh` holds the declaration equal to the dockerfiles in both directions. So a new `COPY` or `ENV` line needs a manifest row in the same change, and the checks that need the layout read the manifest through `src/build/container-interface.mjs` instead of parsing the dockerfiles themselves.

The same manifest declares the instruction surfaces in its `cells` section, one row per prompt or skill folder: the source folders that land there, the runtime path, and the condition under which the agent can load a file from it. Its `session` section holds the paths a session reads whatever surface it is reading from. A workflow module's payload ships to its own root under `/opt/workflow/agent/modules/<module>/` and is enabled by a package entry in the provider's settings, so nothing merges into the harness roots. The model is in `docs/adr/instruction_surface_declaration.md` and `docs/adr/module_instruction_payload.md`, and the declaration rules in `docs/development/instruction-surface-conventions.md`.

## Dry-Run Guarantees

A successful `make dry-run` proves:

- Both container images build from current source without error (the build is part of every dry-run; `FAST=1` opts out)
- Each bearer container (sandbox/capability + agent/reasoning) runs its own full readiness self-check across six layers (docker_image, workspace_mounts, session_state, session_data, container_network, agent_runtime) and records the result to the output mount
- The capability layer initialises `sandbox/` (git baseline + SESSION_STATE `init_sha` is a valid commit)
- Cross-component link-up is correct: the reasoning layer reads the capability layer's state and markers via the shared volume
- The diff pipeline runs
- Orchestration validates the per-container diagnostics records -- correct container started (identity echo-back matches expected; every layer `PASS`), in both passes
- The images that ran are the exact images just built: the digest roundtrip gate compares the build-time stamped digest against the running image (ADR `harness_versioning.md`)
- The resume path works: pass 2 re-runs the readiness probes on the kept volume with no re-seed, mirroring `make stop` + `make resume`

A dry-run does not prove agent correctness -- it proves the harness containers start to a ready state with correct link-up.

## References

| Topic | Document |
|---|---|
| Internal implementation | [execution_model.md](execution_model.md) |
| CLI interaction conventions | `docs/development/interface-conventions.md` |
| Security model | `docs/development/security.md` |
| Onboarding a project | [../reference/project_onboarding_guide.md](../reference/project_onboarding_guide.md) |
| Adding a provider | `docs/development/provider_onboarding_guide.md` |
