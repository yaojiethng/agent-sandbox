# Instruction Surface Declaration

**Current:** 2026-12-27

## Requirements

| # | Requirement | Meaning |
|---|---|---|
| R1 | A reference resolves in every context its reader holds | a file's reach is a set of contexts, and the quantifier is every, not some (2026-11-28) |
| R2 | Contexts have one derivation | `placements_of_manifest` projects the manifest and `context_of_file` maps a file; no second projection exists (2026-11-28) |
| R3 | One rule set serves every entry point | the Markdown gate's adapter and the command line run one function, so no rule can join one entry alone (2026-12-03) |
| R4 | Every finding row is bound | each finding row names a fixture and a mutation id the catalog carries, and the taxonomy renders the table (2026-12-17) |
| R5 | A model has one source and the document renders it | `tests/model/reach/` states the model, `## Reach` renders its finding table, and a gate holds the render equal (2026-12-03) |
| R6 | A model input the gate cannot read fails the gate | the gate hands `check_model` each input as text or absent, an absent input is a finding, and an override that cannot be read throws naming its flag and path (2026-12-19) |
| R7 | A shipped instruction resolves a path-shaped code-span word in a base its reader holds | the bases are the runtime contexts and the file's own directory; the span form is judged by the union, links by every context (2026-12-27) |

## 2026-12-27 -- The span-path base is the reader's context and the file's own directory

**Decision:** the project-layout base is removed. A shipped instruction resolves a path-shaped code-span word in the runtime contexts of the file or in the file's own directory; a folder the workflow's conventions install is no longer a base, so a shipped instruction names a record or a convention rather than a folder path.

**Evidence:** a trim pass over the 81 citations that needed the base removed all but two as surplus prose: 52 named a project convention's content folder beside the convention itself, 7 named a repository-only artefact (citation registry, extension tests, this repository's development document), and the rest were parenthetical skill-file paths redundant with the convention or runbook name. The two survivors stated a root a shipped skill installs: `initialize`'s skill root and the `.agents` folder `setup-model-recommendations` writes its file into; each now states the root in prose without a path-shaped word, and `setup-model-recommendations`'s description loses this repository's absolute path.

**Rejected alternatives.**

- *Declare the conventions' installed layout as data and let the rule read it* - intent. A project-owned convention chooses its own folder and the shipped stubs ask the project to pick one; no shipped declaration can promise a folder that every provisioned project has.
- *Keep `scripts/` in the base* - execution. No image row ships `scripts/`, so a cited script is one the reader can run only where the project supplies it.

**Edge cases / drivers:** a token that resolves in neither the runtime contexts nor the file's own directory is a finding when it exists in the repository tree; a token that names nothing in the tree (a branch, a placeholder) is not a citation.

## 2026-12-27 -- The base excludes `scripts/`, and dispatch ships with its skill

**Decision:** the project-layout base is `devlog/`, `docs/`, `.agents/` and `tests/` only. `scripts/` leaves the base: no `scripts/` folder ships, so a cited script is one the reader can run only where the project already supplies it. The dispatch entrypoint and library move into the dispatch skill's `scripts/` folder, so the skill cites them skill-root-relative; the provider `AGENTS.md` names the skill and not the script. The remaining seventeen `scripts/` citations state the rule in words.

**Evidence:** after dropping `scripts/` the gate reports seventeen citations in eleven instruction files; the only one with a shipped implementation was dispatch, which the skill now carries.

**Edge cases / drivers:** a script the image ships is cited at its runtime path (`/opt/sandbox/lib/dispatch/cli.ts` before the move; the skill-relative `scripts/dispatch/cli.ts` now).

**Correction 2026-12-27:** the project-layout base is gone; see the entry above.

## 2026-12-27 -- A shipped instruction names no repository-only path

**Decision:** a path-shaped code-span word of a shipped instruction file is a finding when it resolves at the repository root and in no base its reader holds. The bases are the runtime contexts of the file, its own directory, and the project layout the workflow conventions install. The rule covers the cells sources only: a reference document names the repository paths it describes.

**Evidence:** nine instruction-surface lines named repository-only paths, two of them a CLI the image ships at another root; the gate reports the nine and, before the cells-source scope, the sixty reference-document names, which are the subject matter of those documents.

**Rejected alternatives.**

