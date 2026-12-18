#!/usr/bin/env bash
# TEST_DEADLINE: 30

set -uo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/libs/test_common.sh"
test_setup

MARKDOWN="$REPO_ROOT/scripts/lint/markdown.mjs"

ask() {
  node --input-type=module -e '
    import { document } from "'"$MARKDOWN"'";
    const [what, text] = process.argv.slice(1);
    const doc = document(text);
    if (what === "fences") process.stdout.write(JSON.stringify(doc.fences));
    else if (what === "lines") process.stdout.write(JSON.stringify(doc.lines.map((l) => l.number)));
    else if (what === "prose") process.stdout.write(JSON.stringify(doc.lines.map((l) => l.prose)));
    else if (what === "spans") process.stdout.write(JSON.stringify(doc.spans));
    else if (what === "rows") process.stdout.write(JSON.stringify(doc.rows));
  ' "$1" "$2"
}

test_nested_fence_is_one_block() {
  local text=$'````markdown\n```js\nx\n```\n````\nafter\n'
  assert_eq "$(ask fences "$text")" '[{"start":0,"end":4}]' 'a four-backtick fence holds the three-backtick block inside it'
  assert_eq "$(ask lines "$text")" '[6,7]' 'the lines inside the nested fence are code'
}

test_blockquote_fence_is_a_block() {
  local text=$'> quote\n>\n> ```bash\n> x\n> ```\n\nafter\n'
  assert_eq "$(ask fences "$text")" '[{"start":2,"end":4}]' 'a fence inside a blockquote is a block'
  assert_eq "$(ask lines "$text")" '[1,2,6,7,8]' 'its lines are code'
}

test_unclosed_fence_runs_to_the_end() {
  local text=$'a\n\n```js\nx\n\ny\n'
  assert_eq "$(ask fences "$text")" '[{"start":2,"end":6}]' 'an unclosed fence closes at the last line'
  assert_eq "$(ask lines "$text")" '[1,2,7]' 'the tail is code and the final empty line is not'
}

test_shorter_closing_run_does_not_close() {
  local text=$'````\n```\nx\n````\nafter\n'
  assert_eq "$(ask fences "$text")" '[{"start":0,"end":3}]' 'a run shorter than the opener does not close the fence'
}

test_code_span_takes_its_line() {
  local text=$'a `one` b ``two ` tick`` c\n'
  assert_eq "$(ask spans "$text")" '[{"text":"one","line":1},{"text":"two ` tick","line":1}]' 'a code span keeps its line and its content without backticks'
}

test_prose_drops_code_and_comments() {
  local text=$'a `x` b <!-- c --> d <tag> e\n'
  assert_eq "$(ask prose "$text")" '["a  b  d <tag> e",""]' 'inline code and an HTML comment leave the prose; a tag stays'
}

test_table_cell_keeps_an_escaped_pipe() {
  local text=$'| a | b |\n|---|---|\n| `x \\| y` | z |\n'
  assert_eq "$(ask rows "$text")" '[{"line":1,"cells":["a","b"]},{"line":3,"cells":["`x | y`","z"]}]' 'a table cell keeps its escaped pipe decoded and does not split on it'
}

test_a_broken_table_is_no_table() {
  local text=$'| a | b | c |\n|---|---|\n| x | y | z |\n'
  assert_eq "$(ask rows "$text")" '[]' 'a delimiter row that does not match the header leaves no table'
}

test_same_text_answers_alike() {
  local text=$'a `x`\n'
  assert_eq "$(ask spans "$text")" "$(ask spans "$text")" 'the same text yields the same record'
}

run_test test_nested_fence_is_one_block
run_test test_blockquote_fence_is_a_block
run_test test_unclosed_fence_runs_to_the_end
run_test test_shorter_closing_run_does_not_close
run_test test_code_span_takes_its_line
run_test test_prose_drops_code_and_comments
run_test test_table_cell_keeps_an_escaped_pipe
run_test test_a_broken_table_is_no_table
run_test test_same_text_answers_alike

test_done
