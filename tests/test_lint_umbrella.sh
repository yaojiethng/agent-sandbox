#!/usr/bin/env bash
# TEST_DEADLINE: 20
#   This file runs the real umbrella gate many times over, so its honest
#   runtime is about 4s and the 5s default leaves no headroom under parallel
#   dispatch. The declaration is a budget, not a licence: the file must stay
#   near this cost.

set -uo pipefail

TEST_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$TEST_DIR/.." && pwd)"

source "$TEST_DIR/libs/test_common.sh"
test_setup

LINT="$REPO_ROOT/scripts/lint.sh"
REPO_GATE="$REPO_ROOT/scripts/check_repo.sh"

read_gate_names() {
  sed -n '/^GATES=(/,/^)/p' "$1" \
    | sed -e 's/^GATES=(//' -e 's/)$//' \
    | tr '\n' ' '
}

make_frontmatter_fixture() {
  local root dir
  root="$FIXTURE_DIR/frontmatter_$$_$RANDOM"
  dir="$root/workflow/coding-agent/prompts"
  mkdir -p "$dir"
  printf '%s\n' "$@" > "$dir/broken.md"
  printf '%s\n' "$root"
}

LINT_RC=0
LINT_OUT=""

make_shellcheck_stub() {
  local dir="$1" count="$2" rc="${3:-0}"
  mkdir -p "$dir"
  cat > "$dir/shellcheck" <<EOF
#!/usr/bin/env bash
for _ in \$(seq 1 $count); do echo "  ^-- SC0000"; done
exit $rc
EOF
  chmod +x "$dir/shellcheck"
}

make_mdl_stub() {
  local dir="$1" rc="$2"
  mkdir -p "$dir"
  cat > "$dir/markdownlint-cli2" <<EOF
#!/usr/bin/env bash
echo ran >> "$dir/mdl.log"
echo "Linting: 2 files"
echo "Summary: 0 issues in 0 files"
if (( $rc != 0 )); then echo "fake.md:1 error MD000/test"; fi
exit $rc
EOF
  chmod +x "$dir/markdownlint-cli2"
}

run_lint() {
  local shell_warnings="$1" mdl_rc="$2"
  local bin="$FIXTURE_DIR/bin"
  make_shellcheck_stub "$bin" "$shell_warnings"
  make_mdl_stub "$bin" "$mdl_rc"
  rm -f "$bin/mdl.log"
  LINT_RC=0
  LINT_OUT=$(PATH="$bin:$PATH" bash "$LINT" 2>&1) || LINT_RC=$?
}

test_lint_passes_when_both_gates_pass() {
  run_lint 0 0
  assert_rc 0 "$LINT_RC" "both gates pass: lint exits 0"
}

test_lint_reports_shell_failure() {
  run_lint 2 0
  assert_rc 1 "$LINT_RC" "shell gate warns: lint exits 1 (verdict, not the count)"
}

test_lint_reports_markdown_failure() {
  run_lint 0 1
  assert_rc 1 "$LINT_RC" "markdown gate fails: lint exits 1"
}

test_lint_reports_both_gate_failures() {
  run_lint 3 1
  assert_rc 1 "$LINT_RC" "both gates fail: lint exits 1"
}

test_lint_runs_both_gates() {
  run_lint 1 1
  assert_file_exists "$FIXTURE_DIR/bin/mdl.log" "Markdown gate runs even after the shell gate fails"
}

test_missing_shellcheck_fails_closed() {
  local bin="$FIXTURE_DIR/bin_noshell"
  mkdir -p "$bin"
  local tool
  for tool in find sort grep dirname basename; do
    ln -sf "$(command -v "$tool")" "$bin/$tool"
  done
  local rc=0 out
  out=$(PATH="$bin" "$BASH" "$REPO_ROOT/scripts/check_shell.sh" 2>&1) || rc=$?
  assert_rc 1 "$rc" "absent shellcheck: the gate fails closed"
  assert_contains "$out" "shellcheck is not installed" \
      "absent shellcheck: the gate names the cause"
}

