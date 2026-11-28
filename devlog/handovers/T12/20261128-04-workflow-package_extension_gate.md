---
date: 2026-11-28
milestone: T12 - Pi Dependency and Extension Upkeep
type: Workflow
status: Closed
---

# Handover - Load the extensions as a pi package

## Objective

Replace the copied extension-name lists and the proposed standalone manifest with one pi package declaration, and make the load, packed-package and image gates hold that declaration to what pi actually loads.

## Scope

- Move `model-failover`, `session-title` and `task-queue` under `config/agent/extensions/pi-extensions/extensions/`.
- Add the package manifest at `config/agent/extensions/pi-extensions/package.json`.
- Add `src/libs/pi_extension_gate.mjs`, `tests/test_pi_extensions.sh` and `tests/test_pi_extensions_package.sh`.
- Update the fresh-install knowledge test, the provider image, the acceptance skill and every source-path reference.
- Remove `tests/libs/pi_extension_load.mjs`.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The package declares the shipped extensions in `pi.extensions`; pi loads all of them. | `bash tests/test_pi_extensions.sh` | Agent: `8 passed, 0 failed` |
| The gate rejects a throwing extension, a missing declared path, an unlisted extension, an unpackaged directory, an empty manifest, a duplicate path and a path outside the package. | the same wrapper, one unit per case | Agent: `8 passed, 0 failed` |
| The packed package installs and loads in an isolated home. | `bash tests/test_pi_extensions_package.sh` | Agent: `1 passed, 0 failed`; 3 extensions, pi 1.7.0 |
| The pinned registry lock loads the package and starts an RPC session. | `bash tests/knowledge/knowledge_pi_extensions_fresh_install.sh` | Agent: `1 passed, 0 failed`; pi 1.7.0 |
| The full suite is green. | `bash scripts/run_tests.sh` | Agent: `1768 tests across 133 files, 0 failed, 0 skipped` |
| The lint umbrella is clean. | `bash scripts/lint.sh` | Agent: clean across 31 gates |
| The image gate runs the package against the pinned pi. | the `RUN` after the config `COPY` in `provider.dockerfile` | Agent: simulated clean against pi 1.7.0; real `docker build` not available here |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| The pi package manifest is the single declaration; no separate `extensions.json`. | Pi and the gate read the same `pi.extensions` list; the previous names were copied into three files. | the package manifest; the acceptance skill |
| The gate compares declared, present and loaded paths. | Pi silently ignores a declared path that names nothing; the package test alone does not catch it. | `src/libs/pi_extension_gate.mjs` |
| The packed-package test is a unit test. | `npm pack` and a local tarball install need no registry or network; the test proves the shipped file set, not only the source tree. | `tests/test_pi_extensions_package.sh` |
| The image gate sits after the config `COPY`; there is no startup gate. | The copied package and the pinned pi first coexist at that build step. A startup check runs after acceptance and can fail on a user extension. | `provider.dockerfile` |
| The gate lives in `src/libs`. | `.dockerignore` excludes `tests/` and `scripts/`; the existing `COPY src/libs/` carries the gate into the image with no new declaration. | `src/libs/pi_extension_gate.mjs`; `.dockerignore` |
| The extensions stay out of the pi runtime registry. | They import only host-provided packages and declare them as peers; a `file:` dependency in `src/reasoning/registry/pi/` would couple the config template to the runtime lock for no dependency gain. | this record |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| The old helper carried a second load contract and the two tests carried their own name lists. | duplicate | A new extension or a renamed path could drift from the gate. | replaced by the package manifest and `src/libs/pi_extension_gate.mjs` |
| `knowledge_pi_extensions_fresh_install.sh` still set `MODEL_REFRESH_CACHE` after the extension was retired. | stale carrier | A retired configuration variable remained in the knowledge test. | removed in this change |
| The provider image gate is simulated, not built, in this container. | verification gap | The local command matches the Dockerfile `RUN`, but the real `docker build` remains unproven here. | host build on release; recorded here |

## Completed

The package manifest declares the three extensions; the load gate holds the declaration to the loaded set; the packed-package test proves the tarball; the fresh-install test proves the pin; the provider image runs the same gate; the old name lists and helper are gone.