- *Judge span words by every context, as links are* - execution. A shipped instruction names the provisioned project's own layout, which is not in any container root; the quantifier fits a navigable link, and a span word is a name.
- *Mirror the repository tree into the image* - intent. It ships the repository tree into every container and couples the image to this repository's folders, and a provisioned project would still hold its own tree.

**Edge cases / drivers:** a token outside the tree is not a citation (a branch name, an example, a placeholder); a path under the project layout is permitted; a reference document is outside the cells sources.

**Correction 2026-12-27:** `scripts/` is not in the project layout; the entry above drops it and rewrites the citations it permitted.

**Correction 2026-12-27:** the project-layout base is gone; the bases are the runtime contexts and the file's own directory.

## 2026-12-19 -- A model input that cannot be read is a finding, not a clean pass

**Decision:** `reach_gate.mjs` reads the three model inputs (findings, catalog and taxonomy) as text or absent, with no `?? ""` default, and `check_model` reports an absent input by name: findings says the finding set is unstated, the catalog says the mutation ids it carries are unstated, and the taxonomy keeps its existing "cannot be read" message. An override flag names a file the caller supplied, so `--manifest`, `--taxonomy`, `--model` and `--catalog` throw when it cannot be read, naming the flag and the path. Fixture roots carry the model too: `write_fixture` and `test_references.sh`'s `fixture()` write the findings table, the catalog and the rendered taxonomy block, so no root skips the check.

**Evidence:** on the previous tree, deleting `tests/model/reach/findings.md` left `check_model` silent and an empty file printed `reach: clean ... 0 finding(s)`; `scripts/lint/model.mjs` returned clean on `findings_text === ""`. With the change, deleting the file reports `tests/model/reach/findings.md: cannot be read, so the finding set is unstated`, an empty file reports `declares no finding row inside its generated block`, and deleting the catalog reports `cannot be read, so the mutation ids it carries are unstated`. Four cases (`findings_absent`, `findings_empty`, `catalog_absent`, `missing_catalog_override`) fail on the previous gate and pass with the change.

**Rejected alternatives:**

- *An explicit `--no-model` flag for fixture roots* - intent. No caller needs the model skipped; the only caller that did was a fixture rooted at nothing. Making the fixture carry the model removes the second mode instead of naming it.
- *Keep the skip as a parameter on `check_model`* - execution. Presence is an IO fact the gate owns; a pure core handed `""` cannot tell an empty file from an absent one, and the parameter would be a default the gate sets.
- *Fail the gate when the tree carries no model* - execution. The model check states what the tree's model claims; an absent model is a finding of that check, reported beside the others, while an override the caller supplied is a usage error and throws.

**Edge cases / drivers:** absent and empty differ: an empty findings file gets `declares no finding row inside its generated block` and an empty catalog still fails every row that names a mutation it does not carry, while an absent input gets the `cannot be read` finding; and the taxonomy's absence in a tree already throws from `check_routes_index`, so its `cannot be read` message stays for a caller of `check_model` that hands it absent.

## 2026-12-17 -- The finding set has one carrier, the findings table

**Decision:** `tests/model/reach/findings.md` is the only carrier of the finding names. `FINDING_NAMES` in `scripts/lint/reach_gate.mjs` is deleted, so `check_model` no longer holds a code-side list equal to the table; the rows it parses are the set. The render check stays: `documentation_taxonomy.md` `## Reach` must equal `render_findings(rows)`, which is the drift check for the generated block, and each row's mutation id must resolve in `tests/mutations/catalog.jsonl`.

**Evidence:** `FINDING_NAMES` was a hand-written copy of the table's `Finding` column and was not compared to the emit sites either, so a new emitted name passed the gate until someone edited both lists; the two tests that bound the lists asserted only the comparison's own message. The render check is the repository's generated-block pattern (same as `surface_table`), which no other check replaces.

**Rejected alternatives:**

- *Derive `FINDING_NAMES` from the rows* - intent. The list is the only consumer's input; deriving it in `reach_gate.mjs` from the same text it checks adds a step and no check.
- *Scan the emit sites for the literal names* - execution. A source-text scan of `resolution.mjs` and `agreement.mjs` is a second parser for a fact the row already states, and the tables are bound to mutations that fail when a rule is wrong.
- *Drop the taxonomy render check* - execution. Without it a hand edit of the rendered block drifts from the source with nothing reporting it.

