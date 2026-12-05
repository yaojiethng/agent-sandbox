---
date: 2026-12-05
milestone: M3.3.8 - The reference and reach layer
type: Documentation
status: Closed
---

# Handover - the prohibition rule has one owner and two shapes

## Objective

Give the prohibition rule a single owner and both of its legitimate shapes, so the judgement is stated once and `writing-for-agents` names it rather than restating a narrower version.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The substitution and the containment ban are distinguished by one criterion, and each carries an example | `communication-principle-structure-instructions-imperatively` - Where the sentence names only what not to do | Agent [x] |
| `writing-for-agents` names the owner and states no shape of its own, while keeping the attention mechanism | its *Leading words* - *Negation* | Agent [x] |
| The description and the `AGENTS.md` router row name both shapes | the principle's `description:`; `AGENTS.md` - Structure instructions imperatively | Agent [x] |
| A relative link from `writing-for-agents` to the principle is refused, so the pointer is a name | probe: `missing-target ... in 1 of 1 context(s)` under `/opt/workflow/agent/skills/` | Agent [x] |
| The lint gate and the suite pass | `bash scripts/lint.sh`; `bash scripts/run_tests.sh` | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| The principle owns the shape; `writing-for-agents` owns the attention mechanism | the two are distinct meanings, and each was stated in both files, which is what made them read as competing rules | this record, D1 |
| The pointer is a backticked name, not a Markdown link | `writing-for-agents` is read in `/opt/workflow/agent/skills/` and the corpus in `$AGENT_HOME/agent/skills/`, so a relative link maps to no file in its own context | this record, D2 |
| The containment ban is a shape, not an exception | it carries a criterion, whether a positive form carries the content, so a reader decides the class rather than naming a banned case | this record, D3 |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| F1 The rule read as two competing statements, because both files stated both the shape and the mechanism | duplication | each meaning now has one home, and the consumer hands off by name | this commit |
| F2 The `AGENTS.md` router and the description had taken the narrow reading, so a containment ban read as a defect against the rule that routes to it | description | both name the second shape, and the corpus's own absolute bans now read as compliant | this commit |
