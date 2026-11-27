---
date: 2026-11-27
milestone: M3.4 - Container Execution Model and Environment Ownership
type: Plan
status: Closed
---

# Handover - Plan the project boundary redesign

## Objective

Plan the project boundary redesign as one scoped piece of work: how the harness carries a foreign project's environment, command surface, identity and copies, and how agent-sandbox dogfoods itself without drift.

## Problem

The harness works well for agent-sandbox and breaks when it carries another project. The boundary is stated in several documents and enforced in none. The design session of 2026-11-27 recorded nine cases and four design inputs in the 2026-11-12 discussion record. In short: a harness quality policy runs in a foreign project's git; the image carries agent-sandbox's toolchain as if it were the project's; the harness assumes one flat repository on the way in and on the way out; a shipped instruction names a skill the project does not hold; the workflow conventions are agent-sandbox's shape; the installed instruction surface drifts from the repo; the host command surface is split across two contexts; the two-container split leaves the capability layer with only the volume and autosave while the project environment lands in the agent half.

## Scope

Confirmed: a plan session at milestone grain, home M3.4. It states the seam, the sequence and the prefactor rule; each row's doer chooses the method, and `/scope` cuts the sequence into iterations. Deliverables: the plan record, the M3.4 sequencing and the refiled rows, and the ADR entry. Out of scope: implementation, M4, and a duplicate of a fragment that already has an owner.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The plan record states the seam, the settled principles, the sequence, the prefactor rule and the parked requirements. | read `devlog/discussions/20261127-design-open-project_boundary_plan.md`. | Agent [x] |
| M3.4 carries the sequence and the prefactor rule in its sequencing paragraph, and the contract row sits under M3.4.1. | `sed -n '/^#### M3.4 /,/^#### M3.5/p' devlog/roadmap.md`; `grep -n 'The project-harness contract states both directions' devlog/roadmap.md` | Agent [x] |
| The one active leaf is M3.4.1, and the other leaf milestones read `Not started`. | the Milestone Summary table. | Agent [x] |
| The two-container ADR carries the dated seam entry. | `sed -n '/^## 2026-11-27/,/^## /p' docs/adr/agent_sandbox_two_container_separation.md` | Agent [x] |
| The record gates pass. | `check_handover_format.sh`, `check_record_lifecycle.sh`, `check_record_names.sh`, `check_record_citations.sh` | Agent [x] |
| The operator confirms the written plan. | the operator's reply. | Operator [x] |

## Decisions

None.

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| The contract iteration stopped before delivery and became this plan. Its three terms and its case register are the plan's input. | design | The contract's ownership terms must not be lost. | This plan; the discussion record `20261112-design-open-m3_4_project_harness_contract_and_prefactors.md`. |
| The testing leg and the in-container reload leg were settled during the design session: project tests construct the harness from the tree, and the loaded set points straight at the mounted worktree. | design | Both are inputs to the plan and have no roadmap row yet. | This plan. |
| The design session recorded two owner gaps: the installed-copy row is scoped to one file, and the sandbox-copy and layout question has no open row. | record | Without a home, the plan's cases would be orphaned. | This plan. |
| The `.pi` home split is recorded as a problem, not a solution: one directory serves the provider config, the session state and an install, and the obvious moves do not hold. | design | The implementing session needs the problem and the constraints, not a premature design. | This plan; the discussion record `20261112-design-open-m3_4_project_harness_contract_and_prefactors.md`. |