**Edge cases / drivers:** a fixture root that carries no model source still skips the model check; the `model` finding name `check_model` itself emits was never in the table, and is not a rule finding.

**Correction 2026-12-19:** the fixture-root skip is gone; a fixture root carries the model source and an absent model input is a finding.

**Reason superseded by 2026-12-17:** the 2026-12-03 entry made the finding set closed by a code-side list equal to the table; that list was a second carrier and its check compared two hand-written lists, not the emitted names.

## 2026-12-03 -- The reach model has a source, and every gate binds to it

**Decision:** The rule's records, resolution and laws are stated once in `tests/model/reach/`, as a model source rather than prose: `model.md` carries the four records, the two derivations and laws L1-L6, and `findings.md` carries the closed finding set with a fixture and a mutation id per finding name. `documentation_taxonomy.md` `## Reach` renders the finding table from that source and a gate holds the render equal to it; `scripts/lint/reach_gate.mjs` implements the laws, emits only declared finding names, and serves every entry point through one `check_file_index_rules`; and this record carries the requirements above rather than a second statement of the model. The law is stated as an algebra over static data because the rule has no state, event or next-state relation, and because no runner in `make test` executes a `.tla` module.

**Evidence:** three declared findings had no mutation row (`unseeded-convention`, `no-context`, `missing-fragment`), so the set was closed in a comment and open in the suite; `no-context` was unreachable, because `context_of_file` falls back to the working-tree reader for every file, which makes the guard a dead finding rather than a law; and the two entry points ran different rule sets while both headers claimed one answer, which the parity fixture now shows in a single run.

**Rejected alternatives:**

- *A TLA+ module for the rule* - execution. The rule is a predicate over two finite sets with no state, and `scripts/lint/change_pipeline.mjs` records that no gate runs TLC, so the module would be a hand-run second statement of one predicate.
- *The model stated inside this ADR* - execution. A dated entry is append-only, so a revised model would leave two live versions plus a correction line, and a gate cannot name the date its subject reads.
- *The model in prose in `## Reach` alone* - intent. That is the state this entry replaces: the finding set was stated in a comment and in prose, and neither copy was checked.

**Edge cases / drivers:** a root that declares no seeded corpus exempts the convention rule rather than failing every name, because the seeding is what delivers a name; a fixture root that carries no model source skips the bindings, which is the state a fixture is in; and the model source sits beside the tests that bind it rather than under `docs/`, because its runner lives there.

**Reason superseded by 2026-12-19:** the fixture-root skip is gone; a fixture root carries the model source and an absent model input is a finding.

## 2026-11-28 -- A reference resolves in every context its reader holds, and one gate decides it

**Decision:** A file's reach is a **set** of contexts rather than one path space. A context is a placement whose source holds the file: an `image` row's destination, a `provision` row's home, a `cells` row's runtime path, or the working tree the scan runs in. A reference must resolve in every context of the citing file, a file whose context set is empty is a finding rather than a pass, and one gate reports every finding at once. The predicate is a quantifier, and the three defects below are all consequences of today's `some`. The declaration does not change: `image`, `provision`, `mounts` and `cells` already name every placement, so this entry adds no manifest field.

**Evidence:** Three readings against the tree on 2026-11-28, each a defect the current rule cannot see.

- `scripts/lint/linking.mjs` `image_path_of` returns the first pair whose source is a prefix. `src/reasoning/agent-runtime/pi/config/` has two destinations, so `$AGENT_HOME/` never serves as a resolution base. The command is a probe over `pairs()`, which returns ten rows and two for that source.
- `sources_of` accepts a target under any destination, so the allow-list is the union over all ten. A prompt read at `/opt/workflow/agent/prompts/` may link `/opt/workflow/agent/skills/writing-for-agents/SKILL.md` and pass, because another root populates that path. The check cannot fail a cross-root link, which is the one error it exists to catch.
- A file under no `image` row falls to the repository-space branch, so the project-tree surface `cells` declares at `.agents/prompts/` is checked as a repository document.

Four design sketches were produced independently for this rule and a fifth model cross-judged them. All four chose the per-context quantifier and none chose the union, which is the strongest available evidence that the rule is not a matter of taste.

