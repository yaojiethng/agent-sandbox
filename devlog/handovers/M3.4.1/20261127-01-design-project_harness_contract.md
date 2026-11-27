---
date: 2026-11-27
milestone: M3.4.1 - The container execution model and the controlled vocabulary
type: Design
status: Closed
---

# Handover - The project-harness contract states both directions

## Objective

State the project-harness contract as one contract with two directions, its element list with a trust class and an authority for each, a reference document that carries the model, and the bijection gate that holds the element list to the security grant set.

## Scope

Targets the M3.4.7 row `The project-harness contract states both directions`, the first prefactor the trust posture and the declaration interface depend on. The iteration states the contract and validates it; it changes no runtime behaviour and delivers no declaration reader.

In scope: the ADR, the reference document that states the model, the element declaration and the gate that joins it to the security grant set, and the minimum security.md grant set stated in the same terms.

Out of scope, with reasons: the threat-model section for project-supplied build, mounts and services (M3.4.4's trust posture); the declaration interface reader (the M3.4.7 row below this one); every live run (the sample project is M3.4.5's); and the harness writes the contract retires, which are delivery work under M3.4.3 and M3.4.7.

## Acceptance criteria

Not yet defined.

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| The contract's term is the **mounted project**, with agent-sandbox as one mounted project when dogfooded. | "Project" alone slides back to agent-sandbox, because that is the repository in front of the reader. The mounted project names the repository the session works on. | this record; the reference when written |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| M3.3.6, M3.4.1 and M3.5.3 read `In progress` and carry no `**Acceptance criteria:**` block, which the `task-list` convention requires of the active sub-milestone. | record | A reader cannot tell what closes those sub-milestones. | Reported; the block is substantive and belongs to each sub-milestone, not this iteration. |
| M3.4.7's `The convention separates the host contract from project style` row says it was "moved from M3.7.2 to M3.4.3 on operator direction, 2026-11-16" while the row sits under M3.4.7; the 2026-11-25 re-cut moved it. | record | The row's own history names the wrong home. | Fixed in this iteration's roadmap maintenance; the row now names the re-cut. |
| T8 rows name positions in another file (`row 30`, `row 116`, `Row 12`, `rows 37, 81, 198`, `rows 41 to 48`, `row 54`, `row 226`) with no owner in the row. | record | The position moves with every edit above it, so a reader cannot resolve it. | Reported; T8 is not this iteration's surface and the referents are not in the row. |
| M3.4.6's `The image build path` row bundles `snapshot.sh` being unused, the dropped UID/GID preflight and the `REBUILD` cache miss. | record | One fix can close the row while the other two survive. | Reported; splitting is a roadmap decision. |
| The T4 handover `20261124-04` links `devlog/handovers/archive/20260919-15-...`, and the archive folder was retired. | record | A closed record's pointer does not resolve; the closed-record exemption leaves it ungated. | Reported; a closed record's pointer is part of the record. |
| Six feature branches carry commits absent from the current branch, and `feat/M_3-orchestration` is fully contained in it. | record | A branch deletion without a check would lose the unique commits, or the branches accumulate. | Reported; no deletion is safe without the operator's call. |
| The testing and in-container harness legs were settled during this design session and belong to a row not yet cut: project tests construct the harness from the tree, and the loaded set points straight at the mounted worktree. | design | The decisions are lost if the big-cut plan does not carry them. | The big-cut plan, not this iteration. |
| The iteration stopped before delivery and became the project-boundary plan. The three contract terms and the case register carry into it. | design | The contract's ownership terms are the plan's input and must not be lost. | The plan handover; the discussion record `20261112-design-open-m3_4_project_harness_contract_and_prefactors.md`. |
