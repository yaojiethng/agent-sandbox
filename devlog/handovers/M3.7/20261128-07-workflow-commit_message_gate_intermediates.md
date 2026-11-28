---
date: 2026-11-28
milestone: M3.7 - Git boundary and repository state
type: Workflow
status: Closed
---

# Handover - The commit-message gate admits intermediate commits

## Objective

Make the `commit-msg` hook enforce the delivery message only, so an intermediate commit can carry a marker and the policy the guidance already states holds in a container.

## Scope

The project's message check, the hook that calls it, the guidance that states the delivery-versus-intermediate rule, the ADR that records the hook's scope, and their tests. The delivery format itself does not change: the active type set, the budgets and the grammar stay.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| A `wip:` commit lands through the entrypoint-seeded hook | `bash tests/test_commit_hook.sh` commits `wip:` and asserts success | Agent [x] |
| With `--allow-marker`, `wip:`, `fixup!` and `amend!` pass, and `squash!` is refused with the `fixup!` hint | `bash tests/test_commit_message_check.sh` | Agent [x] |
| The default refuses every marker and still admits `feat:` while refusing `impl:` and an over-budget subject | `bash tests/test_commit_message_check.sh` | Agent [x] |
| The guidance states the marker set, the full-subject rule and the mode once | `grep -rn "allow-marker\|intermediate marker" workflow/coding-agent/skills/git-discipline/SKILL.md workflow/coding-agent/prompts/commit.md` | Agent [x] |
| The ADR records the hook's delivery-only scope | `grep -n "intermediate" docs/adr/git_hooks.md` | Agent [x] |
| Every decision this iteration records is realized in the files | read D1-D4 against the files | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| D1. The marker set is `wip:`, `fixup!` and `amend!`; `squash!` is refused | `wip:` is the targetless checkpoint, `fixup!` folds a correction and discards its message, and `amend!` replaces a message; `squash!` concatenates the intermediate body into the delivery body and spends the 280-character budget | this record; `docs/adr/git_hooks.md` |
| D2. The marker carries the target's full subject | autosquash matches a target by subject prefix, and `fixup! add the parser` does not match `feat: add the parser`; `git commit --fixup=<sha>` writes the full subject | this record |
| D3. One check with an explicit mode: `--allow-marker` for the hook, the default strict for a delivery | one grammar serves both call sites, and the mode is stated where each call is made rather than inferred | this record |
| D4. `wip:` is retained for the targetless checkpoint | autosquash has no target to match without a delivery commit; growing the delivery commit from the start writes its message before the work is known, which is the false delivery surface the skill rejects | this record |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| The `commit-msg` hook runs the delivery check on every commit, so it refuses `wip:` and `fixup!` while `AGENTS.md`, `git-discipline`, `iteration_protocol.md`, `/iter`, `/wrapup` and the `git_commit_history_commons` ADR all state that an intermediate is free-form and only a delivery commit is gated | gate | an agent that obeys the guidance cannot commit; typing a non-delivery to pass the gate produces the typed intermediate the skill rejects | fixed here |
| `commit-msg` also fires on `git merge` and `git revert`, whose default subjects (`Merge branch ...`, `Revert "..."`) fail the grammar | gate | a merge or revert in a copy-delivery container is refused | `devlog/roadmap.md`, the merge/revert row under `M3.7` |
| The promotion check flips `M3.7` from `Not started` to `In progress`, so this record is assigned to an active milestone | record | the milestone leaves the shaped set while this iteration runs | this record |
| The roadmap-maintenance check is clean, and `M3.3.6`'s `Not started` summary row with landed rows is the operator-ruled state recorded by handover `20261128-06` | record | none for this iteration | this record |
| The parallel suite timed out `test_runner_contract.sh` at its 30s deadline; the file passes alone (11/11) and the serial suite passes 1773/1773 | test | the known load-dependent class the roadmap records under `M3.1.2`; this iteration's proof is the serial run | this record |

## Completed

| File | Change |
|---|---|
| [`scripts/check_commit_message.sh`](../../../scripts/check_commit_message.sh) | `--allow-marker`; the markers `wip:`, `fixup!` and `amend!`; `squash!` refused in both modes; the default case, scope and budget checks unchanged |
| [`.githooks/commit-msg`](../../../.githooks/commit-msg) | passes `--allow-marker` |
| [`workflow/coding-agent/skills/git-discipline/SKILL.md`](../../../workflow/coding-agent/skills/git-discipline/SKILL.md) | the three markers, the full-subject rule, the `squash!` refusal and the two modes |
| [`workflow/coding-agent/prompts/commit.md`](../../../workflow/coding-agent/prompts/commit.md) | the hook admits a marker; `/commit` runs the strict check on the delivery message |
| [`docs/adr/git_hooks.md`](../../../docs/adr/git_hooks.md) | the dated hook-scope entry |
| [`tests/test_commit_message_check.sh`](../../../tests/test_commit_message_check.sh) | the marker matrix under both modes |
| [`tests/test_commit_hook.sh`](../../../tests/test_commit_hook.sh), [`tests/test_git_hook.sh`](../../../tests/test_git_hook.sh) | a `wip:` commit lands through the hook |
| [`devlog/AGENT_FEEDBACK.md`](../../AGENT_FEEDBACK.md) | the `[A] 2026-11-28` entry |
| [`devlog/roadmap.md`](../../roadmap.md) | `M3.7` promoted, the landed row and the merge/revert follow-on |
| `devlog/handovers/M3.7/20261128-07-workflow-commit_message_gate_intermediates.md` | this record |
