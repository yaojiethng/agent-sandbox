#!/usr/bin/env bash
# TEST_DEADLINE: 60
# tests/test_feedback_append.sh
# Behavioural tests for .agents/skills/feedback/scripts/append.sh.
#
# Covers:
#   appends one fixed-format [A] entry after existing content
#   a second append preserves the first entry
#   --legacy records the earlier fix
#   invalid input is refused and leaves the record unchanged

set -uo pipefail

TEST_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$TEST_DIR/.." && pwd)"

source "$TEST_DIR/libs/test_common.sh"
test_setup

SCRIPT="$REPO_ROOT/.agents/skills/feedback/scripts/append.sh"

make_root() {
  local dir="$1"
  mkdir -p "$dir/.agents/skills/feedback/scripts" "$dir/devlog"
  cp "$SCRIPT" "$dir/.agents/skills/feedback/scripts/append.sh"
  printf '# Agent Feedback\n\nExisting entry.\n' > "$dir/devlog/AGENT_FEEDBACK.md"
}

run_append() {
  local root="$1" body="$2"
  shift 2
  printf '%s' "$body" | bash "$root/.agents/skills/feedback/scripts/append.sh" "$@" >/dev/null 2>&1
  APPEND_RC=$?
}

test_appends_fixed_entry() {
  local root="$FIXTURE_DIR/root"
  make_root "$root"
  run_append "$root" "What happened." --title "A title" --scoped "file.sh" --mitigation "a test"
  assert_rc 0 "$APPEND_RC" "the append succeeds"
  local record; record="$(cat "$root/devlog/AGENT_FEEDBACK.md")"
  assert_contains "$record" "Existing entry." "existing content is kept"
  local heading; heading="$(grep -E '^## \[A\] [0-9]{4}-[0-9]{2}-[0-9]{2}  --  A title$' <<<"$record" || true)"
  assert_not_empty "$heading" "the heading has the fixed shape"
  assert_contains "$record" "state: open" "state is open"
  assert_contains "$record" "scoped: file.sh" "scoped is written"
  assert_contains "$record" "legacy: none" "legacy defaults to none"
  assert_contains "$record" "mitigation: a test" "mitigation is written"
  assert_contains "$record" "What happened." "the body is written"
}

test_second_append_preserves_first() {
  local root="$FIXTURE_DIR/root"
  make_root "$root"
  run_append "$root" "First body." --title "First" --scoped "a.sh" --mitigation "none"
  run_append "$root" "Second body." --title "Second" --scoped "b.sh" --mitigation "none"
  assert_rc 0 "$APPEND_RC" "the second append succeeds"
  local record; record="$(cat "$root/devlog/AGENT_FEEDBACK.md")"
  assert_eq "$(grep -c '^## \[A\] ' <<<"$record")" "2" "two entries are present"
  assert_contains "$record" "First body." "the first entry is preserved"
  assert_contains "$record" "Second body." "the second entry is present"
}

test_legacy_is_recorded() {
  local root="$FIXTURE_DIR/root"
  make_root "$root"
  run_append "$root" "Again." --title "Recurrence" --scoped "a.sh" --mitigation "none" --legacy "earlier fix"
  assert_rc 0 "$APPEND_RC" "the append succeeds"
  assert_contains "$(cat "$root/devlog/AGENT_FEEDBACK.md")" "legacy: earlier fix" "the legacy value is written"
}

test_refusal_leaves_record_unchanged() {
  local root="$FIXTURE_DIR/root"
  make_root "$root"
  local before; before="$(cat "$root/devlog/AGENT_FEEDBACK.md")"
  run_append "$root" "Body." --title "" --scoped "a.sh" --mitigation "none"
  assert_ne 0 "$APPEND_RC" "an empty title is refused"
  run_append "$root" "Body." --title $'two\nlines' --scoped "a.sh" --mitigation "none"
  assert_ne 0 "$APPEND_RC" "a multiline title is refused"
  run_append "$root" "   " --title "Title" --scoped "a.sh" --mitigation "none"
  assert_ne 0 "$APPEND_RC" "an empty body is refused"
  assert_eq "$(cat "$root/devlog/AGENT_FEEDBACK.md")" "$before" "the record is unchanged"
}

run_test test_appends_fixed_entry
run_test test_second_append_preserves_first
run_test test_legacy_is_recorded
run_test test_refusal_leaves_record_unchanged

test_done feedback_append
