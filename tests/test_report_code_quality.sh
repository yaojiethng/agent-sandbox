#!/usr/bin/env bash
# TEST_DEADLINE: 60
# tests/test_report_code_quality.sh
# Behavioural test for scripts/report_code_quality.mjs, the code-quality report.
#
# The fixture is a small hand-written tree, one fact per file, so every number
# the report prints is stated in the test and never measured from this
# repository. The report reads the tree and writes no file.
#
# Covers:
#   lines       -- code, comment and blank split
#   functions   -- declaration, arrow and nested arrow counted; a nested
#                  arrow's branches excluded from the outer function's count
#   interface   -- exports and the parameters of the exported functions
#   boundary    -- an ambient-state import is an edge, a file with none is pure
#   duplication -- a 5-line window repeated across files is reported
#   shell       -- a shell function, its branch count and its comment line
#   answer      -- two runs print the same JSON; a missing path refuses

set -uo pipefail

TEST_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$TEST_DIR/.." && pwd)"

source "$TEST_DIR/libs/test_common.sh"
test_setup

SCRIPT="$REPO_ROOT/scripts/report_code_quality.mjs"

# The fixture: three files with a known shape.
#   alpha.mjs  an exported function with a nested arrow, a named arrow and a
#              5-line block repeated in beta.mjs, and a node:fs import
#   beta.mjs   pure, one nested arrow holding the same 5-line block
#   gamma.sh   one shell function with a conditional
build_fixture() {
  local dir="$1"
  rm -rf "$dir"
  mkdir -p "$dir"
  cat > "$dir/alpha.mjs" <<'JS'
// two comment lines
// the second
import { readFileSync } from "node:fs";

export function alpha(a, b) {
  const inner = (x) => (x > 0 ? x : -x);
  if (a) return inner(b);
  return a;
}

export const shared = [1];

const helper = () => 1;

const block = () => {
  const first = 1;
  const second = 2;
  const third = first + second;
  return third;
};
JS
  cat > "$dir/beta.mjs" <<'JS'
export function beta(one, two) {
  const block = () => {
    const first = 1;
    const second = 2;
    const third = first + second;
    return third;
  };
  if (one === two) {
    return [1];
  }
  return [1];
}

export const shared = [1];
JS
  cat > "$dir/gamma.sh" <<'SH'
#!/usr/bin/env bash
# a shell comment
run_it() {
  if [ "$1" = "x" ]; then
    echo x
  fi
}
SH
}

json_report() {
  node "$SCRIPT" --json "$@"
}

# file_field OUT NAME KEY  --  one key of the file row whose path ends in NAME.
file_field() {
  node -e 'const d = JSON.parse(process.argv[1]); const f = d.files.find((x) => x.file.endsWith(process.argv[2])); const v = f[process.argv[3]]; console.log(Array.isArray(v) ? JSON.stringify(v) : v)' "$1" "$2" "$3"
}

summary_field() {
  node -e 'const d = JSON.parse(process.argv[1]); console.log(JSON.stringify(d.summary[process.argv[2]]))' "$1" "$2"
}

test_a_js_file_reports_its_line_split() {
  local d out
  d="$(get_fixture_dir)"
  build_fixture "$d"
  out="$(json_report "$d/alpha.mjs")"
  assert_eq "$(file_field "$out" alpha.mjs lines)" "21" "21 physical lines"
  assert_eq "$(file_field "$out" alpha.mjs comment)" "2" "two comment-only lines"
  assert_eq "$(file_field "$out" alpha.mjs blank)" "5" "five blank lines"
  assert_eq "$(file_field "$out" alpha.mjs code)" "14" "14 code lines"
}

test_functions_and_their_complexity_are_counted() {
  local d out
  d="$(get_fixture_dir)"
  build_fixture "$d"
  out="$(json_report "$d/alpha.mjs")"
  assert_eq "$(file_field "$out" alpha.mjs functions)" '[{"name":"alpha","line":5,"cc":2},{"name":"inner","line":6,"cc":2},{"name":"helper","line":13,"cc":1},{"name":"block","line":15,"cc":1}]' \
    "alpha, inner, helper and block are four functions; the nested ternary is inner's branch, not alpha's"
}

test_interface_counts_exports_and_params() {
  local d out
  d="$(get_fixture_dir)"
  build_fixture "$d"
  out="$(json_report "$d/beta.mjs")"
  assert_eq "$(file_field "$out" beta.mjs exports)" "2" "two exported declarations"
  assert_eq "$(file_field "$out" beta.mjs params)" "2" "beta takes two parameters"
}

test_boundary_names_an_edge_and_a_pure_file() {
  local d out
  d="$(get_fixture_dir)"
  build_fixture "$d"
  out="$(json_report "$d")"
  assert_eq "$(file_field "$out" alpha.mjs io)" '["node:fs"]' "an ambient import is named"
  assert_eq "$(file_field "$out" beta.mjs io)" "[]" "a file with no ambient import carries no io"
  assert_eq "$(file_field "$out" beta.mjs ambient)" "false" "a file with no ambient call is pure"
  assert_eq "$(summary_field "$out" pure_js)" "1" "one file in the fixture is pure"
}

test_duplication_reports_a_repeated_block() {
  local d out
  d="$(get_fixture_dir)"
  build_fixture "$d"
  out="$(json_report "$d")"
  assert_eq "$(summary_field "$out" duplicates | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{console.log(JSON.parse(s).length)})')" "2" \
    "the shared 6-line block is two repeated 5-line windows"
}

test_shell_functions_and_lines_are_counted() {
  local d out
  d="$(get_fixture_dir)"
  build_fixture "$d"
  out="$(json_report "$d/gamma.sh")"
  assert_eq "$(file_field "$out" gamma.sh functions)" '[{"name":"run_it","line":3,"cc":2}]' "one shell function with one branch counted"
  assert_eq "$(file_field "$out" gamma.sh comment)" "1" "a shell comment line is a comment"
}

test_two_runs_print_the_same_json() {
  local d first second
  d="$(get_fixture_dir)"
  build_fixture "$d"
  first="$(json_report "$d")"
  second="$(json_report "$d")"
  assert_eq "$first" "$second" "the report is deterministic"
}

test_a_missing_path_refuses() {
  local out rc
  out="$(node "$SCRIPT" "$FIXTURE_DIR/absent" --json 2>&1)"
  rc=$?
  assert_eq "$rc" "2" "a missing path is a failed run"
  assert_contains "$out" "no such path" "the refusal names the missing path"
}

run_test test_a_js_file_reports_its_line_split
run_test test_functions_and_their_complexity_are_counted
run_test test_interface_counts_exports_and_params
run_test test_boundary_names_an_edge_and_a_pure_file
run_test test_duplication_reports_a_repeated_block
run_test test_shell_functions_and_lines_are_counted
run_test test_two_runs_print_the_same_json
run_test test_a_missing_path_refuses

test_done