test_shellcheck_tool_failure_fails_closed() {
  local bin="$FIXTURE_DIR/bin_scfail"
  make_shellcheck_stub "$bin" 0 2
  local rc=0 out
  out=$(PATH="$bin:$PATH" bash "$REPO_ROOT/scripts/check_shell.sh" 2>&1) || rc=$?
  assert_rc 1 "$rc" "shellcheck exits 2: the gate fails closed"
  assert_contains "$out" "cannot run the gate" "shellcheck exits 2: the gate names the cause"
}

test_markdown_tool_absent_fails_closed() {
  local bin="$FIXTURE_DIR/bin_nomdl"
  mkdir -p "$bin"
  local tool
  for tool in find sort grep dirname basename; do
    ln -sf "$(command -v "$tool")" "$bin/$tool"
  done
  local rc=0 out
  out=$(HOME="$FIXTURE_DIR/nohome" PATH="$bin" "$BASH" "$REPO_ROOT/scripts/check_markdown.sh" 2>&1) || rc=$?
  assert_rc 1 "$rc" "markdownlint absent: the gate fails closed"
  assert_contains "$out" "markdownlint-cli2 is not installed" \
      "markdownlint absent: the gate names the cause"
}

test_shellcheck_directive_trap_is_named() {
  local bin="$FIXTURE_DIR/bin_scdir"
  mkdir -p "$bin"
  cat > "$bin/shellcheck" <<'EOF'
#!/usr/bin/env bash
printf "%s\n" "^-- SC1073 (error): Couldn't parse this shellcheck directive."
printf "%s\n" "^-- SC1072 (error): Expected '=' after directive key."
exit 1
EOF
  chmod +x "$bin/shellcheck"
  local rc=0 out
  out=$(PATH="$bin:$PATH" bash "$REPO_ROOT/scripts/check_shell.sh" 2>&1) || rc=$?
  assert_rc 1 "$rc" "directive trap: the gate fails closed"
  assert_contains "$out" "parsed as a directive" "directive trap: the gate names the cause"
}

test_shellcheck_prose_comment_flagged() {
  local bin="$FIXTURE_DIR/bin_scprose"
  make_shellcheck_stub "$bin" 0
  local fake="$FIXTURE_DIR/fakeroot_prose"
  mkdir -p "$fake/src" "$fake/scripts" "$fake/tests"
  printf '#!/usr/bin/env bash\n# shellcheck absent -- rc 1\necho ok\n' \
    > "$fake/scripts/demo.sh"
  local rc=0 out
  out=$(PATH="$bin:$PATH" SHELLCHECK_SCAN_ROOT="$fake" \
        bash "$REPO_ROOT/scripts/check_shell.sh" 2>&1) || rc=$?
  assert_rc 1 "$rc" "prose shellcheck comment: the gate fails"
  assert_contains "$out" "prose comment(s) whose first token" \
      "prose shellcheck comment: the gate names the cause"
}

test_shellcheck_real_directive_allowed() {
  local bin="$FIXTURE_DIR/bin_scdir_ok"
  make_shellcheck_stub "$bin" 0
  local fake="$FIXTURE_DIR/fakeroot_dird"
  mkdir -p "$fake/src" "$fake/scripts" "$fake/tests"
  printf '#!/usr/bin/env bash\n# shellcheck disable=SC2034 reason\nlocal x\n' \
    > "$fake/scripts/demo.sh"
  local rc=0
  PATH="$bin:$PATH" SHELLCHECK_SCAN_ROOT="$fake" \
    bash "$REPO_ROOT/scripts/check_shell.sh" >/dev/null 2>&1 || rc=$?
  assert_rc 0 "$rc" "real disable directive: the prose comment pass allows it"
}

