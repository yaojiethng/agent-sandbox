#!/usr/bin/env bash
# Tests for the reach gate: `scripts/check_reach.sh` over a fixture pair of the
# taxonomy and the manifest.
#
# The gate holds two hand-stated lists together, so each case moves one side and
# asserts the gate names the side that moved. A gate that passes on both would
# be satisfied by two artifacts that had drifted together, so the clean case is
# asserted first and every mutation is asserted against it.
#
# Covers:
#   clean      --  a mount the taxonomy covers and a folder it states are clean
#   unmounted  --  a manifest destination no route covers is named
#   empty      --  a mount point nothing mounts is named
#   shipped    --  a folder stated repository-only that the manifest reaches is named
#   missing    --  a delivered folder the tree lacks is named
#   setup      --  a project-setup corpus no route states is named, and is clean when stated

set -uo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/libs/test_common.sh"
test_setup

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
GATE="$REPO_ROOT/scripts/check_reach.sh"

# fresh_fixture  --  derive this case's paths from the per-test FIXTURE_DIR and
# clear the globals a case may set. run_test allocates FIXTURE_DIR fresh for every
# case, so a case inherits nothing from the case that ran before it: neither a file
# it wrote nor a variable it set.
fresh_fixture() {
  FIXTURE_ROOT_DIR="$FIXTURE_DIR/fixture"
  MANIFEST="$FIXTURE_ROOT_DIR/src/build/container-interface.json"
  TAXONOMY="$FIXTURE_ROOT_DIR/docs/reference/documentation_taxonomy.md"
  FOLDER=""
  EXTRA_SOURCE=""
  SETUP_FOLDER=""
}

# write_manifest DESTINATION...  --  one image row per destination, each sourced
# from `src/libs/`, plus an optional extra source named by EXTRA_SOURCE.
write_manifest() {
  local rows=""
  mkdir -p "$(dirname "$MANIFEST")"
  for destination in "$@"; do
    rows+="{\"provider\":\"pi\",\"source\":\"src/libs/\",\"destination\":\"$destination\"},"
  done
  [[ -n "${EXTRA_SOURCE:-}" ]] && rows+="{\"provider\":\"pi\",\"source\":\"$EXTRA_SOURCE\",\"destination\":\"/opt/workflow/agent/modules/\"},"
  printf '{"note":"fixture","image":[%s],"cells":[]}\n' "${rows%,}" > "$MANIFEST"
}