**Rejected alternatives:**

- *Keep the union of destinations* - intent. It cannot fail a cross-root link, so it passes the defect it was written for, and no fixture can distinguish it from a check that does nothing.
- *A per-file allow-list, a route configuration language, or a plugin registry* - intent. Each duplicates the manifest, so every new delivery mechanism becomes a checker edit. That is the cost this principle exists to remove.
- *One scanner absorbing all six checkers* - intent. Two candidates proposed it because it deletes the most lines. A scanner that also holds taxonomy parity, generated-table parity, subject-table equality and the loop inventory is a subsystem rather than a check, and it would delete findings to earn its line count.
- *A `role: "project"` field on the session row* - neither. The `cells` rows' `runtime_path` already locates a project-tree surface, so the field is a second statement of one fact with nothing new to carry.
- *Two CLI entry points over one module* - execution. Two drivers give two answers to one question, which is the defect the skill-graph renderer row records.

**Edge cases / drivers:** The working-tree placement is declared inside `placements_of_manifest` rather than supplied as a flag, so no invocation can omit it and no file regains repository-wide reach by accident. A file under one source with several destinations is checked once per destination. A file under no placement is `no-context`, and that is a finding, because a silent pass is how the current rule fails. The exemptions for closed records and for the archives stay with the corpus walk, which owns the corpus rather than the file. The gate's shape is four plain records, `placement`, `context`, `link` and `finding`, with no schema and no validator.

**Correction 2026-12-27:** the design record named in this entry was deleted when its roadmap row closed; the decision and its evidence stand in this ADR.

## 2026-11-22 -- The OpenCode reader leaves with the provider; the dispatch transport is rebuilt on the neutral base

**Decision:** The OpenCode provider's generated config is removed with the provider. `src/build/opencode-config.mjs` is deleted, and the `command` and `references` surfaces it emitted have no consumer. The dispatch instruction transport is deferred to M3.6.7: it will emit `instructions` and `skills.paths` for the provider-neutral cells and set `OPENCODE_CONFIG` on a dispatched worker, and it will read the neutral always-loaded base rather than a provider config. The `$ARGUMENTS` placeholder stays, because pi accepts it and the prompts use one form; the OpenCode-only reason for the convention is gone.

**Rationale:** A generated surface needs a reader. The interactive OpenCode reader was the provider's, and it emitted a `command` surface and `references` advertisements that a headless dispatched worker does not use. The two keys a worker needs are the instructions it reads and the skill roots it can load, and both come from the provider-neutral declaration. The old generator is deleted rather than edited, because its shape is the provider's and the later transport is smaller.

**Rejected alternatives:**

- *Keep the generator and its test as scaffolding* -- execution: the artifact assumes an interactive OpenCode session, and the later transport is built from the neutral base.
- *Wire the full four-key surface now* -- intent: it keeps the generator's output. Execution: `command` and `references` have no reader once the provider is gone.
- *Retire the dispatch transport entirely* -- intent: it removes the generator with the provider. Execution: a dispatched OpenCode worker would lose the harness skill roots, so it would not read the same instruction base as a pi worker.

**Edge cases / drivers:** The manifest's `cells` declare the skill roots, and the provider-neutral cells the transport reads are already there; the neutral always-loaded base is M3.6.7's to create and declare. The `$ARGUMENTS` convention is unchanged in the prompts, and `instruction-authoring` keeps it. A dispatched worker reads the project tree's `AGENTS.md` and `.agents/skills/` today; the later transport adds the harness roots.

## 2026-11-01 -- A cell declares no reachable rows; a reference resolves in the path space its reader holds

**Decision:** The `reachable` key leaves the manifest, and with it the clause of the 2026-10-05 entry below that a cell "declares ... plus the reachable rows it adds to the session environment". A cell declares its source folders, its runtime path, its loader, and the provider it belongs to, and nothing else.

What a file may reference is not a property of the cell. It is decided by the path space the citing document is read in, which is a property of the root: a file that ships resolves a reference at its image path, and a file read from the working tree resolves it in the repository. Both are already declared, so the manifest holds one statement per root rather than a grant per surface.

*Corrected 2026-11-28:* the path space is a **set**. A root with several destinations gives its files one context per destination, and a reference must resolve in every one. The decision that a cell declares no reachable rows stands, and the entry above carries the correction.

