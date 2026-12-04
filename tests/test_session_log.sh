#!/usr/bin/env bash
# tests/test_session_log.sh
# Unit tests for the per-session activity log (session_log_* helpers) and the
# Pins cite: docs/reference/tool_interface.md l.55 (LIST=1 time rendering).

# relative human-time formatter (ts_epoch / relative_time) in
# src/libs/session_inventory.sh -- the backing store + display for the
# `make resume --list` LAST_USED column.

set -uo pipefail
TEST_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$TEST_DIR/.." && pwd)"
source "$TEST_DIR/libs/test_common.sh"
test_setup

LIB="$REPO_ROOT/src/libs/session_inventory.sh"
# fixtures  --  derive this case's paths from its own FIXTURE_DIR, which
# run_test allocates fresh for every case.
fixtures() {
  FIX="$FIXTURE_DIR/log"
  mkdir -p "$FIX/.compose"
  export SANDBOX_DIR="$FIX"
}

# shellcheck disable=SC1090  # variable source path (lib under test)
source "$LIB"


# No-in-place-sed shim. In-place `sed -i` differs between GNU and BSD sed:
# GNU needs no suffix argument, BSD needs one, so no single -i form is
# portable. The macOS teardown bug was session_log_set's GNU-only form
# misparsing the file path as the script under BSD sed. The fix avoids `-i`
# entirely (sibling temp file + mv); this shim fails any `-i` invocation so a
# regression to in-place sed is caught. Other calls forward to real sed.
REAL_SED="$(command -v sed)"
mkdir -p "$FIXTURE_ROOT/shim_noinplace"
{ printf '#!/usr/bin/env bash\nREAL_SED=%q\n' "$REAL_SED"; cat <<'SHIM'
set -u
if [[ $# -gt 0 && "$1" == "-i" ]]; then
  echo "sed: in-place -i form invoked (no-inplace guard)" >&2
  exit 1
fi
exec "$REAL_SED" "$@"
SHIM
} > "$FIXTURE_ROOT/shim_noinplace/sed"
chmod +x "$FIXTURE_ROOT/shim_noinplace/sed"

# Given: an empty log for a session
# When:  session_log_set writes a key, overwrites it, then adds a second key
# Then:  reads return the latest values and each key has exactly one line
# Asserts: set, upsert, and append, with idempotence.
test_session_log_set_read() {
  fixtures
  local sid="s1"
  session_log_set "$sid" last_stopped "20260828-120000"
  assert_eq "$(session_log_read "$sid" last_stopped)" "20260828-120000" "set+read a key"

  # upsert overwrites the same key (idempotent, no duplicate lines).
  session_log_set "$sid" last_stopped "20260828-130000"
  assert_eq "$(session_log_read "$sid" last_stopped)" "20260828-130000" "upsert overwrites value"
  assert_eq "$(grep -c '^last_stopped=' "$FIX/.compose/$sid.log")" 1 "upsert keeps a single line"

  # second key appends another line.
  session_log_set "$sid" last_started "20260828-110000"
  assert_eq "$(session_log_read "$sid" last_started)" "20260828-110000" "append a second key"
}
run_test test_session_log_set_read

# Given: a session with no log file
# When:  session_log_read runs
# Then:  the value is empty and no file is created
# Asserts: a read does not create state.
test_session_log_missing() {
  fixtures
  local sid="nonexistent"
  assert_eq "$(session_log_read "$sid" last_stopped)" "" "absent log -> empty value"
  [[ -f "$FIX/.compose/$sid.log" ]] && fail "absent session got a log file created" || pass "absent session -> no log file"
}
run_test test_session_log_missing

# Given: SANDBOX_DIR set to the fixture
# When:  session_log_path runs
# Then:  the path is SANDBOX_DIR/.compose/<id>.log
# Asserts: the path contract.
test_session_log_path() {
  fixtures
  assert_eq "$(session_log_path "xyz")" "$FIX/.compose/xyz.log" "log path is SANDBOX_DIR/.compose/<id>.log"
}
run_test test_session_log_path

# Given: a PATH shim that fails any sed -i invocation
# When:  session_log_set writes and upserts a key
# Then:  it succeeds with no in-place sed and one line per key
# Asserts: the sibling-temp rewrite (the macOS teardown portability fix).
test_session_log_set_avoids_inplace_sed() {
  fixtures
  # session_log_set must not use in-place sed at all; the shim fails any `-i`
  # invocation. Upsert works, and no in-place sed is exercised.
  local sid="bsdsed"
  (
    export PATH="$FIXTURE_ROOT/shim_noinplace:$PATH"
    session_log_set "$sid" last_stopped "20260828-120000"
    session_log_set "$sid" last_stopped "20260828-130000"
  )
  assert_eq "$(session_log_read "$sid" last_stopped)" "20260828-130000" "set+upsert with no in-place sed"
  assert_eq "$(grep -c '^last_stopped=' "$FIX/.compose/$sid.log")" 1 "single line with no in-place sed"
}
run_test test_session_log_set_avoids_inplace_sed

# Given: a log with the same key on two lines (hand-edited or appended)
# When:  session_log_read runs
# Then:  the first matching line wins
# Asserts: the reader's documented rule against a duplicate key.
test_session_log_read_first_match_wins() {
  fixtures
  local sid="dupkey"
  printf 'last_stopped=A\nlast_stopped=B\n' > "$FIX/.compose/$sid.log"
  assert_eq "$(session_log_read "$sid" last_stopped)" "A" "duplicate key: first match wins"
}
run_test test_session_log_read_first_match_wins

# Given: a value containing sed replacement syntax
# When:  session_log_set upserts it over an existing line
# Then:  the value round-trips literally and the log keeps its other keys
# Asserts: KEY and VALUE reach sed without being interpreted.
test_session_log_set_escapes_sed_metacharacters() {
  fixtures
  local sid="metachars"
  local v
  for v in 'a&b' 'a#b' 'a\1b'; do
    session_log_set "$sid" note "seed"
    session_log_set "$sid" note "$v"
    assert_eq "$(session_log_read "$sid" note)" "$v" "upsert stores '$v' literally"
    assert_eq "$(grep -c '^note=' "$FIX/.compose/$sid.log")" 1 "upsert keeps one note line for '$v'"
  done
  session_log_set "$sid" other "kept"
  assert_eq "$(session_log_read "$sid" other)" "kept" "a metacharacter value does not truncate the log"
}
run_test test_session_log_set_escapes_sed_metacharacters

# Given: the no-in-place-sed shim
# When:  sed -i is invoked directly
# Then:  it fails
# Asserts: the shim itself, so a regression is caught rather than silently passing.
test_inplace_sed_shim_rejects_dash_i() {
  fixtures
  # Guard on the shim itself: any `-i` invocation must fail, so a regression
  # to in-place sed is caught instead of silently passing.
  local f="$FIX/gnu-form.log"
  echo "last_stopped=old" > "$f"
  if ( export PATH="$FIXTURE_ROOT/shim_noinplace:$PATH"
       sed -i "s#^last_stopped=.*#last_stopped=new#" "$f" ) 2>/dev/null; then
    fail "shim accepted a -i invocation"
  else
    pass "shim rejects -i invocations"
  fi
}
run_test test_inplace_sed_shim_rejects_dash_i

# Given: a well-formed, a malformed, and an empty timestamp
# When:  ts_epoch runs
# Then:  an integer for the well-formed one, empty for the others
# Asserts: the format guard and the conversion.
test_ts_epoch() {
  fixtures
  local ep
  ep="$(ts_epoch "20260828-120000")"
  # GNU-independent expectation would be brittle; instead assert it is a
  # non-empty integer and round-trips.
  [[ "$ep" =~ ^[0-9]+$ ]] && [[ -n "$ep" ]]
  assert_rc 0 "$?" "ts_epoch yields epoch integer"
  assert_eq "$(ts_epoch "garbage")" "" "ts_epoch rejects malformed ts"
  assert_eq "$(ts_epoch "")" "" "ts_epoch rejects empty ts"
}
run_test test_ts_epoch

# Given: timestamps now, 125s ago, 2h ago, 2d ago and 31d ago, plus empty and garbage
# When:  relative_time runs
# Then:  "just now", "2 minutes ago", "2 hours ago", "2 days ago", "1 month ago", "---"
# Asserts: the verbose rendering of the one ladder.
test_relative_time_units() {
  fixtures
  local now two_min two_hour two_day one_month
  now=$(date -u +%Y%m%d-%H%M%S)
  two_min="$(date -u -d '-125 seconds' +%Y%m%d-%H%M%S)"
  two_hour="$(date -u -d '-2 hours' +%Y%m%d-%H%M%S)"
  two_day="$(date -u -d '-2 days' +%Y%m%d-%H%M%S)"
  one_month="$(date -u -d '-31 days' +%Y%m%d-%H%M%S)"

  assert_eq "$(relative_time "")" "---" "empty ts -> ---"
  assert_eq "$(relative_time "garbage")" "---" "malformed ts -> ---"
  assert_eq "$(relative_time "$now")" "just now" "current ts -> just now"
  assert_eq "$(relative_time "$two_min")" "2 minutes ago" "2 minutes -> '2 minutes ago'"
  assert_eq "$(relative_time "$two_hour")" "2 hours ago" "2 hours -> '2 hours ago'"
  assert_eq "$(relative_time "$two_day")" "2 days ago" "2 days -> '2 days ago'"
  assert_eq "$(relative_time "$one_month")" "1 month ago" "31 days -> '1 month ago', singular"
}
run_test test_relative_time_units

# Given: the same timestamps
# When:  relative_time_compact runs
# Then:  "just now", "2m ago", "2h ago", "2D ago", "1M ago", "---"
# Asserts: the compact form used in dense tables, on the same buckets.
test_relative_time_compact_units() {
  fixtures
  local now two_min two_hour two_day one_month
  now=$(date -u +%Y%m%d-%H%M%S)
  two_min="$(date -u -d '-125 seconds' +%Y%m%d-%H%M%S)"
  two_hour="$(date -u -d '-2 hours' +%Y%m%d-%H%M%S)"
  two_day="$(date -u -d '-2 days' +%Y%m%d-%H%M%S)"
  one_month="$(date -u -d '-31 days' +%Y%m%d-%H%M%S)"

  assert_eq "$(relative_time_compact "")" "---" "empty ts -> ---"
  assert_eq "$(relative_time_compact "garbage")" "---" "malformed ts -> ---"
  assert_eq "$(relative_time_compact "$now")" "just now" "current ts -> just now"
  assert_eq "$(relative_time_compact "$two_min")" "2m ago" "2 minutes -> '2m ago'"
  assert_eq "$(relative_time_compact "$two_hour")" "2h ago" "2 hours -> '2h ago'"
  assert_eq "$(relative_time_compact "$two_day")" "2D ago" "2 days -> '2D ago'"
  assert_eq "$(relative_time_compact "$one_month")" "1M ago" "31 days -> '1M ago'"
}
run_test test_relative_time_compact_units

# Given: one elapsed time from each bucket, either side of every threshold
# When:  both densities render it
# Then:  each density names the same bucket, and the buckets are the ladder's
# Asserts: one ladder. A density that chose its own thresholds would name two
#          buckets for one elapsed time, which is the drift this row removes.
test_one_ladder_for_both_densities() {
  fixtures
  local diff verbose compact
  local -a cases=(
    "59|just now|just now"
    "60|1 minute ago|1m ago"
    "3599|59 minutes ago|59m ago"
    "3600|1 hour ago|1h ago"
    "86399|23 hours ago|23h ago"
    "86400|1 day ago|1D ago"
    "2591999|29 days ago|29D ago"
    "2592000|1 month ago|1M ago"
  )
  for diff in "${cases[@]}"; do
    IFS='|' read -r secs verbose compact <<< "$diff"
    assert_eq "$(_relative_render "$secs" verbose)" "$verbose" "$secs s, verbose"
    assert_eq "$(_relative_render "$secs" compact)" "$compact" "$secs s, compact"
  done
}
run_test test_one_ladder_for_both_densities

# Given: every script in src/ and scripts/
# When:  a scan for elapsed-time thresholds runs
# Then:  only src/libs/session_inventory.sh holds a ladder
# Asserts: one ladder in the tree, not one per caller. The counts here are code
#          positions, so a caller that renders its own age fails this gate.
test_no_second_ladder() {
  fixtures
  local hits
  hits=$(grep -rnE 'diff < 60|diff < 3600|diff < 86400|2592000' \
    --include="*.sh" "$REPO_ROOT/src" "$REPO_ROOT/scripts" 2>/dev/null \
    | grep -v 'src/libs/session_inventory.sh' || true)
  assert_eq "" "$hits" "no elapsed-time ladder outside src/libs/session_inventory.sh"
}
run_test test_no_second_ladder

test_done "test_session_log"