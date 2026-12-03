# The reach model's source

`model.md` states the records, the resolution and the laws; [`kinds.md`](kinds.md) states the closed finding set, with the fixture and the mutation that bind each kind. `docs/reference/documentation_taxonomy.md` `## Reach` renders the kind table, and `scripts/check_reach.sh` holds the render equal to this source rather than to a second copy.

**The records.**

| Record | Fields |
|---|---|
| `placement` | `via` (`image`, `provision`, `cell`, `worktree`), `provider`, `source`, `root` |
| `context` | `id`, `via`, `provider`, `roots`, `file` |
| `reference` | `line`, `target`, `path`, `fragment` |
| `finding` | `file`, `line`, `target`, `kind`, `failed` |

**The two derivations.**

- `placements(root)` projects the manifest once: one row per `image` destination, per `provision` home, per `cells` runtime path, and one for the working tree the scan runs in.
- `context_of(root, file)` maps a file to the readers that hold it: one context per placement whose source holds the file, and the working-tree reader when no delivery placement does. Two placements that land the file at one path are one reader.

Both live in `src/build/container-interface.mjs`, and the gate holds no second projection.

**The resolution.**

```text
resolve(context, target):
  path     = target is absolute ? target : dirname(context.file) + target
  held     = the roots of context.roots that are a prefix of path
  if held is empty:                        Fail(outside-context-root)
  repo     = the first held root's source + path after that root, whose file exists
  if no held root yields a file:           Fail(missing-target)
  if the fragment is set and repo has
     no heading for it:                    Fail(missing-fragment)
  Ok(repo)
```

**The laws.**

| # | Law | Bound by |
|---|---|---|
| L1 | `context_of` is total: every file under the scan root is held by one context or more | `tests/test_check_reach.sh` `test_every_file_has_a_context`; `check_file` throws when the derivation returns none, so a break fails closed |
| L2 | contexts come only from `placements()`, one rule set serves every entry point, and no entry selects rules for itself | `tests/test_check_reach.sh` `test_the_command_line_reports_a_rule_the_markdown_gate_reports`; mutation 924 |
| L3 | `reachable(f)` holds when `contexts(f)` is not empty and `resolve` is `ok` in every context for every reference | the `kinds.md` rows; mutations 920-923, 925, 250, 251 |
| L4 | the kind set is closed, and each kind names a fixture and a mutation id | `check_model` in `scripts/lint/reach_gate.mjs`, run by `scripts/check_reach.sh` |

**What the model does not state.** Whether a writer should reach for a link at all, whether a pointer names the situation it fires in, and whether a clause gives the reader's gain or the writer's motive are judgements about a sentence rather than predicates over the tree. They live in `communication-principle-make-your-referents-reachable`, and the ADR records why the quantifier above beat the alternatives.