test_shellcheck_plain_parse_error_is_not_the_directive_trap() {
  local bin="$FIXTURE_DIR/bin_scparse"
  mkdir -p "$bin"
  cat > "$bin/shellcheck" <<'EOF'
#!/usr/bin/env bash
printf "%s\n" "^-- SC1073 (error): Couldn't parse this if expression."
printf "%s\n" "^-- SC1072 (error): Expected 'fi'."
exit 1
EOF
  chmod +x "$bin/shellcheck"
  local rc=0 out
  out=$(PATH="$bin:$PATH" bash "$REPO_ROOT/scripts/check_shell.sh" 2>&1) || rc=$?
  assert_rc 1 "$rc" "plain parse error: the gate fails closed"
  if [[ "$out" == *"parsed as a directive"* ]]; then
    fail "plain parse error was misdiagnosed as the directive trap"
  else
    pass "plain parse error falls through to the generic message"
  fi
}

test_markdown_zero_lint_fails_closed() {
  local bin="$FIXTURE_DIR/bin_mdzero"
  mkdir -p "$bin"
  cat > "$bin/markdownlint-cli2" <<'EOF'
#!/usr/bin/env bash
printf 'Linting: 0 files\nSummary: 0 issues in 0 files\n'
exit 0
EOF
  chmod +x "$bin/markdownlint-cli2"
  local rc=0 out
  out=$(PATH="$bin:$PATH" bash "$REPO_ROOT/scripts/check_markdown.sh" 2>&1) || rc=$?
  assert_rc 1 "$rc" "markdown gate: zero files linted fails closed"
  assert_contains "$out" "no Markdown files were linted" \
      "markdown gate: the zero-lint case names the cause"
}

test_markdown_counts_linted_files() {
  local bin="$FIXTURE_DIR/bin_mdok"
  mkdir -p "$bin"
  cat > "$bin/markdownlint-cli2" <<'EOF'
#!/usr/bin/env bash
printf 'Linting: 3 files\nSummary: 0 issues in 0 files\n'
exit 0
EOF
  chmod +x "$bin/markdownlint-cli2"
  local rc=0
  PATH="$bin:$PATH" bash "$REPO_ROOT/scripts/check_markdown.sh" >/dev/null 2>&1 || rc=$?
  assert_rc 0 "$rc" "markdown gate: a run that linted files passes"
}

test_markdown_singular_lint_count_passes() {
  local bin="$FIXTURE_DIR/bin_md1"
  mkdir -p "$bin"
  cat > "$bin/markdownlint-cli2" <<'EOF'
#!/usr/bin/env bash
printf 'Linting: 1 file\nSummary: 0 issues in 0 files\n'
exit 0
EOF
  chmod +x "$bin/markdownlint-cli2"
  local rc=0 out
  out=$(PATH="$bin:$PATH" bash "$REPO_ROOT/scripts/check_markdown.sh" 2>&1) || rc=$?
  assert_rc 0 "$rc" "markdown gate: a single linted file passes (singular form)"
}

run_test test_lint_passes_when_both_gates_pass
run_test test_lint_reports_shell_failure
run_test test_lint_reports_markdown_failure
run_test test_lint_reports_both_gate_failures
run_test test_lint_runs_both_gates
test_shellcheck_missing_source_dir_fails_closed() {
  local fake="$FIXTURE_DIR/fakeroot_missing"
  mkdir -p "$fake/scripts" "$fake/tests"   # src/ deliberately absent
  local bin="$FIXTURE_DIR/bin_ok2"
  make_shellcheck_stub "$bin" 0
  local rc=0 out
  out=$(PATH="$bin:$PATH" SHELLCHECK_SCAN_ROOT="$fake" \
        bash "$REPO_ROOT/scripts/check_shell.sh" 2>&1) || rc=$?
  assert_rc 1 "$rc" "a missing scanned directory fails closed"
  assert_contains "$out" "is missing; cannot determine the file set" \
      "a missing scanned directory names the cause"
}

test_shellcheck_empty_file_set_fails_closed() {
  local fake="$FIXTURE_DIR/fakeroot_empty"
  mkdir -p "$fake/src" "$fake/scripts" "$fake/tests"
  local bin="$FIXTURE_DIR/bin_ok3"
  make_shellcheck_stub "$bin" 0
  local rc=0 out
  out=$(PATH="$bin:$PATH" SHELLCHECK_SCAN_ROOT="$fake" \
        bash "$REPO_ROOT/scripts/check_shell.sh" 2>&1) || rc=$?
  assert_rc 1 "$rc" "an empty file set fails closed"
  assert_contains "$out" "no shell files found" "an empty file set names the cause"
}

