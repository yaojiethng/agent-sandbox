---
name: extension-acceptance
description: "agent-sandbox's extension acceptance gate - the load, packed-package, name-surface, fresh-install, image and behavior evidence a pi extension change must pass before acceptance. Use when adding or changing an extension under src/reasoning/agent-runtime/pi/config/agent/extensions/pi-extensions/, or when bumping pi."
---

# extension-acceptance

An extension change is accepted on evidence, not on a successful import. This skill states the evidence for the package at `src/reasoning/agent-runtime/pi/config/agent/extensions/pi-extensions/` and the extensions its `package.json` declares under `pi.extensions`.

## Project conventions

Read each convention below at `.agents/skills/<name>/SKILL.md`; if one is missing or holds the seeded stub, skip the arm that reads it and report the skipped arm. Raise only a convention the procedure cannot run without.

- `testing`, `pi-bump`, `work-log`

## When to use

Use it for a change under `src/reasoning/agent-runtime/pi/config/agent/extensions/pi-extensions/`, a new extension package, or the extension arm of a pi bump. [`pi-bump`](../pi-bump/SKILL.md) owns the pin move; this skill owns what must hold before the change is accepted. A test's placement and quality are [`testing`](../testing/SKILL.md)'s.

## Evidence

Every change carries the load, packed-package, name-surface and fresh-install rows. A behavior change carries its own suite, and a seam that needs a real process carries its knowledge test. A pi bump also walks each extension's assumption rows first.

| Evidence | Command | Clean means |
|---|---|---|
| Load gate | `bash tests/test_pi_extensions.sh` | `failed 0`; the package manifest and the loaded set agree |
| Packed package | `bash tests/test_pi_extensions_package.sh` | `failed 0`; the packed package installs and loads |
| Name surface | `node scripts/lint/pi-extension-compat.mjs --target "$(node -p "require('./src/reasoning/registry/pi/package.json').dependencies['@earendil-works/pi-coding-agent']")"` | `Pi extension compat: clean against ...` |
| Fresh pinned install | `bash tests/knowledge/knowledge_pi_extensions_fresh_install.sh` | `1 passed, 0 failed`; the pinned version, the package and an RPC `get_state` |
| Image gate | the provider image build | the build succeeds; the gate after the config `COPY` loads the package against the pinned pi |
| Extension suite | the wrapper for the changed extension | `failed 0` |

| Extension | Suite wrapper | Real-process knowledge test |
|---|---|---|
| `model-failover` | `bash tests/test_model_failover.sh` | `tests/extensions/pi/model-failover/knowledge/` |
| `session-title` | `bash tests/test_session_title.sh` | none |
| `task-queue` | `bash tests/test_taskq.sh` | none |

## Steps

1. **Read the extension's assumption record.** Its `README.md` names what it assumes about pi and the code that would falsify each row. Name the rows this change touches; a bump walks every row through [`pi-bump`](../pi-bump/SKILL.md).
   - Done when the touched rows, or `none`, are stated.
2. **Run the load gate.** It reads `pi.extensions` from the package manifest, loads the package through pi's real resource loader, and holds the declared, present and loaded sets equal. It injects a throwing extension and a set of manifest mutations as controls.
   - Done when the wrapper prints `failed 0` and its final message names the declared extension count.
3. **Run the packed-package test.** It runs `npm pack`, installs the tarball into a clean prefix, copies the installed package into a clean agent home, and loads it.
   - Done when the wrapper prints `failed 0`; a file missing from the tarball fails here.
4. **Run the name-surface probe.** It reads every named import from the extension sources and checks it against the pinned package.
   - Done when it prints `clean`; a missing name is a defect in the extension or a decision for the bump, never a warning to accept.
5. **Run the fresh-install probe.** It installs the registry lock in a clean directory, seeds the agent template, loads the package and starts one RPC session with no model call.
   - Done when it prints `1 passed, 0 failed` and the pinned version.
6. **Run the changed extension's suite.** Use the wrapper in the table above. Run its real-process knowledge test when the change reaches a seam the unit suite cannot: a `session_start` handler, a TUI branch, a provider request.
   - Done when the suite is green; a knowledge test that cannot run states its missing prerequisite, and the handover records the skip with its reason.
7. **Build the provider image.** The `RUN` after the config `COPY` in `src/reasoning/agent-runtime/pi/provider.dockerfile` loads the package against `/opt/npm/pi`.
   - Done when the build succeeds; a failed load fails the image build.
8. **Record the evidence.** Put each command and its clean result in the handover's acceptance-criteria table or a finding. A check with no result is not evidence.
   - Done when a reader can rerun each command from the record.

## What clean does not mean

The gate proves the declared package loads, the imported names exist, the pinned artifact carries the package, and a session starts. It does not prove pi-core behavior, model output, provider health or a live catalog. Those belong to the extension's behavior tests, its knowledge tests, and the pi upstream reports.

Package registration is not a test. Pi warns and continues when a package fails to install or an extension fails to load. The packed-package test and the image gate are what make a broken package fail before acceptance.

## Failure modes

| Failure | Response |
|---|---|
| The load gate names a loader error | Fix the extension against the pin; do not accept with the error recorded as known |
| A `pi.extensions` path names nothing | Pi ignores it; fix the manifest path. The load gate names it. |
| The package has an extension directory it does not declare | Add the path to `pi.extensions`, or remove the directory; the load gate names it |
| A directory under `extensions/` has no package manifest | Move it into the package or remove it; the load gate names it |
| The packed package fails to install or load | Fix the package manifest or `files` set; a source-tree pass does not cover the tarball |
| The compat probe names a missing import | Fix the extension, or record a bump decision that moves the pin; an accepted extension does not import a name the pin lacks |
| The fresh install fails at `npm ci` | Fix the lock or the network before acceptance; a pin that will not install is not a pin |
| The image gate fails | Fix the package against the image's pinned pi; do not ship the image |
| A knowledge test cannot run | Record the missing prerequisite and keep the gap visible; do not call the seam verified |
| The change is only a pin move | `pi-bump` owns the steps; run this gate at its verify step |

## Handoff

After the gate, [`pi-bump`](../pi-bump/SKILL.md) continues a bump, the [`testing`](../testing/SKILL.md) convention decides a new test's home, and the pre-close step in [`iter.md`](../../../workflow/coding-agent/prompts/iter.md) presents the evidence before release.
