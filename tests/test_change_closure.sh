#!/usr/bin/env bash
# TEST_DEADLINE: 30

set -uo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/libs/test_common.sh"
test_setup

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

run_closure() {
  node --input-type=module -e '
    import { load_manifest_text } from "'"$REPO_ROOT"'/src/build/container-interface.mjs";
    const MANIFEST_REL = "src/build/container-interface.json";
    const file_walk_of = (entries, dirs = []) => [Object.keys(entries).sort(), dirs];
    const file_read_of = (entries) => {
      const files = new Map();
      for (const [path, text] of Object.entries(entries)) if (path.endsWith(".md") && text !== null) files.set(path, text);
      return [files, Object.prototype.hasOwnProperty.call(entries, MANIFEST_REL) ? load_manifest_text(entries[MANIFEST_REL]) : undefined];
    };
    import { change_closure, reach_closure } from "'"$REPO_ROOT"'/scripts/lint/change_closure.mjs";
    const [before, after, changes, mode] = process.argv.slice(1);
    const b = file_read_of(JSON.parse(before));
    const a = file_walk_of(JSON.parse(after));
    const list = JSON.parse(changes);
    const out = mode === "reach" ? reach_closure(b, a, list) : [...change_closure(b, list)].sort();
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

test_a_bad_rev_is_an_error_from_the_git_edge() {
  local repo out
  repo="$FIXTURE_DIR/repo"
  mkdir -p "$repo"
  git -C "$repo" init -q -b main
  git -C "$repo" config user.email t@t.local
  git -C "$repo" config user.name t
  printf '# x\n' > "$repo/x.md"
  git -C "$repo" add -A
  git -C "$repo" commit -qm init
  out="$(node --input-type=module -e '
    import { changes } from "'"$REPO_ROOT"'/scripts/lint/git_tree.mjs";
    changes(process.argv[1], "no-such-rev");
    process.stdout.write("returned");
  ' "$repo" 2>&1)"
  assert_contains "$out" "no-such-rev" "a bad revision names the revision it could not resolve"
  assert_not_contains "$out" "returned" "a bad revision does not return an empty change set"
}

test_a_relative_link_in_a_subdirectory_reaches_the_closure() {
  local out
  out="$(run_closure \
    '{"devlog/a.md":"[to b](../docs/b.md)","docs/b.md":"# b","z.md":"# z"}' \
    '{"devlog/a.md":"[to b](../docs/b.md)","docs/b.md":"# b\n\nmore","z.md":"# z"}' \
    '[{"path":"docs/b.md","status":"modified"}]' \
    change)"
  assert_eq "$out" $'devlog/a.md\ndocs/b.md' "a relative link resolves against the referring file's directory"
}

test_a_relative_backticked_mention_reaches_the_closure() {
  local out
  out="$(run_closure \
    '{"devlog/a.md":"see `../docs/b.md`","docs/b.md":"# b","z.md":"# z"}' \
    '{"devlog/a.md":"see `../docs/b.md`","docs/b.md":"# b\n\nmore","z.md":"# z"}' \
    '[{"path":"docs/b.md","status":"modified"}]' \
    change)"
  assert_eq "$out" $'devlog/a.md\ndocs/b.md' "a relative backticked mention resolves against the referring file's directory"
}

test_a_fenced_mention_is_outside_the_closure() {
  local out
  out="$(run_closure \
    '{"a.md":"```\nsee `docs/guide.md`\n```","docs/guide.md":"# guide","z.md":"# z"}' \
    '{"a.md":"```\nsee `docs/guide.md`\n```","docs/guide.md":"# guide\n\nmore","z.md":"# z"}' \
    '[{"path":"docs/guide.md","status":"modified"}]' \
    change)"
  assert_eq "$out" "docs/guide.md" "a backticked path inside a fenced block does not reach the closure"
}

test_an_untracked_file_is_an_added_change() {
  local repo out
  repo="$FIXTURE_DIR/repo"
  mkdir -p "$repo"
  git -C "$repo" init -q -b main
  git -C "$repo" config user.email t@t.local
  git -C "$repo" config user.name t
  printf '# x\n' > "$repo/x.md"
  git -C "$repo" add -A
  git -C "$repo" commit -qm init
  printf '# new\n' > "$repo/new.md"
  out="$(node --input-type=module -e '
    import { changes } from "'"$REPO_ROOT"'/scripts/lint/git_tree.mjs";
    const list = changes(process.argv[1], "HEAD");
    process.stdout.write(list.filter((change) => change.path === "new.md").map((change) => change.status).join(","));
  ' "$repo")"
  assert_eq "$out" "added" "an untracked file joins the change set as added"
}

test_a_url_in_a_code_span_is_not_a_repository_path() {
  local out
  out="$(run_closure \
    '{"a.md":"see `https://e.test/docs/guide.md`","https:/e.test/docs/guide.md":"# guide"}' \
    '{"a.md":"see `https://e.test/docs/guide.md`","https:/e.test/docs/guide.md":"# guide\n\nmore"}' \
    '[{"path":"https:/e.test/docs/guide.md","status":"modified"}]' \
    change)"
  assert_eq "$out" "https:/e.test/docs/guide.md" "a URL inside a code span names no repository path"
}

test_a_code_span_token_drops_trailing_punctuation() {
  local out
  out="$(run_closure \
    '{"a.md":"see `docs/guide.md,` for more","docs/guide.md":"# guide"}' \
    '{"a.md":"see `docs/guide.md,` for more","docs/guide.md":"# guide\n\nmore"}' \
    '[{"path":"docs/guide.md","status":"modified"}]' \
    change)"
  assert_eq "$out" $'a.md\ndocs/guide.md' "a code-span path written with punctuation beside it still reaches the closure"
}

run_test test_a_fenced_mention_is_outside_the_closure
run_test test_an_untracked_file_is_an_added_change
run_test test_a_relative_link_in_a_subdirectory_reaches_the_closure
run_test test_a_relative_backticked_mention_reaches_the_closure
run_test test_a_bad_rev_is_an_error_from_the_git_edge
run_test test_untouched_link_is_outside_the_closure
run_test test_ref_a_changed_path_is_in_the_closure
run_test test_deleted_path_is_in_the_closure_and_out_of_the_evaluation_set
run_test test_the_closure_is_not_the_whole_tree
run_test test_a_backticked_mention_is_in_the_closure
run_test test_a_url_in_a_code_span_is_not_a_repository_path
run_test test_a_code_span_token_drops_trailing_punctuation

test_done "change closure"
