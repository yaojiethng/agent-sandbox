---
date: 2026-12-04
milestone: M3.3.8 - The reference and reach layer
type: Implementation
status: Closed
---

# Handover - the help route a killed mutation run left mutated

## Objective

Restore the dispatcher's help route that an interrupted mutation run left mutated in the tree, stop the runner from leaving a mutant behind, and make the leaf-flag sweep read the rows it claims to read.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| Every subcommand's `--help` and `-h` exit 0 and print a usage line | `bash tests/test_agent_cli_dispatch.sh` | Agent [x] |
| No `.mutation-bak` file is tracked, and the name is ignored | `git ls-files \| grep mutation-bak`; `.gitignore` | Agent [x] |
| A killed run restores the subject and removes its backup | `timeout -s TERM 15 env MUTATIONS_BUDGET=15 bash scripts/mutations_run.sh`; then `git status` and `ls scripts/*.mutation-bak` | Agent [x] |
| The leaf-flag sweep reads every declared leaf, and fails when it reads none | `bash tests/test_agent_cli_dispatch.sh`; restore the old program and watch the count case fail | Agent [x] |
| The suite is green | `bash scripts/run_tests.sh` | Agent [x] |
| The lint gate and the record-lifecycle check pass | `bash scripts/lint.sh`; `bash scripts/check_record_lifecycle.sh` | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| The runner restores on any exit, and the marker is set in the parent before the command substitution | `run_mutation` runs in a subshell, so a marker set inside it is invisible to the parent's trap: the fix has to live one level up | this record, F2 |
| The backup name is gitignored rather than only restored | A `SIGKILL` cannot be trapped, so the belt stays under the braces | this record, F2 |
| The leaf-flag sweep asserts its own row count | A program that yields nothing turned the case into a vacuous pass, which is how the defect survived since 70630399 | this record, F3 |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| F1 The committed `--bogus-flag` was this session's own wreckage: an interrupted `mutations_run.sh` left the mutant and its backup, and `git add -A` swept both into `486dd7fd`. The earlier "pre-existing at `HEAD`" reading was wrong for the same reason | root cause | the router is restored, and the runner can no longer leave that state | this record |
| F2 The runner's restore sat at the end of `run_mutation`, which `run_row` calls inside `out="$(...)"`; a kill there ends the subshell before the restore and leaves the parent nothing | root cause | an `EXIT`/`INT`/`TERM` trap restores from a parent-set marker; a `SIGKILL` remains uncovered, so the name is ignored as well | this commit |
| F3 `test_every_leaf_names_the_flag_it_rejects` closed its jq interpolation with `\)`, so `jq` errored and the loop read no rows: the case passed on an empty list | test | the program is corrected, and the case now asserts it read twelve leaves | this commit |
| F4 Two mutation runs overlapped, because `timeout` killed the wrapper shell but not the script it started; the second run's restore then raced the first, and a mutant from another row appeared in the tree after a run that reported success | operation | never start a second run while one is alive; the trap narrows the window but does not make two runs safe | the operator, raised in chat |
