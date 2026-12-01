---
date: 2026-12-01
milestone: M3.3.8 - The reference and reach layer
type: Implementation
status: Closed
---

# Handover - The convention rule's unit is the directory, and one mention rule was withdrawn

## Objective

Take the first row this milestone opened from the last iteration's gap report: the unseeded-convention check read one filename, so a path into a convention's subfolder escaped it.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The convention rule's unit is the convention, not one file in it | `CONVENTION` matches `.agents/skills/<name>/`; a subfolder fixture is flagged | Agent [x] |
| A seeded convention's subfolder is clean | the fixture naming `.agents/skills/work-log/assets/handover.md` passes | Agent [x] |
| The two carriers that named an unseedable convention state the rule instead | `scope.md`, `terminology.md`; reach gate clean | Agent [x] |
| The tree gates | `bash scripts/lint.sh` clean across 30; `bash scripts/run_tests.sh` 1771/1771 | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| D1. The convention's unit is the directory | the rule says a shipped file may name a project convention only where `initialize` seeds it, and a convention is a directory (`runbooks/`, `patterns/`, `references/`); the regex encoded one file of one namespace | `scripts/lint/reach_gate.mjs`, this handover |
| D2. A third mention rule was attempted and withdrawn | flagging every repository-relative name in a backticked token produced 49 findings, all of them the layout the conventions install (`devlog/roadmap.md`, `docs/reference/`, `scripts/`), which the reader's project does hold; the line between installed layout and private path needs a declaration the corpus lacks | the module's comment, the roadmap row |
| D3. A carrier states the rule rather than naming a convention the project may lack | the corpus's remedy for a target the reader cannot open is to state the thing; the bare convention name survives where the file says it does not ship | `scope.md`, `docs/reference/terminology.md` |
| D4. The two fixtures are written from the rule, not from the regex | the four existing cases all named `SKILL.md`, so test and implementation carried the same blind spot | `tests/test_linking.sh` |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| F1. The Markdown adapter runs the convention rule and `scripts/check_reach.sh` does not | gate | the two entry points answer differently: the CLI was clean while the Markdown gate was red, and `linking.mjs`'s header claims one answer | a new roadmap row |
| F2. Two carriers named a convention no provisioned project receives | record | `scope.md` and `terminology.md` pointed at `instruction-authoring`, which `initialize` does not seed | closed here, D3 |
| F3. A private-layout mention cannot be distinguished from convention layout | gate | 49 names in the shipped corpus are convention layout; the private ones (`src/`, `workflow/`, `docs/development/`) cannot be separated without a declaration of what the conventions install | the roadmap row, D2 |
| F4. The story-per-rule check has no carrier left | record | after the last iteration deleted `linking`, the practice is stated nowhere | recorded, no row |
