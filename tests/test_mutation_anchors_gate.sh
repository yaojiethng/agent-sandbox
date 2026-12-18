#!/usr/bin/env bash
# TEST_DEADLINE: 30
#
# Each test builds a fixture tree with its own catalog and baseline under
# $FIXTURE_DIR and points the gate at it with MUTATION_ANCHORS_ROOT.

set -uo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/libs/test_common.sh"
test_setup

GATE="$REPO_ROOT/scripts/check_mutation_anchors.sh"

write_fixture() {
  local line="$1"
  mkdir -p "$FIXTURE_DIR/scripts/lint" "$FIXTURE_DIR/tests/mutations"
  printf 'const anchor = "the old text";\n' > "$FIXTURE_DIR/scripts/lint/subject.mjs"
  printf '{"schema":1}\n%s\n' "$line" > "$FIXTURE_DIR/tests/mutations/catalog.jsonl"
}

run_gate() {
  RUN_OUT="$(cd "$FIXTURE_DIR" && MUTATION_ANCHORS_ROOT="$FIXTURE_DIR" bash "$GATE" "$@" 2>&1)"
  RUN_RC=$?
}

test_a_fresh_anchor_is_clean() {
  write_fixture '{"id":1,"name":"R1","subject":"scripts/lint/subject.mjs","old":"const anchor = \"the old text\";","new":"const anchor = null;"}'
  run_gate --update
  run_gate
  assert_rc 0 "$RUN_RC" "an anchor the subject still holds is clean"
  assert_contains "$RUN_OUT" "clean, 0 baselined" "the clean run reports no baselined rows"
}

test_a_stale_row_is_a_finding() {
  write_fixture '{"id":2,"name":"R2","subject":"scripts/lint/subject.mjs","old":"const anchor = \"missing text\";","new":"const anchor = null;"}'
  printf '# baseline\n' > "$FIXTURE_DIR/scripts/lint/mutation-anchors.baseline"
  run_gate
  assert_rc 1 "$RUN_RC" "an anchor the subject no longer holds fails the gate"
  assert_contains "$RUN_OUT" "STALE 2 R2" "the stale row is named by id and name"
}

test_a_baselined_stale_row_is_clean_until_it_is_repointed() {
  write_fixture '{"id":2,"name":"R2","subject":"scripts/lint/subject.mjs","old":"const anchor = \"missing text\";","new":"const anchor = null;"}'
  run_gate --update
  run_gate
  assert_rc 0 "$RUN_RC" "a baselined stale row does not fail the gate"
  assert_contains "$RUN_OUT" "1 baselined" "the baselined count is reported"
}

test_a_repointed_row_leaves_the_baseline_as_pruinable() {
  write_fixture '{"id":2,"name":"R2","subject":"scripts/lint/subject.mjs","old":"const anchor = \"missing text\";","new":"const anchor = null;"}'
  run_gate --update
  write_fixture '{"id":2,"name":"R2","subject":"scripts/lint/subject.mjs","old":"const anchor = \"the old text\";","new":"const anchor = null;"}'
  run_gate
  assert_rc 1 "$RUN_RC" "a baseline entry with no stale row left fails the gate"
  assert_contains "$RUN_OUT" "PRUNABLE 2" "the entry is named pruinable"
}

test_a_control_row_is_not_anchored() {
  write_fixture '{"id":900,"name":"CTRL-x","subject":"scripts/lint/subject.mjs","control":true,"source":"catalog-control"}'
  run_gate --update
  run_gate
  assert_rc 0 "$RUN_RC" "a control row carries no anchor and is not flagged"
}

test_this_repository_is_clean() {
  RUN_OUT="$(cd "$REPO_ROOT" && bash "$GATE" 2>&1)"
  RUN_RC=$?
  assert_rc 0 "$RUN_RC" "the shipped catalog passes its own anchor gate"
}

test_a_malformed_catalog_line_is_refused() {
  write_fixture '{"id":1,"name":"R1","subject":"scripts/lint/subject.mjs","old":"const anchor = \"the old text\";","new":"const anchor = null;"}'
  printf 'not json\n' >> "$FIXTURE_DIR/tests/mutations/catalog.jsonl"
  run_gate
  assert_rc 1 "$RUN_RC" "a catalog line that does not parse fails the gate"
  assert_contains "$RUN_OUT" "does not parse" "the malformed line is named as unparseable"
}

run_test test_this_repository_is_clean
run_test test_a_fresh_anchor_is_clean
run_test test_a_stale_row_is_a_finding
run_test test_a_baselined_stale_row_is_clean_until_it_is_repointed
run_test test_a_repointed_row_leaves_the_baseline_as_pruinable
run_test test_a_control_row_is_not_anchored
run_test test_a_malformed_catalog_line_is_refused

test_done "mutation anchors gate"