**Rationale:** The key was measured against the files it governed, in both directions. Six of the ten rows restated a root the manifest already declares - the image's own destinations and the provisioning template - and the cells granting them named none of those paths in any file. The rows that remained pointed at repository folders a cell's files name only incidentally: every cell's files point across `docs/`, `scripts/`, `tests/`, `devlog/` and `.agents/`, so a complete grant set per cell would be eight near-identical lists. The link gate already read the rows this way: it built the set of image prefixes a cell may reach from every cell's runtime path and every session row, then added the cell's own rows, so the rows could only ever forbid a path the session does not contain.

The documented model had already dropped it. The prompt-authoring convention states that reach and delivery are axes of a root rather than of a document, and the reference rule it carries is the one applied here.

**Rejected alternatives:**

- *Keep the key and fill in the measured folders* -- the eight lists would repeat `docs/`, `scripts/`, `tests/` and `devlog/` per cell, and a new cross-cutting reference would mean editing every cell. That is the repetition the 2026-10-05 entry removed from the per-folder files, one level up.
- *Keep the key and delete only the rows naming an already-declared root* -- the remainder in the measured corpus was empty: no cell names a repository folder exclusively, so the key survives holding nothing.
- *Keep the rows as prose in each cell* -- a grant written in prose is not checked, and the failure it would describe is silent.

**Edge cases / drivers:** A path outside both the image and the repository - an installed runtime, the host's own directories - is declared by the manifest section that creates its condition, `image` or `mounts`, and a file naming one is checked against that section rather than against a per-cell row. Retiring the key is one change to the declaration and to its readers; the reference rules themselves are unchanged.

## 2026-11-01 -- The host bind mounts are declared beside the surfaces they expose

**Decision:** The manifest gains a `mounts` section: one row per bind mount a provider's compose overlay declares, carrying the overlay's `source` and `target` verbatim and the tree the mount puts behind the surface. `scripts/check_container_layout.sh` holds the rows equal to the overlay in both directions, parsing `docker-compose.<provider>.yml` the way it parses the dockerfile.

**Rationale:** A mount decides which children of an instruction surface are operator state and which are the image's copy: a skill folder on the mount survives a rebuild, and the same folder off it is overwritten at every start. That fact lived only in the overlay, so a reader of the declaration could not tell the two apart, and nothing compared them. The overlay is a file in the tree, which retires the claim in the 2026-10-05 entry below that this container cannot read it.

**Rejected alternatives:**

- *Generate the overlay's volumes block from the manifest* -- docker compose merges the overlay itself, and generating would change the build path for a declaration that only has to be readable and checked.
- *Normalise the target to `$AGENT_HOME` in the rows* -- the check would then compare a derived value with a literal, and a target edited in one place only would still agree. The rows carry the overlay's text, and a reader who needs the variable reads the `env` row.
- *Declare the mounts in the surface's own cell* -- a mount's target is already the cell's runtime path, so a row there would restate the cell and the comparison would have nothing to compare.

**Edge cases / drivers:** `{{PROVIDER_NAME}}` is a template the compose generation substitutes, so a row carries it as written and the comparison stays literal. A provider that mounts nothing declares no rows, and an overlay item with no row is a finding that names that provider's file.

## 2026-10-17 -- A surface read from the project tree is declared and named by the provider's settings record

**Decision:** A cell's runtime path may sit inside a `session` row. That declares a surface the project tree carries: no image row sends it anywhere, and the provider named on the cell must name the path in its settings record's `prompts` key. The gate holds the two equal, and a cell the record does not name is a finding.

`.agents/prompts/` is the first such cell. The pi settings record reads `"prompts": ["/home/agentuser/sandbox/.agents/prompts"]`, so the repository's own prompt files are invocable commands in a session in this project.

**Rationale:** pi discovers `.agents/skills/` by walking from the working directory to the git root, and has no equivalent rule for prompts. The surface therefore needs both a declaration and a carrier, and the two must be checked against each other: without the carry the surface is declared and never loaded, and nothing reports the loss. The settings record is the carrier because pi skips a missing path in that key silently, and because the value is the project mount the `session` rows already declare, so the declaration stays the single source.

**Rejected alternatives:**

