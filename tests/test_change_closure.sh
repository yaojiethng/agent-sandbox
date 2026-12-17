#!/usr/bin/env bash
# TEST_DEADLINE: 30

set -uo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/libs/test_common.sh"
test_setup

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

run_closure() {
  node --input-type=module -e '
    import { tree_of } from "'"$REPO_ROOT"'/scripts/lint/tree.mjs";
    import { snapshot } from "'"$REPO_ROOT"'/scripts/lint/snapshot.mjs";
    import { change_closure, reach_closure } from "'"$REPO_ROOT"'/scripts/lint/change_closure.mjs";
    const [before, after, changes, mode] = process.argv.slice(1);
    const b = snapshot(tree_of(JSON.parse(before)));
    const a = snapshot(tree_of(JSON.parse(after)));
    const list = JSON.parse(changes);
    const out = mode === "reach" ? reach_closure(b, a, list) : [...change_closure(b, a, list)].sort();
    process.stdout.write(out.join("\n"));
  ' "$1" "$2" "$3" "$4"
}

test_untouched_link_is_outside_the_closure() {
  local out
  out="$(run_closure \
    '{"a.md":"[to b](b.md)","b.md":"# b","c.md":"[to b](b.md)"}' \
    '{"a.md":"[to b](b.md)","b.md":"# b","c.md":"[to b](b.md)\n\nchanged"}' \
    '[{"path":"c.md","status":"modified"}]' \
    change)"
  assert_eq "$out" "c.md" "the closure is c.md alone, not a.md's untouched link"
}

test_ref_a_changed_path_is_in_the_closure() {
  local out
  out="$(run_closure \
    '{"a.md":"[to b](b.md)","b.md":"# b","d.md":"# d"}' \
    '{"a.md":"[to b](b.md)","b.md":"# b\n\nmore","d.md":"# d"}' \
    '[{"path":"b.md","status":"modified"}]' \
    change)"
  assert_eq "$out" $'a.md\nb.md' "the closure is b.md and a.md, which references it"
}

test_deleted_path_is_in_the_closure_and_out_of_the_evaluation_set() {
  local out
  out="$(run_closure \
    '{"a.md":"[to b](b.md)","b.md":"# b"}' \
    '{"a.md":"[to b](b.md)"}' \
    '[{"path":"b.md","status":"deleted"}]' \
    reach)"
  assert_eq "$out" "a.md" "the reach set is a.md; b.md is deleted and not evaluated"
}

test_the_closure_is_not_the_whole_tree() {
  local out
  out="$(run_closure \
    '{"a.md":"[to b](b.md)","b.md":"# b","d.md":"# d"}' \
    '{"a.md":"[to b](b.md)","b.md":"# b\n\nmore","d.md":"# d"}' \
    '[{"path":"b.md","status":"modified"}]' \
    change)"
  assert_contains "$out" "a.md" "the closure holds the referrer"
  if [[ "$out" == *d.md* ]]; then
    fail "d.md references nothing changed and must not be in the closure"
  fi
}

test_a_backticked_mention_is_in_the_closure() {
  local out
  out="$(run_closure \
    '{"a.md":"see `docs/guide.md` for more","docs/guide.md":"# guide","z.md":"# z"}' \
    '{"a.md":"see `docs/guide.md` for more","docs/guide.md":"# guide\n\nmore","z.md":"# z"}' \
    '[{"path":"docs/guide.md","status":"modified"}]' \
    change)"
  assert_eq "$out" $'a.md\ndocs/guide.md' "the closure is the changed path and the file that mentions it"
}

run_test test_untouched_link_is_outside_the_closure
run_test test_ref_a_changed_path_is_in_the_closure
run_test test_deleted_path_is_in_the_closure_and_out_of_the_evaluation_set
run_test test_the_closure_is_not_the_whole_tree
run_test test_a_backticked_mention_is_in_the_closure

test_done "change closure"
