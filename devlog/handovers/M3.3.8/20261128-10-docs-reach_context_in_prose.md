---
date: 2026-11-28
milestone: M3.3.8 - The reference and reach layer
type: Documentation
status: Closed
---

# Handover - State the context set in the taxonomy and the linking skill

## Objective

State the per-context rule where a writer meets it, so the gate's answer and the prose that teaches it are one statement.

## Acceptance criteria

| Criterion | Verification | Result |
|---|---|---|
| The taxonomy defines reach as a set of contexts | `docs/reference/documentation_taxonomy.md` `## Reach`, paragraph two | Agent [x] |
| The linking skill states the set, the seeded destination, and the mirror case | `.agents/skills/linking/SKILL.md` `## Where the link is read` | Agent [x] |
| The prose names the one command | `grep -c 'check_reach.sh' .agents/skills/linking/SKILL.md` returns 1 | Agent [x] |
| The milestone row states what now exists and what remains | `devlog/roadmap.md` `##### M3.3.8`, the declaration sub-row | Agent [x] |
| The route gate still agrees with the taxonomy it now echoes | `bash scripts/check_reach.sh` clean | Agent [x] |
| The lint umbrella passes | `bash scripts/lint.sh` | Agent [x] |

## Decisions

| Decision | Rationale | Where recorded |
|---|---|---|
| D1. The ADR needs no correction for the refused surface-table merge | That file table was the design record's plan, not the ADR's decision. The ADR states the rule and the rule holds; the deviation is this milestone's handover D2 in `20261128-09`. | `20261128-09-impl-mention_rules_folded.md` |
| D2. The milestone's reach rows stay open | The rule landed and `scope` is still undefined in `## Reach`; the printing command is one command but not the three readings its row names. Closing either row would mark work nobody did. | `devlog/roadmap.md` `##### M3.3.8` |

## Findings

| Finding | Type | Impact | Triaged to |
|---|---|---|---|
| The taxonomy said reach belongs to a root, which reads as one value per file and was silently wrong for a root with two destinations | record | the prose taught the defect the gate had just been fixed to catch | fixed here |
| The linking skill stated the shipped case but not the mirror case the run found four times in the tree | record | a writer had no rule for a repository-read file naming an image path | fixed here |

## Completed

| File | Change |
|---|---|
| [`docs/reference/documentation_taxonomy.md`](../../../docs/reference/documentation_taxonomy.md) | `## Reach` gains the context set, the multi-destination case and the reader's root set |
| [`.agents/skills/linking/SKILL.md`](../../../.agents/skills/linking/SKILL.md) | `## Where the link is read` states every context, the seeded destination, the mirror case and the one command |
| [`devlog/roadmap.md`](../../../devlog/roadmap.md) | the declaration sub-row names `check_reach.sh` and the three readings still open |
