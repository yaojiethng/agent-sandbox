#!/usr/bin/env bash
# scripts/check_repo.sh
# Repository-level gate. Runs the gates whose verdict depends on world
# granularity: the whole tree, the manifest, the record layout, another
# document or git history; a gate that holds one file to a rule by itself
# stays in scripts/lint.sh.
#
# BLOCKING: exits 1 when any gate reports findings or cannot run.
#
# All gates always run, so a failure in one never hides the others. The gates
# run concurrently (background jobs), which cuts the wall time; each gate's
# output is captured to a temp file and printed on completion, so the report is
# deterministic despite the concurrency. The exit code is a verdict, not a
# count: 0 = all clean, 1 = at least one failed (see
# pattern p-14).

set -uo pipefail

SECONDS=0

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

GATES=(
  check_agent_primitives.sh
  check_build_context.sh
  check_change_pipeline.sh
  check_code_snippets.sh
  check_container_layout.sh
  check_eval_entrypoint.sh
  check_eval_fixtures.sh
  check_eval_layout.sh
  check_handover_format.sh
  check_instruction_surfaces.sh
  check_launch_sites.sh
  check_mutation_anchors.sh
  check_pins.sh
  check_reach.sh
  check_record_citations.sh
  check_record_lifecycle.sh
  check_record_names.sh
  check_skill_map.sh
  check_skill_packages.sh
  check_skill_sources.sh
  check_statechart.sh
  check_surface_table.sh
  check_track_lifecycle.sh
  check_vocabulary.sh
)

OUT_DIR=$(mktemp -d "${TMPDIR:-/tmp}/repo.XXXXXX") || exit 1
trap 'rm -rf "$OUT_DIR"' EXIT

pids=()
idx=0
for gate in "${GATES[@]}"; do
  bash "$REPO_ROOT/scripts/$gate" > "$OUT_DIR/g.$idx" 2>&1 &
  pids+=("$!")
  idx=$((idx + 1))
done

rc=0
for (( j = 0; j < ${#pids[@]}; j++ )); do
  if ! wait "${pids[$j]}"; then
    rc=1
  fi
  cat "$OUT_DIR/g.$j"
done

if (( rc == 0 )); then
  echo "Repo: clean in ${SECONDS}s across ${#GATES[@]} gates"
else
  echo "Repo: one or more gates failed after ${SECONDS}s." >&2
fi
exit "$rc"