- *A relative `prompts` value in the settings record* -- a user setting's resource path resolves from the agent directory, so `.agents/prompts` resolves to `$AGENT_HOME/agent/.agents/prompts` and loads nothing. The route was tried and reverted twice, in `20261015-02`.
- *A `--prompt-template` flag on the provider's launch command* -- the path can then be relative to the working directory, but pi records an error diagnostic for the flag's path when it is absent (`resource-loader.js`: `Prompt template path does not exist`), and the interactive UI renders it as a prompt conflict at session start in every project without the folder. The flag also loads only when the session starts at the mount root.
- *A project `.pi/settings.json`* -- it requires un-ignoring `.pi/`, which is operator-owned state and never committed, and `20261015-02` rejected it.
- *A `.agents` directory as a pi package* -- a package root does contribute `prompts/` beside `skills/`, but the entry still has to name an absolute path from the agent directory, and it re-adds the skill root pi already discovers.
- *Shipping the folder into the image* -- the files are the repository's own, and an image copy would give every project's session commands written for this one.

**Edge cases / drivers:** The absolute value names the mount, which every provider image sets to `/home/agentuser/sandbox`; a project tree mounted elsewhere would need the value changed with the mount. `none` still means no runtime path at all; the project-tree form is for a surface the session loads, which `none` does not describe. A missing settings record is reported once, as a missing record, rather than also as a cell it does not name.

## 2026-10-16 -- A runtime's surface is generated from the declaration, never restated by hand

**Decision:** Each runtime's native surface is generated from the manifest by one reader, and the generated surface is a checked artifact. `src/build/opencode-config.mjs` is OpenCode's reader. It emits four keys: `instructions` carries the ambient `AGENTS.md` files, `skills.paths` carries the cells whose source folder is a skill root, `command` carries one entry per prompt file under the prompt cells, and `references` carries the ambient directories worth advertising. A cell tagged with a provider reaches that provider only, so a cell tagged `provider: pi` reaches pi and no other runtime.

The prompt argument placeholder is `$ARGUMENTS`. pi accepts `$@` and `$ARGUMENTS`, OpenCode accepts `$ARGUMENTS` only, and one form serves both runtimes from one file.

Three properties make the generated surface trustworthy. `OPENCODE_CONFIG` is the seam, and OpenCode loads it as one local-scope config among the scopes it already merges, so the generated file is an additional config rather than the whole one. OpenCode rejects an unknown top-level key and refuses to start on an invalid config, so the emitted file names `$schema` and a check validates the output. And the generator is the only writer for the keys it owns, so a surface added to the manifest cannot fail to travel without the check failing.

**Rationale:** A hand-authored surface restates the declaration, and the comparison between the two exists only because of the repetition. That is the failure this declaration was written to prevent, and it had already happened in the generated case: the reader was written, tested, and invoked by nothing, so the surfaces it derives reached no runtime and no check reported it. A generated surface cannot drift from the declaration, and a check that validates the output catches the case where it stops matching.

This also retires a claim in the section below. That section reads "only pi's record is checked, because only pi declares its roots in one; the other providers' loader claims remain prose." OpenCode's loader claim is no longer prose: it is generated and checked.

**Rejected alternatives:**

- *A hand-authored `opencode.json`, managed the way pi's seed config is* -- it writes the same roots a second time with no gate between the two, and the failure is silent: a surface added to the manifest would simply not reach OpenCode.
- *The prompt roots as `references` only* -- a reference offers an alias in `@` autocomplete and a described directory, which is discovery. It does not make a prompt invocable, and invocation is the parity pi's prompt root already provides. The prompt cells are emitted as commands, and `references` carries the directories that are discovered rather than invoked.
- *One `<name>.md` file per command in a command directory* -- the inline `command` key takes `description` and `template` directly, so the generator emits entries without writing a second tree of prompt files.
- *Rewrite `$@` to `$ARGUMENTS` in the generator* -- it leaves two spellings in the repository and one of them is only ever correct after a transform. Unifying the files is the smaller lasting change.

**Edge cases / drivers:** A `references` entry is advertised to the agent only when it carries a `description`, so a reference without one is an alias in autocomplete and nothing more. `hidden: true` keeps an entry out of autocomplete while leaving it reachable, which is the form for a directory the agent should read but the operator need not browse. A prompt file that uses a shell-style default such as `${@:-default}` has no OpenCode equivalent, and the tree carries none today; a future one would need the placeholder mapped per runtime rather than unified.

