---
date: 2026-11-28
milestone: M3.3.8 - The reference and reach layer
type: Documentation
status: Closed
---

# Handover - One owner for the reach axis, and each projection cites it

## Objective

Close the axis row by making the taxonomy the sole owner of reach and giving each of its three projections a citation and a check.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| One document owns the axis | `docs/reference/documentation_taxonomy.md` `## Reach` is the only statement of what reach is | Agent [x] |
| The layer split cites it and is checked | each `AGENTS.md` path table names `## Reach`; `scripts/check_instruction_surfaces.sh` holds the tables to the session rows | Agent [x] |
| The shipped-file rule cites it and is checked | `linking` `## Where the link is read` cites `## Reach`; `scripts/check_reach.sh` clean | Agent [x] |
| The `## Delivery` section cites it and is checked | `instruction-surface-conventions.md:63`; `scripts/check_container_layout.sh` | Agent [x] |
| The citation is not a false pass | a broken target in the provider layer's link reported as `missing-target`, and the restore returned the gate to clean | Agent [x] |
| The tree still gates | `bash scripts/lint.sh` clean across 30 gates, `bash scripts/run_tests.sh` 1769 passed | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| D1. The two layer sections carry a reach pointer, rather than the conventions doc carrying it alone | The reader of a path table is the agent that will act on it, and the row's condition is that the projection cites its owner. The pointer is one sentence beside the table, and the layer still names its paths and stops. | both `AGENTS.md` layers |
| D2. The provider layer links `/opt/sandbox/docs/reference/`, the project layer `docs/reference/` | Each link resolves in the context its file is read in: the provider layer is read at the image path, the project layer from the worktree. A shared relative form would resolve in neither. | the reach gate's contexts |
| D3. `## Delivery` cites the axis and keeps its own judgement | "Reach is a property of the reader, not of the subject" is why this document describes shipping and is itself repository-only. The clause stays; a second clause now names where the axis is stated. | `instruction-surface-conventions.md:63` |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| The provider layer's link is absolute, and the gate resolves it against the roots its reader holds, not against the tree | design | correct here, and the negative test proves the gate reads the file rather than skipping it | none; recorded as D2 |
| The row's "read by hand" clause was already false when written | record | the row claimed two projections had no check, while `check_instruction_surfaces.sh` held the layer split from the milestone's start | closed by this row, whose text now names each check |

## Completed

| File | Change |
|---|---|
| [`AGENTS.md`](../../../AGENTS.md) | `## Working Directories` names the axis and the gate that holds the tables |
| [`src/reasoning/agent-runtime/pi/config/agent/AGENTS.md`](../../../src/reasoning/agent-runtime/pi/config/agent/AGENTS.md) | `## Container Resources` names the axis and the same gate |
| [`.agents/skills/linking/SKILL.md`](../../../.agents/skills/linking/SKILL.md) | `## Where the link is read` cites `## Reach` for the axis and keeps only what a link owes |
| [`docs/development/instruction-surface-conventions.md`](../../../docs/development/instruction-surface-conventions.md) | `## Delivery` cites the axis and keeps its own judgement |
| [`devlog/roadmap.md`](../../../devlog/roadmap.md) | the axis row closed, naming each projection and the check that holds it |
