# The reach findings

The finding set the model closes over. Each row names the rule, the fixture that decides it, and the mutation id that proves the fixture bites: `scripts/check_reach.sh` requires every cell, requires every mutation id to exist in `tests/mutations/catalog.jsonl`, and holds the taxonomy's rendered table equal to this one.

<!-- BEGIN GENERATED: reach-findings -->
| Finding | Rule | Fixture | Mutation |
|---|---|---|---|
| `outside-context-root` | the target lies outside every root the context's reader holds | `tests/test_linking.sh`: a target outside the image root | `920` |
| `missing-target` | the target maps to no file in the tree | `tests/test_linking.sh`: a link to `nope.md` | `921` |
| `missing-fragment` | the target file carries no heading for the fragment | `tests/test_linking.sh`: a link to an absent heading | `922` |
| `unseeded-convention` | a shipped file names a convention the seeded corpus does not hold | `tests/test_linking.sh`: a shipped file naming an unseeded convention | `923` |
| `unreachable-span-path` | a path-shaped code-span word in a shipped instruction resolves in no base its reader holds | `tests/test_references.sh`: a planted repository path | `926` |
| `absent-skill` | a backticked token beside the word "skill" names a skill no `*/SKILL.md` provides | `tests/test_references.sh`: a planted absent skill | `250` |
| `undeclared-root` | an absolute mention inside a manifest zone sits under no root the manifest declares | `tests/test_references.sh`: a planted undeclared root | `251` |
| `route` | the taxonomy's delivery routes and the manifest's mounts disagree | `tests/test_check_reach.sh`: the route cases | `925` |
<!-- END GENERATED: reach-findings -->
