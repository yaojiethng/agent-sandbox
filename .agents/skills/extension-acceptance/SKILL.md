---
name: extension-acceptance
description: "agent-sandbox's extension acceptance gate - the load, name-surface, fresh-install and behavior evidence a pi extension change must pass before acceptance. Use when adding or changing an extension under src/reasoning/agent-runtime/pi/config/agent/extensions/, or when bumping pi."
---

# extension-acceptance

An extension change is accepted on evidence, not on a successful import. This skill states the evidence for the four shipped extensions: `model-failover`, `model-refresh`, `session-title` and `task-queue`.

## Project conventions

Read each convention below at `.agents/skills/<name>/SKILL.md`; if one is missing or holds the seeded stub, skip the arm that reads it and report the skipped arm. Raise only a convention the procedure cannot run without.

- `testing`, `pi-bump`, `work-log`

## When to use

Use it for a change under `src/reasoning/agent-runtime/pi/config/agent/extensions/`, a new extension, or the extension arm of a pi bump. [`pi-bump`](../pi-bump/SKILL.md) owns the pin move; this skill owns what must hold before the change is accepted. A test's placement and quality are [`testing`](../testing/SKILL.md)'s.

## Evidence

Every change carries the first three rows. A behavior change carries its own suite, and a seam that needs a real process carries its knowledge test. A pi bump also walks the extension's assumption rows first.

| Evidence | Command | Clean means |
|---|---|---|
| Load gate | `bash tests/test_pi_extensions.sh` | `2 passed, 0 failed`; no loader error; all four extension paths present |
| Name surface | `node scripts/lint/pi-extension-compat.mjs --target "$(node -p "require('./src/reasoning/registry/pi/package.json').dependencies['@earendil-works/pi-coding-agent']")"` | `Pi extension compat: clean against ...` |
| Fresh pinned install | `bash tests/knowledge/knowledge_pi_extensions_fresh_install.sh` | `1 passed, 0 failed`; the pinned version, four extensions and an RPC `get_state` |
| Extension suite | the wrapper for the changed extension | `failed 0` |

| Extension | Suite wrapper | Real-process knowledge test |
|---|---|---|
| `model-failover` | `bash tests/test_model_failover.sh` | `tests/extensions/pi/model-failover/knowledge/` |
| `model-refresh` | `bash tests/test_model_refresh.sh` | `tests/extensions/pi/model-refresh/knowledge/knowledge_model_refresh_real_load.sh` |
| `session-title` | `bash tests/test_session_title.sh` | none |
| `task-queue` | `bash tests/test_taskq.sh` | none |

## Steps

1. **Read the extension's assumption record.** Its `README.md` names what it assumes about pi and the code that would falsify each row. Name the rows this change touches; a bump walks every row through [`pi-bump`](../pi-bump/SKILL.md).
   - Done when the touched rows, or `none`, are stated.
2. **Run the load gate.** It loads each extension through pi's real resource loader, using the shared helper [`tests/libs/pi_extension_load.mjs`](../../../tests/libs/pi_extension_load.mjs), and injects a throwing extension as a control.
   - Done when the wrapper prints `2 passed, 0 failed`.
3. **Run the name-surface probe.** It reads every named import from the extension sources and checks it against the pinned package.
   - Done when it prints `clean`; a missing name is a defect in the extension or a decision for the bump, never a warning to accept.
4. **Run the fresh-install probe.** It installs the registry lock in a clean directory, seeds the agent template, loads the four extensions and starts one RPC session with no model call.
   - Done when it prints `1 passed, 0 failed` and the pinned version.
5. **Run the changed extension's suite.** Use the wrapper in the table above. Run its real-process knowledge test when the change reaches a seam the unit suite cannot: a `session_start` handler, a TUI branch, a provider request.
   - Done when the suite is green; a knowledge test that cannot run states its missing prerequisite, and the handover records the skip with its reason.
6. **Record the evidence.** Put each command and its clean result in the handover's acceptance-criteria table or a finding. A check with no result is not evidence.
   - Done when a reader can rerun each command from the record.

## What clean does not mean

The gate proves the modules load, the imported names exist, the pinned artifact carries them, and a session starts. It does not prove pi-core behavior, model output, provider health or a live catalog. Those belong to the extension's behavior tests, its knowledge tests, and the pi upstream reports.

## Failure modes

| Failure | Response |
|---|---|
| The load gate names a loader error | Fix the extension against the pin; do not accept with the error recorded as known |
| The compat probe names a missing import | Fix the extension, or record a bump decision that moves the pin; an accepted extension does not import a name the pin lacks |
| The fresh install fails at `npm ci` | Fix the lock or the network before acceptance; a pin that will not install is not a pin |
| A knowledge test cannot run | Record the missing prerequisite and keep the gap visible; do not call the seam verified |
| The change is only a pin move | `pi-bump` owns the steps; run this gate at its verify step |

## Handoff

After the gate, [`pi-bump`](../pi-bump/SKILL.md) continues a bump, the [`testing`](../testing/SKILL.md) convention decides a new test's home, and the pre-close step in [`iter.md`](../../../workflow/coding-agent/prompts/iter.md) presents the evidence before release.
