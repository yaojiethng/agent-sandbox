#!/usr/bin/env bash
# tests/test_change_closure.sh
# TEST_DEADLINE: 30
# The closure laws, over literal snapshots built through the tree edge:
#
#   C1  a link whose from-file and target are both untouched is not in the closure
#   C2  a change's closure is the changed paths plus every file that references
#       one of them in the before-state
#   C3  a deleted path is in the closure but not in the reach evaluation set
#   C4  the closure is not the whole tree: a file that references nothing changed
#       is absent
#
# Each case builds two snapshots from a literal map, runs change_closure or
# reach_closure over a change list, and asserts the set. The positive cases and
# the negative control together fail a closure that returned every path or none.

set -uo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/libs/test_common.sh"
test_setup

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# run_closure BEFORE AFTER CHANGES MODE -- the closure as one path per line.
# BEFORE, AFTER and CHANGES are JSON literals; MODE is `change` or `reach`.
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
  # c.md changed; nothing references c.md. a.md's link to the untouched b.md
  # stays out of the closure: the closure is only the changed path.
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