## 2026-10-05 -- The instruction surfaces are declared once, in the container interface manifest

**Decision:** The instruction surfaces are declared as data. `src/build/container-interface.json` carries two sections for them: `session`, the twelve paths a session reads whatever surface it is reading from, and `cells`, one row per instruction surface. A cell declares its source folders, its runtime path, its loader, and optionally the provider it belongs to, plus the reachable rows it adds to the session environment. A cell may add none.

The model is scope crossed with loader. The scope is the runtime path form. An `/opt/` path ships in every provider image and is loaded by the running provider's config listing it as a prompt or skill root. A `$AGENT_HOME/` path ships in one provider's image and is loaded by that provider from its config home. A `none` path ships nowhere, is loaded only by a reference that names it, and is read from the repository.

Three rules follow, and each is checked against the manifest rather than against prose. A cell's folder set is derived, not trusted: the `/opt` set is the `image` rows that land there, the `$AGENT_HOME` set is the provision template's source with the home prefix removed, and a `none` cell declares a folder no `COPY` line sends anywhere. Every destination in the agent tree is a cell or the provision template, so a `COPY` line into an instruction root with no declaration fails. A surface with no runtime path names no image path anywhere in its row, and a surface that belongs to no provider names no provider in its loader.

The per-folder `CONTEXT.md` files are retired. A surface is declared in the manifest, the model is stated here, and how to declare one is in [`instruction-surface-conventions.md`](../development/instruction-surface-conventions.md).

A check earns its place when the failure it catches is silent and arrives late. A record that describes a container layout which has changed fails that test: it is found months later, in a sweep, and it is the failure this declaration exists to prevent. An image path written into a surface that ships nowhere fails the opposite way: it breaks in front of a reader the first time that surface runs. So the declaration is checked and the content of a surface is not. The whitelist-and-blacklist scan over surface files stays unbuilt, on the outgoing-link and file-path gate row, until a consumer or a violation justifies its engine.

**Rationale:** Five `CONTEXT.md` files declared five runtime paths in 210 lines, and 59 of those lines were one twelve-row reachable set written out again per file. A gate compared the copies against each other, so the comparison existed only because of the repetition. Declaring the set once removes the repetition and the check together, and it makes a new surface one manifest row instead of a file in an exact shape -- which is what the fourth scope, the repository's own skills, otherwise costs.

The reading was already declared, in a different form. `src/build/docker-compose.yml` carries the `x-workspace` path table, which is the same statement as prose, so `src/build/` is the home this declaration belongs in rather than `scripts/lint/`, which holds rules.

The derivation also closed a defect the prose form could not. The pi skills row declared its runtime path as `$AGENT_HOME/skills/` while the parenthetical beside it read `/home/agentuser/.pi/agent/skills/`. The overlay confirms the parenthetical: the directory is `$AGENT_HOME/agent/skills/`. The old gate checked only that a copied parent existed, so a wrong suffix passed. Deriving the folder from the provision row makes the suffix part of the check.

**Rejected alternatives:**

- *Keep the per-folder files and their drift comparison* -- the repetition is the reason the comparison exists; removing one removes both, and five files must still be written for a fifth surface.
- *Derive the cell list from a hard-coded folder list in the gate* -- that is what the retired gate did, and it makes the declaration a second source rather than the only one.
- *Build the whitelist-and-blacklist scan over surface files now* -- intent failure. The path half is decidable but the failure is loud and immediate, and hand verification of the three candidate skills found no violation; the provider-marker half is an open set, so a blacklist buys a tripwire at the cost of an engine and a maintained list.

**Edge cases / drivers:** The session rows are the container's environment rather than any surface's property, which is why a cell may claim none and why a project-scope surface no longer asserts a container layout it must not depend on. No cell uses `none` today: the repository's own skills were the only occupant, and they moved into the module that owns them. The `mount` layer stays out of the manifest: the compose files declare it host-side, and this container cannot read them. A provider's settings record is the truth for an `/opt` path being loadable, and it enables a root either by naming it or by naming a package whose conventional subdirectory it is, which is how a module's payload is enabled by one entry. Only pi's record is checked, because only pi declares its roots in one; the other providers' loader claims remain prose.