run_test test_shellcheck_missing_source_dir_fails_closed
run_test test_shellcheck_empty_file_set_fails_closed
run_test test_missing_shellcheck_fails_closed
run_test test_shellcheck_tool_failure_fails_closed
run_test test_shellcheck_directive_trap_is_named
run_test test_shellcheck_plain_parse_error_is_not_the_directive_trap
run_test test_shellcheck_prose_comment_flagged
run_test test_shellcheck_real_directive_allowed
run_test test_markdown_tool_absent_fails_closed
run_test test_markdown_zero_lint_fails_closed
run_test test_markdown_counts_linted_files
run_test test_markdown_singular_lint_count_passes

test_lint_gate_set_is_complete() {
  local gates g base f
  gates="$(read_gate_names "$LINT") $(read_gate_names "$REPO_GATE")"
  for g in check_shell.sh check_lib_contract.sh check_markdown.sh; do
    assert_contains "$gates" "$g" "GATES includes $g"
  done
  for g in check_reach.sh check_surface_table.sh; do
    assert_contains "$(read_gate_names "$REPO_GATE")" "$g" "the repository gate includes $g"
  done
  # check_*.sh invoked by other entry points (the repo Makefile, `/commit`),
  # never by either umbrella.
  local non_umbrella="check_lib_liveness.sh check_test_coverage.sh check_test_liveness.sh check_test_smoke.sh check_commit_message.sh check_repo.sh"
  for f in "$REPO_ROOT"/scripts/check_*.sh; do
    base=$(basename "$f")
    if [[ " $gates " == *" $base "* || " $non_umbrella " == *" $base "* ]]; then
      pass "check script classified: $base"
    else
      fail "$base is neither a GATES member nor classified as non-umbrella"
    fi
  done
}

test_lint_forwards_gate_output() {
  run_lint 2 0
  assert_contains "$LINT_OUT" "SC0000" "umbrella forwards the failing gate's findings"
  assert_contains "$LINT_OUT" "Lint: one or more gates failed" "umbrella prints its failure summary"
  run_lint 0 0
  assert_contains "$LINT_OUT" "Lint: clean in" "umbrella prints its clean summary"
  local declared
  declared=$(read_gate_names "$LINT" | wc -w)
  assert_contains "$LINT_OUT" "across $declared per-file gates" "clean summary names the gate count"
  assert_contains "$LINT_OUT" "Repo: clean in" "the repository gate's summary reaches the output"
}

test_markdown_finding_with_zero_status_fails() {
  local bin="$FIXTURE_DIR/bin_mdfinding"
  mkdir -p "$bin"
  cat > "$bin/markdownlint-cli2" <<'EOF'
#!/usr/bin/env bash
printf 'Linting: 2 files\nSummary: 1 issue in 2 files\nfake.md:1 error MD000/test\n'
exit 0
EOF
  chmod +x "$bin/markdownlint-cli2"
  local out rc=0
  out=$(PATH="$bin:$PATH" bash "$REPO_ROOT/scripts/check_markdown.sh" 2>&1) || rc=$?
  assert_rc 1 "$rc" "a finding with tool status 0 fails the gate"
  assert_contains "$out" "markdownlint: 1 finding(s)" "the printed finding count reaches the operator"
}

test_markdown_gate_runs_at_repo_root() {
  local bin="$FIXTURE_DIR/bin_mdcwd"
  mkdir -p "$bin"
  cat > "$bin/markdownlint-cli2" <<EOF
#!/usr/bin/env bash
printf '%s\n' "\$PWD" > "$bin/mdl.cwd"
printf 'Linting: 1 file\nSummary: 0 issues in 0 files\n'
exit 0
EOF
  chmod +x "$bin/markdownlint-cli2"
  ( cd "$FIXTURE_DIR" && PATH="$bin:$PATH" bash "$REPO_ROOT/scripts/check_markdown.sh" >/dev/null 2>&1 ) || true
  assert_eq "$(cat "$bin/mdl.cwd")" "$REPO_ROOT" "markdownlint runs from the repository root"
}

