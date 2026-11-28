---
date: 2026-11-28
milestone: T12 - Pi Dependency and Extension Upkeep
type: Workflow
status: Closed
---

# Handover - Correct the pi-bump pin path

## Objective

Point `pi-bump` at the frozen registry lock that the image installs, and replace the Dockerfile version assertion that reads a line the Dockerfile no longer carries.

## Scope

`.agents/skills/pi-bump/SKILL.md`: the files table, step 5, the step 6 version assertion and the notes. No pin move and no code change.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The files table names the registry manifest, its lock, `pins.json` and `settings.json`, and states that `runtimes.dockerfile` carries no pi version. | read the table | Agent [x] |
| Step 5 edits the registry manifest, regenerates the lock, updates the `npm:pi` pin and then `lastChangelogVersion`. | read step 5 | Agent [x] |
| The version assertion compares the manifest, the lock entry and the settings record. | run the assertion block | Agent [x] |
| The notes describe `npm ci` from the registry lock and the lockfile as the install. | read the notes | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| The registry manifest and lock are the pin; the Dockerfile is only the install recipe. | The image copies `src/reasoning/registry/pi/` and runs `npm ci`, so a Dockerfile version edit changes nothing and the old assertion reads an empty string. | the skill; `src/reasoning/runtimes.dockerfile` |
| `scripts/check_pins.sh --bump --remote --write` refreshes integrity and its diff is reviewed. | The command records every registry input that moved, so an unrelated row can enter unless the bump reads the diff. | the skill |
| No roadmap row. | A single-edit record defect is corrected in place and named in this handover. | the `task-list` convention |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| The skill's files table and step 5 named `src/reasoning/runtimes.dockerfile`; that file has no pi version, and the step 6 assertion returned an empty pin. | defect (record) | a bump would edit a nonexistent line and fail its own version check | this record; `.agents/skills/pi-bump/SKILL.md` |

## Completed

The skill now names `src/reasoning/registry/pi/package.json`, its lock, `src/build/pins.json` and `settings.json`; step 5 regenerates the lock and refreshes the pin; the assertion reads all three versions; the notes state that `npm ci` installs the registry lock.
