# The project boundary plan

**Status:** open

## Context

The harness works for agent-sandbox and breaks when it carries a foreign project. The boundary is stated in several documents and enforced in none. The evidence is the case register in [`20261112-design-open-m3_4_project_harness_contract_and_prefactors.md`](20261112-design-open-m3_4_project_harness_contract_and_prefactors.md): eight cases and four inputs, recorded through 2026-11-27.

This record is the plan session of 2026-11-27. The work belongs to M3.4, whose objective already owns the container execution model and the environment. No new milestone is opened. The plan states the seam, the sequence and the prefactor rule; each row's doer chooses the method, and `/scope` cuts the sequence into iterations.

## The seam

The agent container carries agent-sandbox and its dependencies. The sandbox container carries the mounted project, its dev dependencies, the toolbox and the services. The project tree is one shared mount, and the agent reaches the sandbox through a surface.

The axis is **who declares the thing**, not where it runs. The agent's Node is the harness's; the project's Node is the sandbox's. Two versions on two sides is the rule working.

The **interface** - the client, the protocol and the policy - is agent-owned. The **sandbox exposes a surface**; its exact form is an implementation requirement. The interface does not ship with the project's sandbox. The helpers for seed, diff and autosave are one-shot harness operations, not a third side.

## The settled principles

- **The contract's three terms.** Hooks are project-declared; the harness carries only its runtime and capability dependencies; the mounted project is the unit.
- **The project declaration.** A devcontainer is a legitimate source for the project-to-harness half; the harness's grant set is separate and the contract stays format-agnostic.
- **The testing leg.** A project test that exercises the harness builds it from the project tree and runs in the sandbox, with the project's toolchain and no harness runtime copy. The result is the pair of worktree HEAD and sandbox environment.
- **The reload leg.** The loaded set points at the worktree; `/reload` stays operator-invoked; the `.pi` write is excluded from the diff; the provider `AGENTS.md` is assembled.
- **The identity set.** The image and the mounted project are the two authorities. A test is a pair of source and runtime. The installed config and skills, the test-install and the write-back are derived.

## The sequence

One active leaf milestone at a time, in dependency order:

| Order | Sub-milestone | Carries | Depends on |
|---|---|---|---|
| 1 | M3.4.1 - the model | The contract row, the seam, the surface model, the two-authority identity set | M3.4.2, complete |
| 2 | M3.4.7 - declaration and reload | The project declaration and its grant set, the declaration interface, the `.pi` home split, the reload leg | M3.4.1 |
| 3 | M3.4.3 - container definition and persistence | The agent and sandbox definitions, the container-harness contract, session identity, install layers, the seed path | M3.4.1, M3.4.7 |
| 4 | M3.4.6 - images | The agent and sandbox images, identity and naming, dependency locking, the lib inventory | M3.4.7, M3.4.3 |
| 5 | M3.4.4 - services and trust | The toolbox and services, the trust posture and grant set, the surface's trust boundary, the worker write capability | M3.4.1, M3.4.7, M3.4.3 |
| 6 | M3.4.5 - verification | The testing leg, the verification contract, project checks, the sample project, the self-contained install as the test-install | M3.4.3, M3.4.4, M3.4.6 |
| 7 | M3.4.8 - onboarding and command surface | Onboarding, the host command surface, the supported shapes | M3.4.3, M3.4.5, M3.4.6, M3.4.7 |
| 8 | M3.4 close | The changelog and the next milestone | All above |

The T rows this plan lifts into M3.4, so the milestone is self-contained:

| Row | Home |
|---|---|
| T4's `One definition per sandbox's invocations` | M3.4.8 |
| T4's `Self-contained install` | M3.4.5 |
| T9's sandbox command registry row | M3.4.1 |
| T7's seed path | M3.4.3 |
| T7's worker write capability | M3.4.4 |
| T10's operator-facing surface | M3.4.8 |

T12 stays in its track. The rest of T4, T7, T9 and T10 stays for its own turn.

## The prefactor rule

Every row lands in three stages: a **prefactor** that states the new structure beside the old and changes no runtime behaviour, a **delivery** that gives it one consumer, and a **switchover** that removes the old path and enforces the error. The switchover is one row at the end of M3.4, not a property spread through the others.

A prefactor is accepted on four obligations, as the 2026-11-12 record states: **preserved** (the suite is green and no existing test was edited), **load-bearing** (a gate fails when code bypasses the new structure), **sufficient** (one consumer proves the structure carries the next need), and **diff-scope** (no output, layout or CLI change, or the change is named).

## The active set and the dependency check

One leaf milestone is active; the rest read `Not started` until their turn. The parent M3.4 stays `In progress` while its children are unfinished.

The ordering is enforced, not read: a check holds one active leaf, and every `Depends on:` prerequisite `[x]`. The check belongs to the task-list mechanism or the gate upkeep; the plan files the requirement, and the rows above are its first subject.

## The parked requirements

| Requirement | Why it is parked | Where it lands |
|---|---|---|
| The surface mechanism - exec, SSH, a socket, a command endpoint | the exact way in needs an implementation-time study | M3.4.1 |
| The toolbox and hot-reload mechanism, and the trigger for a service without a watcher | needs requirements gathering | M3.4.4 |
| The project toolchain's placement and the sandbox image | follows the sandbox's base | M3.4.3 and M3.4.6 |
| The `.pi` home split | needs a design pass; the problem is recorded | M3.4.7 |
| The helper shape for seed, diff and autosave | follows the seam | M3.4.3 |

## The owner gaps

- **The installed-surface projection.** M3.1.2's installed-copy row is scoped to `AGENTS.md`; the 2026-11-20 feedback entry measures the skills and extensions drifting too. The row widens to the directory.
- **The `.pi` home split.** The problem - one directory serving the provider config, the session state and an install - has no row; M3.4.7 owns it.
- **The sandbox-copy and layout question.** The seam row owns it; the two-container ADR states the current split.

## Non-goals

- Implementation. This plan produces documents and rows.
- The M4 multi-agent surface.
- Duplicating a fragment that already has an owner.
- The exact way into the sandbox.

## References

- The case register: [`20261112-design-open-m3_4_project_harness_contract_and_prefactors.md`](20261112-design-open-m3_4_project_harness_contract_and_prefactors.md).
- The container split: [`agent_sandbox_two_container_separation.md`](../../docs/adr/agent_sandbox_two_container_separation.md).
- The task list: [`roadmap.md`](../../devlog/roadmap.md#m34---container-execution-model-and-environment-ownership).