test_frontmatter_gate_passes_on_a_parsing_block() {
  local root out rc=0
  root=$(make_frontmatter_fixture '---' 'description: "Draft: a quoted value"' '---' '' '# Sequential Work')
  out=$(DOCUMENT_SHAPE_SCAN_ROOT="$root" bash "$REPO_ROOT/scripts/check_document_shape.sh" 2>&1) || rc=$?
  assert_rc 0 "$rc" "a parsing block passes the gate"
  assert_contains "$out" "Clean" "the clean verdict reaches the operator"
}

test_frontmatter_gate_names_the_offending_line() {
  local root out rc=0
  root=$(make_frontmatter_fixture '---' 'description: Draft - the shape: run a plan' '---' '' '# Sequential Work')
  out=$(DOCUMENT_SHAPE_SCAN_ROOT="$root" bash "$REPO_ROOT/scripts/check_document_shape.sh" 2>&1) || rc=$?
  assert_rc 1 "$rc" "an unquoted colon-space fails the gate"
  assert_contains "$out" "broken.md" "the finding names the file"
  assert_contains "$out" "offending line: description: Draft - the shape: run a plan" \
    "the finding quotes the offending line"
}

test_frontmatter_gate_skips_a_prompt_with_no_block() {
  local root out rc=0
  root=$(make_frontmatter_fixture '# Fan-Out Run' '' '## Purpose')
  out=$(DOCUMENT_SHAPE_SCAN_ROOT="$root" bash "$REPO_ROOT/scripts/check_document_shape.sh" 2>&1) || rc=$?
  assert_rc 0 "$rc" "a prompt with no frontmatter block is skipped, not flagged"
  assert_contains "$out" "clean across 1 instruction file(s)" "the file is collected and its block skipped"
}

test_frontmatter_gate_fails_closed_without_node() {
  local bin out rc=0
  bin="$FIXTURE_DIR/bin_nonode"
  mkdir -p "$bin"
  ln -sf "$(command -v dirname)" "$bin/dirname"
  ln -sf "$(command -v bash)" "$bin/bash"
  out=$(PATH="$bin" "$bin/bash" "$REPO_ROOT/scripts/check_document_shape.sh" 2>&1) || rc=$?
  assert_rc 1 "$rc" "no node on PATH fails the gate"
  assert_contains "$out" "node is not on PATH" "the missing dependency is named"
}

test_frontmatter_gate_fails_closed_without_manifest() {
  local root out rc=0
  root="$FIXTURE_DIR/frontmatter_nomanifest_$$_$RANDOM"
  mkdir -p "$root"
  out=$(DOCUMENT_SHAPE_MANIFEST_ROOT="$root" bash "$REPO_ROOT/scripts/check_document_shape.sh" 2>&1) || rc=$?
  assert_rc 1 "$rc" "a missing manifest fails the gate"
  assert_contains "$out" "cannot derive the instruction roots" "the missing declaration is named"
}

test_frontmatter_gate_scans_policy_files() {
  local root out rc=0
  root="$FIXTURE_DIR/frontmatter_policy_$$_$RANDOM"
  mkdir -p "$root/docs/policies"
  printf '%s\n' '---' 'description: Owns a rule: unquoted colon' '---' '' '# X Policy' \
    > "$root/docs/policies/x_policy.md"
  out=$(DOCUMENT_SHAPE_SCAN_ROOT="$root" bash "$REPO_ROOT/scripts/check_document_shape.sh" 2>&1) || rc=$?
  assert_rc 1 "$rc" "a malformed policy block fails the gate"
  assert_contains "$out" "x_policy.md" "the finding names the policy file"
}

