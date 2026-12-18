#!/usr/bin/env bash
# BLOCKING: exits 1 when any gate reports findings or cannot run.

set -uo pipefail

SECONDS=0

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$REPO_ROOT/src/libs/gate.sh"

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

if run_gates "$REPO_ROOT/scripts" "${GATES[@]}"; then
  echo "Repo: clean in ${SECONDS}s across ${#GATES[@]} gates"
else
  echo "Repo: one or more gates failed after ${SECONDS}s." >&2
  exit 1
fi
