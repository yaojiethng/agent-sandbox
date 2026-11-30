---
date: 2026-11-28
milestone: M3.3.8 - The reference and reach layer
type: Implementation
status: Closed
---

# Handover - One reach gate, and the route checker folded into it

## Objective

Make `scripts/check_reach.sh` the one command for the reference rule and the taxonomy's delivery routes, print one report, and delete `scripts/lint/reach.mjs`.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| One command reports both the reference rule and the delivery routes | `bash scripts/check_reach.sh` prints `reach: clean across 5 mount point(s), 4 folder(s) and the reference walk` | Agent [x] |
| The command catches a planted dead link end to end | appending `[dead](../devlog/nope.md)` to `AGENTS.md` yields `1 finding(s)`; reverting yields clean | Agent [x] |
| The route checker survives the fold | `bash tests/test_check_reach.sh` 8 passed | Agent [x] |
| The Markdown rule and the command agree | `bash tests/test_linking.sh` 31 passed, and the Markdown gate reads the same module | Agent [x] |
| The second route checker is gone | `test ! -e scripts/lint/reach.mjs` | Agent [x] |
| The lint umbrella passes | `bash scripts/lint.sh` | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| D1. The corpus walk lives in the command, and the Markdown adapter keeps only what the gate knows | A walk and a per-file rule over one module is one answer; two walks would be two drift answers. The adapter owns the exempt trees, the Active-record rule and the seeded corpus, which the command also needs, so both read one module. | ADR [`instruction_surface_declaration.md`](../../../docs/adr/instruction_surface_declaration.md) 2026-11-28 entry |
| D2. The command applies the record exemptions itself | The first walk reported 78 findings, all of them closed records the Markdown gate exempts by design. A closed record is a snapshot, so the exemption is the layout's, not the walk's opinion. | this record |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| The walk started at the empty path, `readdirSync("")` threw, and the catch returned no files: the command was clean because it checked nothing | implementation | the speed gave it away; a gate that scans zero files passes | fixed, and the planted-link case proves the walk |
| The command's first clean run hid the exemption gap: markdownlint exempts closed records, a fresh walk does not, so 78 findings appeared once the walk worked | implementation | the exemption had to move into the shared module | D2 |

## Completed

| File | Change |
|---|---|
| [`scripts/lint/reach_gate.mjs`](../../../scripts/lint/reach_gate.mjs) | `check_routes`, `markdown_files`, the exemption in `check_root`, the command with its one report |
| [`scripts/check_reach.sh`](../../../scripts/check_reach.sh) | reduced to the wrapper over the module |
| [`scripts/lint/reach.mjs`](../../../scripts/lint/reach.mjs) | deleted: the routes and the mount comparison are the module's |