test_frontmatter_gate_scans_project_convention_skills() {
  local root out rc=0
  root="$FIXTURE_DIR/frontmatter_agents_$$_$RANDOM"
  mkdir -p "$root/.agents/skills/task-list"
  printf '%s\n' '---' 'name: task-list' 'description: the roadmap and the changelog: their shape' '---' '' '# task-list' \
    > "$root/.agents/skills/task-list/SKILL.md"
  out=$(DOCUMENT_SHAPE_SCAN_ROOT="$root" bash "$REPO_ROOT/scripts/check_document_shape.sh" 2>&1) || rc=$?
  assert_rc 1 "$rc" "a malformed convention-skill block fails the gate"
  assert_contains "$out" ".agents/skills/task-list/SKILL.md" "the finding names the convention-skill"
}

test_frontmatter_gate_covers_every_declared_instruction_root() {
  local root out rc=0 rel count=0 rels
  rels=$( cd "$REPO_ROOT" && node --input-type=module -e '
    import { load_manifest, manifest_rows } from "./src/build/container-interface.mjs";
    const sources = manifest_rows(load_manifest(process.cwd()), "cells")
      .flatMap((cell) => cell.sources ?? []);
    const roots = [...sources, ".agents/skills", ".agents/prompts"].map((root) => root.replace(/\/+$/, ""));
    process.stdout.write([...new Set(roots)].join("\n"));
  ' ) || return 1
  root="$FIXTURE_DIR/frontmatter_roots_$$_$RANDOM"
  while IFS= read -r rel; do
    [ -n "$rel" ] || continue
    rel="${rel%/}/a.md"
    mkdir -p "$root/$(dirname "$rel")"
    printf '%s\n' '---' 'description: shape: unquoted colon' '---' '' '# a' > "$root/$rel"
    count=$((count + 1))
  done <<< "$rels"
  out=$(DOCUMENT_SHAPE_SCAN_ROOT="$root" bash "$REPO_ROOT/scripts/check_document_shape.sh" 2>&1) || rc=$?
  assert_rc 1 "$rc" "a malformed block in every declared instruction root fails the gate"
  assert_contains "$out" "$count finding(s) across" "every declared instruction root is scanned"
  while IFS= read -r rel; do
    [ -n "$rel" ] || continue
    assert_contains "$out" "${rel%/}/a.md:" "the finding names ${rel%/}/a.md"
  done <<< "$rels"
}

test_every_registered_rule_is_enabled() {
  local out
  out=$( cd "$REPO_ROOT" && node --input-type=module -e '
    import settings from "./.markdownlint-cli2.mjs";
    import { pathToFileURL } from "node:url";
    import { resolve } from "node:path";
    const cfg = settings?.config ?? {};
    const enabled = Object.entries(cfg)
      .filter(([k, v]) => k !== "default" && v !== false)
      .map(([k]) => k);
    const registered = new Set();
    for (const ref of settings?.customRules ?? []) {
      try {
        const mod = await import(pathToFileURL(resolve(ref)).href);
        for (const rule of mod.default ?? []) {
          for (const n of rule?.names ?? []) registered.add(n);
        }
      } catch {
        process.stdout.write("unloadable:" + ref);
        process.exit(0);
      }
    }
    const silent = [...registered].filter((n) => !enabled.includes(n));
    process.stdout.write(silent.length === 0 ? "ok" : "not-enabled:" + silent.join(","));
  ' 2>&1);
  assert_eq "$out" "ok" "every rule registered in customRules is enabled in the config"
}

run_test test_every_registered_rule_is_enabled
run_test test_lint_gate_set_is_complete
run_test test_lint_forwards_gate_output
test_frontmatter_gate_requires_a_reader_on_a_shipping_document() {
  local root out rc=0
  root="$FIXTURE_DIR/frontmatter_reader_$$_$RANDOM"
  mkdir -p "$root/docs/reference"
  printf '%s\n' '# Undeclared' '' 'Prose.' > "$root/docs/reference/undeclared.md"
  out=$(DOCUMENT_SHAPE_SCAN_ROOT="$root" DOCUMENT_SHAPE_SHIPPED_ROOTS="docs/reference" bash "$REPO_ROOT/scripts/check_document_shape.sh" 2>&1) || rc=$?
  assert_rc 1 "$rc" "a shipping document with no reader fails the gate"
  assert_contains "$out" "undeclared.md frontmatter: no frontmatter" "the finding names the file and the reason"
}

test_frontmatter_gate_rejects_a_maintainer_only_shipping_document() {
  local root out rc=0
  root="$FIXTURE_DIR/frontmatter_maintainer_$$_$RANDOM"
  mkdir -p "$root/docs/reference"
  printf '%s\n' '---' 'reader: [maintainer]' '---' '' '# Maintainer Only' > "$root/docs/reference/maintainer_only.md"
  out=$(DOCUMENT_SHAPE_SCAN_ROOT="$root" DOCUMENT_SHAPE_SHIPPED_ROOTS="docs/reference" bash "$REPO_ROOT/scripts/check_document_shape.sh" 2>&1) || rc=$?
  assert_rc 1 "$rc" "a maintainer-only shipping document fails the gate"
  assert_contains "$out" "does not ship" "the finding states the consequence"
}

test_frontmatter_gate_accepts_a_declared_reader() {
  local root out rc=0
  root="$FIXTURE_DIR/frontmatter_ok_$$_$RANDOM"
  mkdir -p "$root/docs/reference"
  printf '%s\n' '---' 'reader: [agent, operator]' '---' '' '# Declared' > "$root/docs/reference/declared.md"
  out=$(DOCUMENT_SHAPE_SCAN_ROOT="$root" DOCUMENT_SHAPE_SHIPPED_ROOTS="docs/reference" bash "$REPO_ROOT/scripts/check_document_shape.sh" 2>&1) || rc=$?
  assert_rc 0 "$rc" "a declared reader passes the gate"
  assert_contains "$out" "1 shipping document(s)" "the verdict counts the shipping documents"
}

test_frontmatter_gate_rejects_a_non_boolean_disable_field() {
  local root out rc=0
  root="$FIXTURE_DIR/frontmatter_flag_$$_$RANDOM"
  mkdir -p "$root/.agents/skills/x"
  printf '%s\n' '---' 'name: x' 'description: a skill' 'disable-model-invocation: yes' '---' '' '# x' \
    > "$root/.agents/skills/x/SKILL.md"
  out=$(DOCUMENT_SHAPE_SCAN_ROOT="$root" bash "$REPO_ROOT/scripts/check_document_shape.sh" 2>&1) || rc=$?
  assert_rc 1 "$rc" "a non-boolean disable-model-invocation fails the gate"
  assert_contains "$out" "disable-model-invocation is" "the finding names the field"
}

test_frontmatter_gate_accepts_a_boolean_disable_field() {
  local root out rc=0
  root="$FIXTURE_DIR/frontmatter_flag_ok_$$_$RANDOM"
  mkdir -p "$root/.agents/skills/x"
  printf '%s\n' '---' 'name: x' 'description: a skill' 'disable-model-invocation: true' '---' '' '# x' \
    > "$root/.agents/skills/x/SKILL.md"
  out=$(DOCUMENT_SHAPE_SCAN_ROOT="$root" bash "$REPO_ROOT/scripts/check_document_shape.sh" 2>&1) || rc=$?
  assert_rc 0 "$rc" "a boolean disable-model-invocation passes the gate"
}

run_test test_markdown_finding_with_zero_status_fails
run_test test_markdown_gate_runs_at_repo_root
run_test test_frontmatter_gate_passes_on_a_parsing_block
run_test test_frontmatter_gate_names_the_offending_line
run_test test_frontmatter_gate_skips_a_prompt_with_no_block
run_test test_frontmatter_gate_fails_closed_without_node
run_test test_frontmatter_gate_fails_closed_without_manifest
run_test test_frontmatter_gate_scans_policy_files
run_test test_frontmatter_gate_scans_project_convention_skills
run_test test_frontmatter_gate_covers_every_declared_instruction_root
run_test test_frontmatter_gate_requires_a_reader_on_a_shipping_document
run_test test_frontmatter_gate_rejects_a_maintainer_only_shipping_document
run_test test_frontmatter_gate_accepts_a_declared_reader
run_test test_frontmatter_gate_rejects_a_non_boolean_disable_field
run_test test_frontmatter_gate_accepts_a_boolean_disable_field

test_done
