#!/usr/bin/env bash

set -uo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/libs/test_common.sh"
test_setup

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CASES="$REPO_ROOT/tests/reach_cases.mjs"

run_case() {
  local out rc
  out="$(node "$CASES" "$1" "$FIXTURE_DIR" 2>&1)"
  rc=$?
  if [[ $rc -eq 0 ]]; then
    pass "$out"
  else
    fail "$out"
  fi
}

test_a_case_may_leave_a_file_behind() { run_case case_leaves_a_file; }
test_the_next_case_starts_with_an_empty_root() { run_case next_case_empty_root; }
test_clean() { run_case clean; }
test_a_fragment_only_link_is_checked() { run_case fragment_only_link; }
test_unmounted_destination_is_named() { run_case unmounted_destination; }
test_empty_mount_is_named() { run_case empty_mount; }
test_shipped_repository_folder_is_named() { run_case shipped_repository_folder; }
test_missing_delivered_folder_is_named() { run_case missing_delivered_folder; }
test_setup_route_is_named() { run_case setup_route; }
test_stated_setup_route_is_clean() { run_case stated_setup_route; }
test_section_boundary() { run_case section_boundary; }
test_a_fenced_table_row_is_not_a_route() { run_case fenced_table_row_is_not_a_route; }
test_a_convention_inside_a_fence_is_not_flagged() { run_case convention_inside_a_fence_is_not_flagged; }
test_a_heading_inside_a_fence_is_not_an_anchor() { run_case heading_inside_a_fence_is_not_an_anchor; }
test_a_git_tree_carries_its_directories() { run_case git_tree_carries_dirs; }
test_the_command_line_reports_a_rule_the_markdown_gate_reports() { run_case command_line_rule; }
test_index_field_set() { run_case index_field_set; }
test_a_bound_model_is_clean() { run_case bound_model; }
test_a_finding_row_with_no_catalog_row_is_named() { run_case model_missing_catalog_row; }
test_an_empty_finding_cell_is_named() { run_case model_empty_cell; }
test_a_drifted_render_is_named() { run_case model_drifted_render; }
test_a_malformed_catalog_line_is_named() { run_case model_malformed_catalog_line; }
test_a_backticked_rule_cell_is_not_drift() { run_case model_backticked_rule_cell_is_not_drift; }
test_every_file_has_a_context() { run_case every_file_has_a_context; }
test_a_root_without_a_trailing_slash_maps_the_same() { run_case root_without_a_trailing_slash; }
test_a_missing_model_override_is_named() { run_case missing_model_override; }
test_a_missing_taxonomy_override_names_the_supplied_path() { run_case missing_taxonomy_override; }
test_a_missing_catalog_override_is_named() { run_case missing_catalog_override; }
test_a_root_with_no_findings_table_fails_the_gate() { run_case findings_absent; }
test_an_empty_findings_file_fails_the_gate() { run_case findings_empty; }
test_a_root_with_no_catalog_fails_the_gate() { run_case catalog_absent; }
test_an_unknown_scope_is_refused() { run_case unknown_scope; }
test_the_index_computes_seeded_from_directories() { run_case index_seeded_from_directories; }
test_check_file_index_rules_reads_seeded_from_the_index() { run_case rules_read_seeded_from_index; }
test_a_manifest_override_reaches_routes_and_placements() { run_case manifest_override; }
test_an_override_taxonomy_is_the_document_the_rules_read() { run_case override_taxonomy; }
test_a_change_scope_reports_only_the_closure_files_findings() { run_case change_scope_closure; }
test_a_change_scope_drops_a_route_finding_until_its_documents_change() { run_case change_scope_route; }
test_a_change_scope_drops_a_model_finding_until_its_documents_change() { run_case change_scope_model; }
test_a_root_with_no_manifest_does_not_borrow_one() { run_case no_borrowed_manifest; }
test_a_closed_record_citing_an_active_status_is_exempt() { run_case closed_record_citing_an_active_status_is_exempt; }
test_a_repository_path_in_an_instruction_file_is_flagged() { run_case span_path_repo_only; }
test_the_permitted_span_path_forms_are_clean() { run_case span_path_permitted_forms; }
test_a_reference_doc_may_name_a_repository_path() { run_case span_path_reference_doc_is_exempt; }

run_test test_a_case_may_leave_a_file_behind
run_test test_the_next_case_starts_with_an_empty_root
run_test test_clean
run_test test_a_fragment_only_link_is_checked
run_test test_unmounted_destination_is_named
run_test test_empty_mount_is_named
run_test test_shipped_repository_folder_is_named
run_test test_missing_delivered_folder_is_named
run_test test_setup_route_is_named
run_test test_stated_setup_route_is_clean
run_test test_section_boundary
run_test test_a_fenced_table_row_is_not_a_route
run_test test_a_convention_inside_a_fence_is_not_flagged
run_test test_a_heading_inside_a_fence_is_not_an_anchor
run_test test_a_git_tree_carries_its_directories
run_test test_the_command_line_reports_a_rule_the_markdown_gate_reports
run_test test_index_field_set
run_test test_a_bound_model_is_clean
run_test test_a_finding_row_with_no_catalog_row_is_named
run_test test_an_empty_finding_cell_is_named
run_test test_a_drifted_render_is_named
run_test test_a_malformed_catalog_line_is_named
run_test test_a_backticked_rule_cell_is_not_drift
run_test test_every_file_has_a_context
run_test test_a_root_without_a_trailing_slash_maps_the_same
run_test test_a_missing_model_override_is_named
run_test test_a_missing_taxonomy_override_names_the_supplied_path
run_test test_a_missing_catalog_override_is_named
run_test test_a_root_with_no_findings_table_fails_the_gate
run_test test_an_empty_findings_file_fails_the_gate
run_test test_a_root_with_no_catalog_fails_the_gate
run_test test_an_unknown_scope_is_refused
run_test test_the_index_computes_seeded_from_directories
run_test test_check_file_index_rules_reads_seeded_from_the_index
run_test test_a_manifest_override_reaches_routes_and_placements
run_test test_an_override_taxonomy_is_the_document_the_rules_read
run_test test_a_change_scope_reports_only_the_closure_files_findings
run_test test_a_change_scope_drops_a_route_finding_until_its_documents_change
run_test test_a_change_scope_drops_a_model_finding_until_its_documents_change
run_test test_a_root_with_no_manifest_does_not_borrow_one
run_test test_a_closed_record_citing_an_active_status_is_exempt
run_test test_a_repository_path_in_an_instruction_file_is_flagged
run_test test_the_permitted_span_path_forms_are_clean
run_test test_a_reference_doc_may_name_a_repository_path

test_done "reach gate"
