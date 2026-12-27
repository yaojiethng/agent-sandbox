# The reach model's source

`model.md` states the records, the resolution and the laws; [`findings.md`](findings.md) states the closed finding set, with the fixture and the mutation that bind each finding name. `docs/reference/documentation_taxonomy.md` `## Reach` renders the finding table, and `scripts/check_reach.sh` holds the render equal to this source rather than to a second copy.

**The records.**

| Record | Fields |
|---|---|
| `placement` | `via` (`image`, `provision`, `cell`, `worktree`), `provider`, `source`, `root` |
| `context` | `id`, `via`, `provider`, `roots`, `file` |
| `reference` | `line`, `target`, `path`, `fragment` |
| `span path` | `line`, `text` |
| `finding` | `file`, `line`, `target`, `name`, `failed` |

**The two derivations.**

- `placements_of_manifest(manifest, project_root)` projects the manifest once: one row per `image` destination, per `provision` home, per `cells` runtime path, and one for the working tree the scan runs in.
- `context_of_file(placements, project_root, file, readers)` maps a file to the readers that hold it: one context per placement whose source holds the file, and the working-tree reader when no delivery placement does. Two placements that land the file at one path are one reader. The index computes `readers` once.

Both live in `src/build/placements.mjs` and take the loaded index's manifest and project root; the gate holds no second projection and no root-taking wrapper.

**The loaded values.**

The rules read the `Index`; nothing below reads a file or git.

| Value | Fields | Built from |
|---|---|---|
| the walk | `(paths, dirs)`, a pair | `walk(root)` in `scripts/lint/tree.mjs` (the filesystem) or `walk_at(root, rev)` in `scripts/lint/git_tree.mjs` (a git revision) |
| the read | `(files, manifest)`, a pair | `read(root, walk)` or `read_at(root, rev, walk)`: every `.md` text and the manifest, read once by either edge |
| `Index` | `manifest`, `project_root`, `files`, `path_set`, `anchors`, `dirs`, `seeded`, `has_corpus`, `setup_roots`, `placements`, `readers`, `mention_sets`, `mention_files` | `index(walk, read, project_root)`: the lookup the rules read |

A test builds both pairs from a literal map with `file_walk_of(entries, dirs)` and `file_read_of(entries)`. The edges are the two modules above, and `scripts/lint/index.mjs` memois the `Index` per run root for a per-file caller. Directories are a filesystem fact: the filesystem walk carries `dirs` (it sees empty directories), and the git walk derives `dirs` from the paths it lists. The git edge reads the `.md` texts and the manifest through `cat-file --batch`.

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

**The span-path bases.**

For a shipped instruction file `f` the reader holds the bases `B(f) = PROJECT_LAYOUT union {dir(f)} union R(f)`, where `PROJECT_LAYOUT` is the folder prefixes the workflow conventions install (`devlog/`, `docs/`, `.agents/`, `scripts/`, `tests/`), `dir(f)` is the file's own directory, and `R(f)` is the repository path each runtime context of `f` resolves a token to. A path-shaped code-span word `t` of `f` with `t in P` is permitted when it resolves in some base in `B(f)`; otherwise it is a finding. A token outside `P` is not a citation and the rule does not see it.

**The laws.**

| # | Law | Bound by |
|---|---|---|
| L1 | `context_of_file` is total: every file under the scan root is held by one context or more | `tests/test_check_reach.sh` `test_every_file_has_a_context`; `check_file_index` throws when the derivation returns none, so a break fails closed |
| L2 | contexts come only from `placements_of_manifest`, one rule set serves every entry point, and no entry selects rules for itself | `tests/test_check_reach.sh` `test_the_command_line_reports_a_rule_the_markdown_gate_reports`; mutation 924 |
| L3 | `reachable(f)` holds when `contexts(f)` is not empty and `resolve` is `ok` in every context for every reference | the `findings.md` rows; mutations 920-923, 925, 250, 251 |
| L4 | each finding row names a fixture and a mutation id the catalog carries, and the taxonomy renders the table | `check_model` in `scripts/lint/model.mjs`, run by `scripts/check_reach.sh` |
| L5 | a link whose from-file and target are both untouched by a change still resolves | `tests/test_change_closure.sh` `test_untouched_link_is_outside_the_closure` |
| L6 | in change scope a finding is reported only when the closure holds a file its check reads: the reference rules read their own file, the route check reads the manifest and the taxonomy, the model check reads the findings table, the taxonomy and the catalog | `tests/test_change_closure.sh`; `tests/test_check_reach.sh` `test_a_change_scope_reports_only_the_closure_files_findings`, `test_a_change_scope_drops_a_route_finding_until_its_documents_change`, `test_a_change_scope_drops_a_model_finding_until_its_documents_change`; `scripts/lint/reach_gate.mjs` |
| L7 | `index()` computes every derived value a rule reads: the `Index` field list is the closed set | `tests/test_check_reach.sh` `test_index_field_set` compares the model row's field names with `Object.keys(index(...))` |
| L8 | for a shipped instruction file `f` and a path-shaped code-span word `t in P`, `f` has `unreachable-span-path` unless `t` resolves in some base of `B(f)` | `tests/test_references.sh`; `tests/reach_cases.mjs` `span_path_repo_only`, `span_path_permitted_forms`, `span_path_reference_doc_is_exempt`; mutation 926 |

**What the model does not state.** Whether a writer should reach for a link at all, whether a pointer names the situation it fires in, and whether a clause gives the reader's gain or the writer's motive are judgements about a sentence rather than predicates over the tree. They live in `communication-principle-make-your-referents-reachable`, and the ADR records why the quantifier above beat the alternatives.
