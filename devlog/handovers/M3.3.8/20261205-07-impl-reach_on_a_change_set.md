---
date: 2026-12-05
milestone: M3.3.8 - The reference and reach layer
type: Implementation
status: Closed
---

# Handover - the reach gate runs on a change set, through a pure core

## Objective

Cut the reach gate into one derivation and four checkers over a loaded index, run it on a change set as well as the whole tree, and close the row that asked the gate to print its placements.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The reach gate takes a change set and narrows to its closure | `node scripts/lint/reach_gate.mjs --scope change --base HEAD~1` prints `19 file(s) in the change closure` | Agent [x] |
| The closure's laws are bound by tests, and a broken closure fails them | `bash tests/test_change_closure.sh`; breaking `change_closure` either way fails 4 of 5 | Agent [x] |
| No checker reads the filesystem below the edges | `grep -c 'node:fs' scripts/lint/resolution.mjs` returns 0 | Agent [x] |
| The markdownlint adapter keeps its interface and reads the one rule | `bash tests/test_linking.sh`, 31 passed, no test changed | Agent [x] |
| The lint gate and the suite pass | `bash scripts/lint.sh` (30 gates); `bash scripts/run_tests.sh` (1795 passed) | Agent [x] |
| The row closes with its landing note | `devlog/roadmap.md` - The instruction surface declares its reach once | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| The gate runs on a change set, and the closure is changed paths plus files that reference them in the before-state | a link whose from-file and target are untouched still resolves, so a change can only break a link in those two sets | `scripts/lint/change_closure.mjs`; D1 |
| IO sits at the edges: a `Tree` from the filesystem or git, a `snapshot` loads it once, and pure rules read an `index` | git is one more edge read; a test builds a `Tree` from a literal map, and no core function names git or the filesystem | D2 |
| The checklist is `reach`, `agreement`, `partition` and the model binding over the one index | the four checkers were separate scripts over one manifest projection; the route check folds into agreement, the change closure into reach | D3 |
| A per-file caller gets the index through a memoised edge keyed by run root | markdownlint hands one file at a time and no run-wide input; the core stays pure and `repo_index(root)` holds the invocation policy | `scripts/lint/index.mjs`; D4 |
| `world` is named `index` | the value is a lookup over the snapshot, not the filesystem | D5 |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| F1 the placement-source rule is an error in the declaration, not a reference; the reach model's closed finding set does not name it | code | the rule left reach for the layout check, which now holds the folder-exists half | resolved in `cc899c48` |
| F2 `check_model` and `check_routes_index` took a root plus a reader | code | both take texts now, and the shell resolves them through the index or the tree edge | resolved in `a367e9cd`; texts since `cc899c48` |
