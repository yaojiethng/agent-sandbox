---
description: "Run a sidequest: operator-directed work raised while an iteration is open. Pauses the open iteration, runs the standard lifecycle at the sidequest's own grain - one scope gate, one delivery commit, one close - and returns to it. Use when work arrives that the open iteration does not own and cannot wait for the next iteration. Run /iter to open a normal iteration from the roadmap."
argument-hint: "<what the sidequest does - required>"
---

> $ARGUMENTS

# Sidequest - Operator-Directed Interruption

**Scope:** an operator-directed work item raised while an iteration is open. The runbook pauses the open iteration and runs the standard lifecycle at the sidequest's own grain. It owns the interruption and the return; the lifecycle steps are [`/iter`](iter.md)'s and [`/wrapup`](wrapup.md)'s, and the invariants are [`iteration_protocol.md`](/opt/sandbox/docs/reference/iteration_protocol.md#sidequests)'s.

## Project conventions

Read each convention below at `.agents/skills/<name>/SKILL.md`; if one is missing or holds the seeded stub, skip the arm that reads it and report the skipped arm. Raise only a convention the procedure cannot run without.

- `work-log`, `task-list`, `decision-records`

## When to use

- A task inside the open iteration's scope is that iteration's work. Amend the scope; do not open a sidequest.
- No iteration is open: the work is a normal iteration. Run `/iter`.
- The work needs decisions before it can be shaped: run `/plan`.

The operator invokes a sidequest; the agent does not open one on its own.

## Orient

Read the roadmap, as `/iter` Orient does.

The interrupted iteration is the one open in this conversation.

## Scope gate

The scope gate is `/iter`'s. The difference is where the scope comes from: the operator's direction supplies the task, and no roadmap row is required at open.

Confirm the sidequest sits outside the interrupted iteration's scope. A sidequest that turns out to sit inside it stops here and becomes a scope amendment on the parent.

## Implement

Run `/iter` Step 6 as written: produce changes against the confirmed scope, write tests alongside, and keep the record current as the work proceeds.

## Pre-close and release

Present the pre-close summary and wait for the release gate, per `/iter` Step 7 and Release gate. The six sections are unchanged.

## Close

Run the consolidated close from [`/wrapup`](wrapup.md), as `/iter` Steps 8-9 do; the close hands the sidequest's single delivery commit to [`/commit`](commit.md).

**Roadmap write-back.** A durable outcome raises a roadmap row and marks it `[x]` in the sidequest's own close commit, per the project's `task-list` convention. A fix, check or record that belongs in no roadmap row states that as the write-back outcome; the step is never skipped.

## Return

After the close, the sidequest does not carry the parent's remaining work.

## Non-goals

- A sidequest does not change the interrupted iteration's scope.
- A sidequest does not renumber or re-order the roadmap.

## Failure modes and invariants

| Failure | Response |
|---|---|
| The work turns out to sit inside the parent's scope | stop at the scope gate and amend the parent's scope instead |
| The sidequest grows past one slice | split it; each part closes on its own, or the excess is written back as an open roadmap row |