# write_taxonomy MOUNT...  --  a `## Reach` section naming the mounts and the
# folder in FOLDER, followed by a second section so the scanner must stop at it.
write_taxonomy() {
  local mounts="" setup_row=""
  for mount in "$@"; do mounts+="\`$mount\`, "; done
  [[ -n "${SETUP_FOLDER:-}" ]] && setup_row="| the project's own setup | \`${SETUP_FOLDER}\` | every session |"
  mkdir -p "$(dirname "$TAXONOMY")"
  cat > "$TAXONOMY" <<EOF
# Fixture taxonomy

## Reach

| Delivered by | The roots it carries | Reach |
|---|---|---|
| the image, as a module payload | the roots the manifest mounts at ${mounts%, } | every session |
| nothing | the repository-only folders, \`${FOLDER}\` | a session with the tree |
${setup_row}
## Record lifecycle view

\`/opt/not/a/root/\` is outside the section, so the scanner never reads it.
EOF
}

run_gate() {
  assert_run 0 "$GATE --manifest $MANIFEST --taxonomy $TAXONOMY --root $FIXTURE_ROOT_DIR" \
    "the fixture is clean" || return 1
  assert_contains "$RUN_OUT" "reach: clean" "the clean summary is printed"
}

test_clean() {
  fresh_fixture
  mkdir -p "$FIXTURE_ROOT_DIR/src/libs" "$FIXTURE_ROOT_DIR/devlog"
  FOLDER="devlog/"
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/"
  run_gate
}

test_unmounted_destination_is_named() {
  fresh_fixture
  mkdir -p "$FIXTURE_ROOT_DIR/src/libs" "$FIXTURE_ROOT_DIR/devlog"
  FOLDER="devlog/"
  write_manifest "/opt/sandbox/lib/" "/opt/elsewhere/data/"
  write_taxonomy "/opt/sandbox/"
  assert_run 1 "$GATE --manifest $MANIFEST --taxonomy $TAXONOMY --root $FIXTURE_ROOT_DIR" \
    "a destination no route covers fails the gate"
  assert_contains "$RUN_OUT" "/opt/elsewhere/data/" "the finding names the destination"
}

test_empty_mount_is_named() {
  fresh_fixture
  mkdir -p "$FIXTURE_ROOT_DIR/src/libs" "$FIXTURE_ROOT_DIR/devlog"
  FOLDER="devlog/"
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/" "/opt/nothing/"
  assert_run 1 "$GATE --manifest $MANIFEST --taxonomy $TAXONOMY --root $FIXTURE_ROOT_DIR" \
    "a mount point nothing mounts fails the gate"
  assert_contains "$RUN_OUT" "/opt/nothing/" "the finding names the mount point"
}

test_shipped_repository_folder_is_named() {
  fresh_fixture
  mkdir -p "$FIXTURE_ROOT_DIR/src/libs" "$FIXTURE_ROOT_DIR/devlog"
  FOLDER="devlog/"
  EXTRA_SOURCE="devlog/"
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/"
  assert_run 1 "$GATE --manifest $MANIFEST --taxonomy $TAXONOMY --root $FIXTURE_ROOT_DIR" \
    "a repository-only folder the manifest ships fails the gate"
  assert_contains "$RUN_OUT" "devlog/" "the finding names the folder"
}

test_missing_delivered_folder_is_named() {
  fresh_fixture
  mkdir -p "$FIXTURE_ROOT_DIR/src/libs"
  FOLDER="workflow/absent/"
  EXTRA_SOURCE="workflow/"
  mkdir -p "$FIXTURE_ROOT_DIR/workflow"
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/"
  assert_run 1 "$GATE --manifest $MANIFEST --taxonomy $TAXONOMY --root $FIXTURE_ROOT_DIR" \
    "a delivered folder the tree lacks fails the gate"
  assert_contains "$RUN_OUT" "workflow/absent/" "the finding names the folder"
}

test_section_boundary() {
  fresh_fixture
  mkdir -p "$FIXTURE_ROOT_DIR/src/libs" "$FIXTURE_ROOT_DIR/devlog"
  FOLDER="devlog/"
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/"
  assert_run 0 "$GATE --manifest $MANIFEST --taxonomy $TAXONOMY --root $FIXTURE_ROOT_DIR" \
    "a root outside the section is not read"
  assert_not_contains "$RUN_OUT" "/opt/not/a/root/" "the later section's path is ignored"
}

test_setup_route_is_named() {
  fresh_fixture
  local setup="workflow/coding-agent/skills/initialize/assets/conventions/"
  mkdir -p "$FIXTURE_ROOT_DIR/src/libs" "$FIXTURE_ROOT_DIR/devlog" "$FIXTURE_ROOT_DIR/$setup"
  FOLDER="devlog/"
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/"
  assert_run 1 "$GATE --manifest $MANIFEST --taxonomy $TAXONOMY --root $FIXTURE_ROOT_DIR" \
    "a project-setup corpus no route states fails the gate"
  assert_contains "$RUN_OUT" "$setup" "the finding names the project-setup folder"
}

test_stated_setup_route_is_clean() {
  fresh_fixture
  mkdir -p "$FIXTURE_ROOT_DIR/src/libs" "$FIXTURE_ROOT_DIR/devlog" \
    "$FIXTURE_ROOT_DIR/workflow/coding-agent/skills/initialize/assets/conventions"
  FOLDER="devlog/"
  SETUP_FOLDER="workflow/coding-agent/skills/initialize/assets/conventions/"
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/"
  run_gate
}

# --- the model's bindings --------------------------------------------------
#
# The model source is a fixture here, so each case moves one side of a binding
# and asserts the gate names the side that moved. The clean case runs first: a
# binding that fails on both sides would be satisfied by two artifacts that had
# drifted together.

MODEL_ROWS=$(cat <<'EOF'
| `absent-skill` | a token beside "skill" names no provided skill | `tests/test_references.sh`: planted case | `250` |
| `missing-fragment` | the target file carries no such heading | `tests/test_linking.sh`: absent heading | `922` |
| `missing-target` | the target maps to no file | `tests/test_linking.sh`: absent file | `921` |
| `outside-context-root` | the target is outside every root | `tests/test_linking.sh`: outside the root | `920` |
| `route` | the routes and the mounts disagree | `tests/test_check_reach.sh`: route cases | `925` |
| `undeclared-root` | a mention sits under no declared root | `tests/test_references.sh`: planted case | `251` |
| `unseeded-convention` | the convention is not seeded | `tests/test_linking.sh`: unseeded name | `923` |
EOF
)

MODEL_CATALOG=$(cat <<'EOF'
{"id":250,"subject":"scripts/lint/reach_gate.mjs","old":"a","new":"b"}
{"id":251,"subject":"scripts/lint/reach_gate.mjs","old":"a","new":"b"}
{"id":920,"subject":"scripts/lint/reach_gate.mjs","old":"a","new":"b"}
{"id":921,"subject":"scripts/lint/reach_gate.mjs","old":"a","new":"b"}
{"id":922,"subject":"scripts/lint/reach_gate.mjs","old":"a","new":"b"}
{"id":923,"subject":"scripts/lint/reach_gate.mjs","old":"a","new":"b"}
{"id":925,"subject":"scripts/lint/reach_gate.mjs","old":"a","new":"b"}
EOF
)

# model_fixture ROWS -- writes the model source and the catalog under the
# fixture directory, then a taxonomy whose generated block renders ROWS.
model_fixture() {
  local rows="$1"
  MODEL_DIR="$FIXTURE_DIR/model"
  MODEL_CATALOG_FILE="$FIXTURE_DIR/catalog.jsonl"
  mkdir -p "$MODEL_DIR" "$FIXTURE_ROOT_DIR/src/libs" "$FIXTURE_ROOT_DIR/devlog"
  printf '%s\n' "$MODEL_CATALOG" > "$MODEL_CATALOG_FILE"
  {
    printf '# Fixture findings\n\n'
    printf '<!-- BEGIN GENERATED: reach-findings -->\n'
    printf '| Finding | Rule | Fixture | Mutation |\n|---|---|---|---|\n'
    printf '%s\n' "$rows"
    printf '<!-- END GENERATED: reach-findings -->\n'
  } > "$MODEL_DIR/findings.md"
  FOLDER="devlog/"
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/"
}

run_model_gate() {
  assert_run "$1" "$GATE --manifest $MANIFEST --taxonomy $TAXONOMY --root $FIXTURE_ROOT_DIR --model $MODEL_DIR --catalog $MODEL_CATALOG_FILE" "$2"
}

test_a_bound_model_is_clean() {
  fresh_fixture
  model_fixture "$MODEL_ROWS"
  {
    printf '\n<!-- BEGIN GENERATED: reach-findings -->\n'
    printf '| Finding | Rule | Fixture | Mutation |\n|---|---|---|---|\n'
    printf '%s\n' "$MODEL_ROWS"
    printf '<!-- END GENERATED: reach-findings -->\n'
  } >> "$TAXONOMY"
  run_model_gate 0 "a source the taxonomy renders and the catalog carries is clean"
  assert_contains "$RUN_OUT" "7 finding(s)" "the summary counts the bound finding names"
}

test_a_finding_row_with_no_catalog_row_is_named() {
  fresh_fixture
  model_fixture "$(printf '%s\n' "$MODEL_ROWS" | sed 's/`925`/`999`/')"
  run_model_gate 1 "a mutation id the catalog lacks fails the gate"
  assert_contains "$RUN_OUT" "names mutation 999" "the finding names the absent id"
}

test_an_empty_finding_cell_is_named() {
  fresh_fixture
  model_fixture "$(printf '%s\n' "$MODEL_ROWS" | sed 's/`925`/`none`/')"
  run_model_gate 1 "a finding with no mutation id fails the gate"
  assert_contains "$RUN_OUT" "names no mutation id" "the finding names the empty binding"
}

test_a_drifted_render_is_named() {
  fresh_fixture
  model_fixture "$MODEL_ROWS"
  {
    printf '\n<!-- BEGIN GENERATED: reach-findings -->\n'
    printf '| Finding | Rule | Fixture | Mutation |\n|---|---|---|---|\n'
    printf '%s\n' "$MODEL_ROWS" | sed 's/the routes and the mounts disagree/the routes agree/'
    printf '<!-- END GENERATED: reach-findings -->\n'
  } >> "$TAXONOMY"
  run_model_gate 1 "a render that disagrees with the source fails the gate"
  assert_contains "$RUN_OUT" "the rendered finding table disagrees with" "the finding names the drifted render"
}

test_every_file_has_a_context() {
  fresh_fixture
  mkdir -p "$FIXTURE_ROOT_DIR/src/libs" "$FIXTURE_ROOT_DIR/devlog"
  FOLDER="devlog/"
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/"
  local out
  out="$(node --input-type=module -e '
    import { context_of_file, placements_of_manifest } from "'"$REPO_ROOT"'/src/build/placements.mjs";
    import { load_manifest } from "'"$REPO_ROOT"'/src/build/container-interface.mjs";
    const project_root = process.argv[1].replace(/\/+$/, "") + "/";
    const placements = placements_of_manifest(load_manifest(project_root), project_root);
    const held = context_of_file(placements, project_root, process.argv[2]);
    process.stdout.write(held.length > 0 ? "held" : "none");
  ' "$FIXTURE_ROOT_DIR" "src/libs/notes.md")"
  assert_eq "$out" "held" "a file under no delivery placement is still held by the working-tree reader"
}

test_the_command_line_reports_a_rule_the_markdown_gate_reports() {
  fresh_fixture
  local setup="workflow/coding-agent/skills/initialize/assets/conventions/"
  mkdir -p "$FIXTURE_ROOT_DIR/src/libs" "$FIXTURE_ROOT_DIR/devlog" "$FIXTURE_ROOT_DIR/$setup/numbering"
  FOLDER="devlog/"
  SETUP_FOLDER="$setup"
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/"
  printf '%s\n' 'A rule the tree does not hold: `.agents/skills/absent-rule/`' > "$FIXTURE_ROOT_DIR/src/libs/notes.md"
  assert_run 1 "$GATE --manifest $MANIFEST --taxonomy $TAXONOMY --root $FIXTURE_ROOT_DIR" \
    "a shipped document naming an unseeded convention fails the command line"
  assert_contains "$RUN_OUT" "unseeded-convention" "the command reports the rule the Markdown gate reports"
}

test_a_fragment_only_link_is_checked() {
  fresh_fixture
  mkdir -p "$FIXTURE_ROOT_DIR/src/libs"
  FOLDER="devlog/"
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/"
  printf '%s\\n' '# Notes' '[x](#absent-heading)' > "$FIXTURE_ROOT_DIR/src/libs/notes.md"
  assert_run 1 "$GATE --manifest $MANIFEST --taxonomy $TAXONOMY --root $FIXTURE_ROOT_DIR" \
    "a fragment with no path is checked against the citing file"
  assert_contains "$RUN_OUT" "missing-fragment" "the finding names the absent heading"
}

# The root is allocated per case, so a case that writes into it leaves the next
# case nothing. These two run in order: the first leaves a file the gate fails on
# behind, and the second proves the file did not reach it.
test_a_case_may_leave_a_file_behind() {
  fresh_fixture
  mkdir -p "$FIXTURE_ROOT_DIR/src/libs" "$FIXTURE_ROOT_DIR/devlog"
  FOLDER="devlog/"
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/"
  printf "%s\n" "# Notes" "[x](absent.md)" > "$FIXTURE_ROOT_DIR/src/libs/notes.md"
  assert_run 1 "$GATE --manifest $MANIFEST --taxonomy $TAXONOMY --root $FIXTURE_ROOT_DIR" \
    "a file left behind in the case";
  assert_contains "$RUN_OUT" "missing-target" "the finding names the absent target";
}

test_the_next_case_starts_with_an_empty_root() {
  fresh_fixture
  if [[ -e "$FIXTURE_ROOT_DIR/src/libs/notes.md" ]]; then
    fail "the previous case’s file survived into this case"
  fi
  mkdir -p "$FIXTURE_ROOT_DIR/src/libs" "$FIXTURE_ROOT_DIR/devlog"
  FOLDER="devlog/"
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/"
  run_gate
}

test_a_missing_model_override_is_named() {
  fresh_fixture
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/"
  FOLDER="devlog/"
  assert_run 1 "$GATE --manifest $MANIFEST --taxonomy $TAXONOMY --root $FIXTURE_ROOT_DIR --model $FIXTURE_DIR/no-such-model" "a model override that does not exist fails the gate"
  assert_contains "$RUN_OUT" "no-such-model" "the finding names the missing model path"
}

test_a_missing_taxonomy_override_names_the_supplied_path() {
  fresh_fixture
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/"
  FOLDER="devlog/"
  assert_run 1 "$GATE --manifest $MANIFEST --taxonomy $FIXTURE_DIR/no-such-tax.md --root $FIXTURE_ROOT_DIR" "a taxonomy override that does not exist fails the gate"
  assert_contains "$RUN_OUT" "no-such-tax.md" "the finding names the supplied taxonomy path, not the default"
}

test_an_unknown_scope_is_refused() {
  fresh_fixture
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/"
  FOLDER="devlog/"
  assert_run 1 "$GATE --manifest $MANIFEST --taxonomy $TAXONOMY --root $FIXTURE_ROOT_DIR --scope bogus" "an unknown scope is refused, not read as tree scope"
  assert_contains "$RUN_OUT" "bogus" "the error names the unknown scope"
}

test_the_index_computes_seeded_from_directories() {
  local out
  out="$(node --input-type=module -e '
    import { index } from "'"$REPO_ROOT"'/scripts/lint/resolution.mjs";
    const dirs = ["workflow/coding-agent/skills/initialize/assets/conventions/work-log"];
    const paths = ["workflow/coding-agent/skills/initialize/assets/conventions/stray-file"];
    const ix = index({ paths, dirs, files: new Map(), manifest: undefined }, "/root");
    process.stdout.write([...(ix.seeded || [])].join(",") || "none");
  ')"
  assert_eq "$out" "work-log" "the index stores seeded from directories only, not a file named like a convention"
}

test_check_file_index_rules_reads_seeded_from_the_index() {
  local out
  out="$(node --input-type=module -e '
    import { index, check_file_index_rules } from "'"$REPO_ROOT"'/scripts/lint/resolution.mjs";
    const manifest = { image: [{ provider: "pi", source: "src/libs/", destination: "/opt/sandbox/lib/" }], provision: [], env: [], mounts: [], session: [], cells: [] };
    const dirs = ["workflow/coding-agent/skills/initialize/assets/conventions/work-log"];
    const ix = index({ paths: ["src/libs/notes.md"], dirs, files: new Map(), manifest }, "/root");
    const text = "Read `.agents/skills/work-log/SKILL.md` and `.agents/skills/numbering/SKILL.md`.\n";
    const findings = check_file_index_rules(ix, "src/libs/notes.md", text);
    process.stdout.write(findings.map((f) => f.detail).join("\n"));
  ')"
  assert_contains "$out" "unseeded-convention: .agents/skills/numbering/" "an unseeded convention is flagged without a passed seeded set"
  if [[ "$out" == *"unseeded-convention: .agents/skills/work-log/"* ]]; then
    fail "a seeded convention must not be flagged"
  fi
}

test_a_manifest_override_reaches_routes_and_placements() {
  fresh_fixture
  mkdir -p "$FIXTURE_ROOT_DIR/src/libs" "$FIXTURE_ROOT_DIR/devlog"
  FOLDER="devlog/"
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/" "/opt/elsewhere/"
  local override="$FIXTURE_DIR/override-manifest.json"
  printf '{"note":"override","image":[{"provider":"pi","source":"src/libs/","destination":"/opt/sandbox/lib/"},{"provider":"pi","source":"src/libs/","destination":"/opt/elsewhere/data/"}],"cells":[]}\n' > "$override"
  assert_run 0 "$GATE --manifest $override --taxonomy $TAXONOMY --root $FIXTURE_ROOT_DIR" "a manifest override that the taxonomy covers is clean"
  assert_contains "$RUN_OUT" "3 placement(s)" "the summary counts the override manifest's placements, not the in-root manifest's"
}

test_an_override_taxonomy_is_the_document_the_rules_read() {
  fresh_fixture
  mkdir -p "$FIXTURE_ROOT_DIR/src/libs" "$FIXTURE_ROOT_DIR/devlog"
  FOLDER="devlog/"
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/"
  local override="$FIXTURE_DIR/override-tax.md"
  sed 's/^| the image, as a module payload/| the image, as a module payload [x](absent-target.md)/' "$TAXONOMY" > "$override"
  assert_run 1 "$GATE --manifest $MANIFEST --taxonomy $override --root $FIXTURE_ROOT_DIR" "an override taxonomy's link is checked through the index"
  assert_contains "$RUN_OUT" "missing-target" "the override taxonomy's broken link is reported"
}

test_a_change_scope_reports_only_the_closure_files_findings() {
  fresh_fixture
  mkdir -p "$FIXTURE_ROOT_DIR/src/libs" "$FIXTURE_ROOT_DIR/devlog"
  FOLDER="devlog/"
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/"
  printf '# other\n\n[bad](gone.md)\n' > "$FIXTURE_ROOT_DIR/devlog/other.md"
  printf '# notes\n' > "$FIXTURE_ROOT_DIR/src/libs/notes.md"
  git_change_fixture
  printf '# notes\n\n[bad](nope.md)\n' > "$FIXTURE_ROOT_DIR/src/libs/notes.md"
  assert_run 1 "$GATE --root $FIXTURE_ROOT_DIR --scope change --base HEAD" "a changed file's broken link fails change scope"
  assert_contains "$RUN_OUT" "nope.md" "the changed file's link is named"
  assert_not_contains "$RUN_OUT" "gone.md" "an untouched file's broken link is outside the closure"
  assert_run 1 "$GATE --root $FIXTURE_ROOT_DIR" "tree scope reports both links"
  assert_contains "$RUN_OUT" "gone.md" "tree scope reports the untouched file's broken link"
}

test_a_change_scope_drops_a_route_finding_until_its_documents_change() {
  fresh_fixture
  mkdir -p "$FIXTURE_ROOT_DIR/src/libs" "$FIXTURE_ROOT_DIR/devlog"
  FOLDER="devlog/"
  write_manifest "/opt/sandbox/lib/" "/opt/elsewhere/data/"
  write_taxonomy "/opt/sandbox/"
  printf '# notes\n' > "$FIXTURE_ROOT_DIR/src/libs/notes.md"
  git_change_fixture
  printf '# notes\n\nmore\n' > "$FIXTURE_ROOT_DIR/src/libs/notes.md"
  assert_run 0 "$GATE --root $FIXTURE_ROOT_DIR --scope change --base HEAD" "a change to an unrelated file does not report the route finding"
  assert_not_contains "$RUN_OUT" "/opt/elsewhere/data/" "the route finding is outside the change"
  assert_run 1 "$GATE --root $FIXTURE_ROOT_DIR" "tree scope reports the route finding"
  assert_contains "$RUN_OUT" "/opt/elsewhere/data/" "a change to the manifest reports the route finding"
  printf '\n' >> "$MANIFEST"
  assert_run 1 "$GATE --root $FIXTURE_ROOT_DIR --scope change --base HEAD" "a change to the manifest reports the route finding"
  assert_contains "$RUN_OUT" "/opt/elsewhere/data/" "the route finding is named when the manifest changed"
}

test_a_change_scope_drops_a_model_finding_until_its_documents_change() {
  fresh_fixture
  mkdir -p "$FIXTURE_ROOT_DIR/src/libs" "$FIXTURE_ROOT_DIR/devlog" "$FIXTURE_ROOT_DIR/tests/model/reach" "$FIXTURE_ROOT_DIR/tests/mutations"
  FOLDER="devlog/"
  write_manifest "/opt/sandbox/lib/"
  write_taxonomy "/opt/sandbox/"
  printf '# notes\n' > "$FIXTURE_ROOT_DIR/src/libs/notes.md"
  printf '%s\n' "$MODEL_CATALOG" > "$FIXTURE_ROOT_DIR/tests/mutations/catalog.jsonl"
  {
    printf '# Fixture findings\n\n'
    printf '<!-- BEGIN GENERATED: reach-findings -->\n'
    printf '| Finding | Rule | Fixture | Mutation |\n|---|---|---|---|\n'
    printf '%s\n' "$MODEL_ROWS"
    printf '<!-- END GENERATED: reach-findings -->\n'
  } > "$FIXTURE_ROOT_DIR/tests/model/reach/findings.md"
  {
    printf '\n<!-- BEGIN GENERATED: reach-findings -->\n'
    printf '| Finding | Rule | Fixture | Mutation |\n|---|---|---|---|\n'
    printf '%s\n' "$MODEL_ROWS" | sed 's/the routes and the mounts disagree/the routes agree/'
    printf '<!-- END GENERATED: reach-findings -->\n'
  } >> "$TAXONOMY"
  git_change_fixture
  printf '# notes\n\nmore\n' > "$FIXTURE_ROOT_DIR/src/libs/notes.md"
  assert_run 0 "$GATE --root $FIXTURE_ROOT_DIR --scope change --base HEAD" "a change to an unrelated file does not report the model finding"
  assert_not_contains "$RUN_OUT" "disagrees with" "the model finding is outside the change"
  assert_run 1 "$GATE --root $FIXTURE_ROOT_DIR" "tree scope reports the model finding"
  assert_contains "$RUN_OUT" "disagrees with" "the model finding is named in tree scope"
  printf '\n' >> "$FIXTURE_ROOT_DIR/tests/model/reach/findings.md"
  assert_run 1 "$GATE --root $FIXTURE_ROOT_DIR --scope change --base HEAD" "a change to the findings table reports the model finding"
  assert_contains "$RUN_OUT" "disagrees with" "the model finding is named when the findings table changed"
}

# git_change_fixture  --  commit the fixture root as a git repo so a case can
# change one file and run the gate with --scope change against HEAD.
git_change_fixture() {
  git -C "$FIXTURE_ROOT_DIR" init -q -b main
  git -C "$FIXTURE_ROOT_DIR" config user.email "test@fixture"
  git -C "$FIXTURE_ROOT_DIR" config user.name "Test Fixture"
  git -C "$FIXTURE_ROOT_DIR" add -A
  git -C "$FIXTURE_ROOT_DIR" commit -qm base
}

test_a_root_with_no_manifest_does_not_borrow_one() {
  local out
  mkdir -p "$FIXTURE_DIR/empty-root"
  out="$(node --input-type=module -e '
    import { repo_index } from "'"$REPO_ROOT"'/scripts/lint/index.mjs";
    const ix = repo_index(process.argv[1]);
    process.stdout.write(ix.manifest === undefined ? "none" : "borrowed");
  ' "$FIXTURE_DIR/empty-root")"
  assert_eq "$out" "none" "a root that declares no manifest gets no borrowed repository manifest"
}

run_test test_a_case_may_leave_a_file_behind
run_test test_the_next_case_starts_with_an_empty_root
run_test test_clean
run_test test_a_fragment_only_link_is_checked
run_test test_unmounted_destination_is_named
run_test test_empty_mount_is_named
run_test test_shipped_repository_folder_is_named
run_test test_missing_delivered_folder_is_named
run_test test_setup_route_is_named
run_test test_stated_setup_route_is_clean
run_test test_section_boundary
run_test test_the_command_line_reports_a_rule_the_markdown_gate_reports
run_test test_a_bound_model_is_clean
run_test test_a_finding_row_with_no_catalog_row_is_named
run_test test_an_empty_finding_cell_is_named
run_test test_a_drifted_render_is_named
run_test test_every_file_has_a_context
run_test test_a_missing_model_override_is_named
run_test test_a_missing_taxonomy_override_names_the_supplied_path
run_test test_an_unknown_scope_is_refused
run_test test_the_index_computes_seeded_from_directories
run_test test_check_file_index_rules_reads_seeded_from_the_index
run_test test_a_manifest_override_reaches_routes_and_placements
run_test test_an_override_taxonomy_is_the_document_the_rules_read
run_test test_a_change_scope_reports_only_the_closure_files_findings
run_test test_a_change_scope_drops_a_route_finding_until_its_documents_change
run_test test_a_change_scope_drops_a_model_finding_until_its_documents_change
run_test test_a_root_with_no_manifest_does_not_borrow_one

test_done "reach gate"
