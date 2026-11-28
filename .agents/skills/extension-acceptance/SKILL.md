---
name: extension-acceptance
description: "agent-sandbox's extension acceptance gate - the triggered load, packed-package, name-surface, fresh-install, image and behavior evidence a pi extension change must pass before acceptance. Use when adding or changing an extension under src/reasoning/agent-runtime/pi/config/agent/extensions/pi-extensions/, or when bumping pi."
---

# extension-acceptance

An extension change is accepted on evidence. Which evidence it owes depends on what changed, not on how large the edit looks. This skill states the evidence for the package at `src/reasoning/agent-runtime/pi/config/agent/extensions/pi-extensions/` and the extensions its `package.json` declares under `pi.extensions`.

## Project conventions

Read each convention below at `.agents/skills/<name>/SKILL.md`; if one is missing or holds the seeded stub, skip the arm that reads it and report the skipped arm. Raise only a convention the procedure cannot run without.

- `testing`, `pi-bump`, `work-log`

## When to use

Use it for a change under `src/reasoning/agent-runtime/pi/config/agent/extensions/pi-extensions/`, a new extension package, or the extension arm of a pi bump. [`pi-bump`](../pi-bump/SKILL.md) owns the pin move; this skill owns what must hold before the change is accepted. A test's placement and quality are [`testing`](../testing/SKILL.md)'s.

## Which checks a change owes

| Trigger | Required evidence |
|---|---|
| Every change under the package | `make test`: the load gate, the packed-package test and the changed extension suite |
| A named import from pi or pi-ai is added or removed | Name surface |
| `pi.extensions`, a `peerDependencies` entry or the pi pin changes | Name surface and fresh install |
| A release or provider image build | Image gate; fresh install when no fresh result exists for this pin |
| A change reaches a real-process seam | The extension's knowledge test |

A release is the host provider image build, the first point the pinned pi and the copied config coexist. `make test` runs the load and packed-package gates; run either alone to isolate a failure.

The table covers checks. A change under an extension also names the assumption rows in its `README.md` that it touches; a pi bump walks every row through [`pi-bump`](../pi-bump/SKILL.md).

## Commands

| Evidence | Command | Clean means |
|---|---|---|
| Full suite | `make test` | `SUITE PASSED`; 0 failed |
| Load gate | `bash tests/test_pi_extensions.sh` | `failed 0`; the package manifest and the loaded set agree |
| Packed package | `bash tests/test_pi_extensions_package.sh` | `failed 0`; the packed package installs and loads |
| Name surface | `node scripts/lint/pi-extension-compat.mjs --target "$(node -p "require('./src/reasoning/registry/pi/package.json').dependencies['@earendil-works/pi-coding-agent']")"` | `Pi extension compat: clean against ...` |
| Fresh pinned install | `bash tests/knowledge/knowledge_pi_extensions_fresh_install.sh` | `1 passed, 0 failed`; the pinned version, the package and an RPC `get_state` |
| Image gate | the provider image build | the build succeeds; the gate after the config `COPY` loads the package against the pinned pi |

| Extension | Suite wrapper | Real-process knowledge test |
|---|---|---|
| `model-failover` | `bash tests/test_model_failover.sh` | `tests/extensions/pi/model-failover/knowledge/` |
| `session-title` | `bash tests/test_session_title.sh` | none |
| `task-queue` | `bash tests/test_taskq.sh` | none |

## Run

1. Name the trigger rows that apply.
2. Run their commands.
3. Record each command and its clean result in the handover's acceptance-criteria table or a finding.
4. A check that cannot run is a skip, not a pass. Name the missing prerequisite and keep the gap visible.

Done when every trigger row has a result and every skipped row names its prerequisite.

## What clean does not mean

No single check covers the whole contract. The load and packed-package gates prove the declaration and the tarball against the installed pi. The name surface proves the names exist in the pin, not their signatures. The fresh install proves the lock installs, the pinned version starts and an RPC session opens. The image gate proves the package loads against the image's pi. None proves pi-core behavior, model output, provider health or a live catalog.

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
| The change is only a pin move | `pi-bump` owns the steps; this skill's pin and release rows apply |

## Handoff

After the checks, [`pi-bump`](../pi-bump/SKILL.md) continues a bump, the [`testing`](../testing/SKILL.md) convention decides a new test's home, and the pre-close step in [`iter.md`](../../../workflow/coding-agent/prompts/iter.md) presents the evidence before release.
