#!/usr/bin/env bash
# TEST_DEADLINE: 30

set -uo pipefail

TEST_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$TEST_DIR/.." && pwd)"

source "$TEST_DIR/libs/test_common.sh"
test_setup

RULE="$REPO_ROOT/scripts/lint/linking.mjs"

make_cfg() {
  local cfg="$FIXTURE_DIR/mdlconfig-$RANDOM.mjs"
  {
    printf 'export default {\n'
    if [[ $# -gt 0 ]]; then
      printf '  config: { default: false, "linking": { recordTrees: ["%s"] } },\n' "$1"
    else
      printf '  config: { default: false, "linking": true },\n'
    fi
    printf '  customRules: ["%s"],\n' "$RULE"
    printf '  globs: ["**/*.md"],\n'
    printf '};\n'
  } > "$cfg"
  printf '%s' "$cfg"
}

make_cfg_with_archives() {
  local cfg="$FIXTURE_DIR/mdlconfig-$RANDOM.mjs"
  {
    printf 'export default {\n'
    printf '  config: { default: false, "linking": { recordTrees: ["%s"], recordArchives: ["%s"] } },\n' "$1" "$2"
    printf '  customRules: ["%s"],\n' "$RULE"
    printf '  globs: ["**/*.md"],\n'
    printf '};\n'
  } > "$cfg"
  printf '%s' "$cfg"
}

mdl_run() {
  local dir="$1" cfg="$2"
  (cd "$dir" && markdownlint-cli2 --config "$cfg" 2>&1)
}

fixture_root() {
  local name="$1"
  local dir="$FIXTURE_DIR/$name"
  mkdir -p "$dir"
  printf '%s' "$dir"
}

test_existing_target_is_clean() {
  local dir cfg out
  dir="$(fixture_root exists)"
  printf '# Notes\n' > "$dir/target.md"
  printf '[ok](target.md)\n' > "$dir/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 0 "$(grep -c 'linking' <<< "$out")" 'a target that exists is clean'
}

test_directory_target_is_clean() {
  local dir cfg out
  dir="$(fixture_root dir_target)"
  mkdir -p "$dir/tree"
  printf '# Notes\n' > "$dir/doc.md"
  printf '[ok](tree)\n' >> "$dir/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 0 "$(grep -c 'linking' <<< "$out")" 'a directory target is clean'
}

test_same_file_fragment_resolves() {
  local dir cfg out
  dir="$(fixture_root same_file)"
  {
    printf '## M3 - Manual Dispatch\n\n'
    printf '[ok](#m3---manual-dispatch)\n'
  } > "$dir/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 0 "$(grep -c 'linking' <<< "$out")" 'a same-file fragment that resolves is clean'
}

test_missing_target_is_flagged() {
  local dir cfg out
  dir="$(fixture_root missing)"
  printf '[gone](nope.md)\n' > "$dir/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_contains "$out" 'missing-target: nope.md' 'a missing target is flagged'
}

test_unknown_fragment_is_flagged() {
  local dir cfg out
  dir="$(fixture_root frag)"
  printf '# Notes\n' > "$dir/target.md"
  printf '[bad](target.md#nope)\n' > "$dir/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_contains "$out" 'missing-fragment' 'an unknown fragment is flagged'
}

test_heading_suffix_is_part_of_the_fragment() {
  local dir cfg out
  dir="$(fixture_root suffix)"
  printf '# M1.4 - Image Staleness Detection [SUPERSEDED/REMOVED in M2.1]\n' > "$dir/target.md"
  printf '[bad](target.md#m14---image-staleness-detection)\n' > "$dir/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_contains "$out" 'missing-fragment' 'a heading suffix breaks the short fragment'
}

test_external_targets_are_skipped() {
  local dir cfg out
  dir="$(fixture_root external)"
  printf '[a](https://example.invalid/p) [b](mailto:a@b.invalid)\n' > "$dir/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 0 "$(grep -c 'linking' <<< "$out")" 'external targets are skipped'
}

test_link_in_a_fenced_block_is_skipped() {
  local dir cfg out
  dir="$(fixture_root fenced)"
  {
    printf '```markdown\n'
    printf '[example](nope.md)\n'
    printf '```\n'
  } > "$dir/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 0 "$(grep -c 'linking' <<< "$out")" 'a link in a fenced block is skipped'
}

test_no_carve_out_exempts_nothing() {
  local dir cfg out
  dir="$(fixture_root nocfg)"
  mkdir -p "$dir/devlog/handovers"
  printf '[gone](nope.md)\n' > "$dir/devlog/handovers/h.md"
  printf '[live](nope.md)\n' > "$dir/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 2 "$(grep -c 'linking' <<< "$out")" 'no recordTrees key exempts nothing'
}

test_configured_carve_out_exempts_the_named_trees() {
  local dir cfg out
  dir="$(fixture_root carveout)"
  mkdir -p "$dir/devlog/handovers" "$dir/devlog/discussions"
  printf '[gone](nope.md)\n' > "$dir/devlog/handovers/h.md"
  printf '[gone](nope.md)\n' > "$dir/devlog/discussions/d.md"
  printf '[live](nope.md)\n' > "$dir/doc.md"
  cfg="$(make_cfg 'devlog/handovers/", "devlog/discussions/')"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 1 "$(grep -c 'linking' <<< "$out")" 'only the uncarved file is checked'
}

write_record() {
  local path="$1" status="$2" link="$3"
  mkdir -p "$(dirname "$path")"
  printf -- '---\nstatus: %s\n---\n\n[%s](%s)\n' "$status" "$link" "$link" > "$path"
}

test_active_record_with_a_dead_link_is_flagged() {
  local dir cfg out
  dir="$(fixture_root active_record)"
  write_record "$dir/devlog/handovers/h.md" Active nope.md
  cfg="$(make_cfg 'devlog/handovers/')"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 1 "$(grep -c 'linking' <<< "$out")" 'an active record is checked'
  assert_contains "$out" 'nope.md' 'the dead target is named'
}

test_closed_record_with_a_dead_link_is_exempt() {
  local dir cfg out
  dir="$(fixture_root closed_record)"
  write_record "$dir/devlog/handovers/h.md" Closed nope.md
  cfg="$(make_cfg 'devlog/handovers/')"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 0 "$(grep -c 'linking' <<< "$out")" 'a closed record keeps the links it was written with'
}

test_active_record_with_a_live_link_passes() {
  local dir cfg out
  dir="$(fixture_root active_live)"
  mkdir -p "$dir/devlog/handovers"
  printf '# Target\n' > "$dir/devlog/handovers/target.md"
  write_record "$dir/devlog/handovers/h.md" Active target.md
  cfg="$(make_cfg 'devlog/handovers/')"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 0 "$(grep -c 'linking' <<< "$out")" 'an active record with a resolving link is clean'
}

test_archived_record_with_a_dead_link_is_exempt() {
  local dir cfg out
  dir="$(fixture_root archived_active)"
  write_record "$dir/devlog/handovers/archive/h.md" Active nope.md
  cfg="$(make_cfg_with_archives 'devlog/handovers/' 'devlog/handovers/archive/')"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 0 "$(grep -c 'linking' <<< "$out")" 'a frozen archive is exempt whatever status it carries'
}

test_unreadable_target_is_flagged() {
  local dir cfg out
  dir="$(fixture_root unreadable)"
  mkdir -p "$dir/target.md"
  printf '[dir](target.md#frag)\n' > "$dir/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_contains "$out" 'missing-fragment' 'a fragment into a headingless target is flagged'
}

write_fixture_manifest() {
  local dir="$1"
  mkdir -p "$dir/src/build" "$dir/workflow/coding-agent/skills/initialize/assets/conventions"
  cp "$REPO_ROOT/src/build/container-interface.json" "$dir/src/build/container-interface.json"
  local conv
  for conv in decision-records evals project-documentation task-list testing work-log; do
    mkdir -p "$dir/workflow/coding-agent/skills/initialize/assets/conventions/$conv"
  done
}

shipped_root() {
  local name="$1"
  local dir="$FIXTURE_DIR/$name"
  mkdir -p "$dir/workflow/coding-agent/prompts" "$dir/docs/reference"
  printf '# Policy\n' > "$dir/docs/reference/iteration_protocol.md"
  write_fixture_manifest "$dir"
  printf '%s' "$dir"
}

test_image_path_from_a_shipped_file_is_clean() {
  local dir cfg out
  dir="$(shipped_root image_path)"
  printf '[policy](/opt/sandbox/docs/reference/iteration_protocol.md)\n' > "$dir/workflow/coding-agent/prompts/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 0 "$(grep -c 'linking' <<< "$out")" 'an absolute image path that a COPY populates is clean'
}

test_image_path_missing_from_the_image_is_flagged() {
  local dir cfg out
  dir="$(shipped_root image_missing)"
  printf '[policy](/opt/sandbox/docs/policies/absent_policy.md)\n' > "$dir/workflow/coding-agent/prompts/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_contains "$out" 'outside-context-root' 'an image path nothing populates is flagged'
}

test_repository_path_from_a_shipped_file_is_flagged() {
  local dir cfg out
  dir="$(shipped_root repo_form)"
  printf '[policy](../../../docs/reference/iteration_protocol.md)\n' > "$dir/workflow/coding-agent/prompts/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_contains "$out" 'outside-context-root' 'the repository-relative form is flagged from a shipped file'
  assert_contains "$out" 'in 1 of 1 context(s)' 'the finding raises the scope question and the name form'
}

test_repository_path_from_a_bundled_document_is_flagged() {
  local dir cfg out
  dir="$(shipped_root bundled_doc)"
  mkdir -p "$dir/docs/adr"
  printf '# Record\n' > "$dir/docs/adr/x.md"
  printf '[adr](../adr/x.md)\n' > "$dir/docs/reference/iteration_protocol.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_contains "$out" 'outside-context-root' 'a bundled document resolves its links in the image too'
}

test_link_between_two_bundled_documents_is_clean() {
  local dir cfg out
  dir="$(shipped_root bundled_pair)"
  mkdir -p "$dir/docs/reference"
  printf '# Reference\n' > "$dir/docs/reference/page.md"
  printf '[page](../reference/page.md)\n' > "$dir/docs/reference/iteration_protocol.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 0 "$(grep -c 'linking' <<< "$out")" 'a relative link between two bundled documents is clean'
}

test_sibling_instruction_root_link_is_clean() {
  local dir cfg out
  dir="$(shipped_root sibling_root)"
  mkdir -p "$dir/src/reasoning/agent/prompts" "$dir/src/reasoning/agent/skills/grill-me"
  printf '# Skill\n' > "$dir/src/reasoning/agent/skills/grill-me/SKILL.md"
  printf '[skill](../skills/grill-me/SKILL.md)\n' > "$dir/src/reasoning/agent/prompts/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 0 "$(grep -c 'linking' <<< "$out")" 'a link between instruction roots resolves in the image'
}

test_link_resolves_in_every_context_of_the_file() {
  local dir cfg out
  dir="$(shipped_root every_context)"
  mkdir -p "$dir/src/reasoning/agent-runtime/pi/config/agent"
  mkdir -p "$dir/src/reasoning/agent/skills/writing-for-agents"
  printf '# Skill\n' > "$dir/src/reasoning/agent/skills/writing-for-agents/SKILL.md"
  local file="$dir/src/reasoning/agent-runtime/pi/config/agent/AGENTS.md"
  printf '# Layer\n\n[skills](../../skills/writing-for-agents/SKILL.md)\n' > "$file"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_contains "$out" 'outside-context-root' 'a link one context reaches and another misses is flagged'
  assert_contains "$out" 'in 1 of 2 context(s)' 'the finding names how many contexts failed'
}

test_provider_config_root_resolves_in_the_image() {
  local dir cfg out
  dir="$(shipped_root provider_root)"
  mkdir -p "$dir/src/reasoning/agent-runtime/pi/config/agent"
  local file="$dir/src/reasoning/agent-runtime/pi/config/agent/AGENTS.md"
  printf '# Layer\n' > "$file"

  printf '[policy](../../../../../../docs/reference/iteration_protocol.md)\n' >> "$file"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_contains "$out" 'outside-context-root' 'the repository form fails from the provider config root'

  printf '# Layer\n' > "$file"
  printf '[policy](/opt/sandbox/docs/reference/iteration_protocol.md)\n' >> "$file"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 0 "$(grep -c 'linking' <<< "$out")" 'the image path passes from the provider config root'
}

provision_root() {
  local name="$1"
  local dir="$FIXTURE_DIR/$name"
  mkdir -p "$dir/workflow/coding-agent/prompts" "$dir/src/reasoning/agent-runtime/pi/config/agent"
  printf '# Template file\n' > "$dir/src/reasoning/agent-runtime/pi/config/agent/template.md"
  write_fixture_manifest "$dir"
  printf '%s' "$dir"
}

test_link_between_two_instruction_roots_is_clean() {
  local dir cfg out
  dir="$(provision_root two_roots)"
  printf '# Doc\n' > "$dir/workflow/coding-agent/prompts/doc.md"
  printf '[tpl](/opt/workflow/agent/config/agent/template.md)\n' >> "$dir/workflow/coding-agent/prompts/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 0 "$(grep -c 'linking' <<< "$out")" 'a declared destination is reachable from another'
}

test_rule_lints_params_text_when_the_file_is_unreadable() {
  local out
  out="$(cd "$REPO_ROOT" && node --input-type=module -e '
    import rules from "./scripts/lint/linking.mjs";
    const errors = [];
    rules[0].function({ name: process.cwd() + "/ghost-never-exists.md", lines: ["[dead](nope.md)"], frontMatterLines: [], config: {}, tokens: [] }, (error) => errors.push(error.detail));
    console.log(errors.join("\n"));
  ')"
  assert_contains "$out" 'missing-target' 'a rule call whose name is not on disk still lints the text it was handed'
}

test_repository_link_from_an_instruction_root_is_flagged() {
  local dir cfg out
  dir="$(shipped_root repository_link)"
  mkdir -p "$dir/devlog"
  printf '# Roadmap\n' > "$dir/devlog/roadmap.md"
  printf '[roadmap](../../../devlog/roadmap.md)\n' > "$dir/workflow/coding-agent/prompts/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_contains "$out" 'outside-context-root' 'a repository-only target is flagged from an instruction root'
}

run_test test_existing_target_is_clean
run_test test_directory_target_is_clean
run_test test_same_file_fragment_resolves
run_test test_missing_target_is_flagged
run_test test_unknown_fragment_is_flagged
run_test test_heading_suffix_is_part_of_the_fragment
run_test test_external_targets_are_skipped
run_test test_link_in_a_fenced_block_is_skipped
run_test test_no_carve_out_exempts_nothing
run_test test_configured_carve_out_exempts_the_named_trees
run_test test_active_record_with_a_dead_link_is_flagged
run_test test_closed_record_with_a_dead_link_is_exempt
run_test test_active_record_with_a_live_link_passes
run_test test_archived_record_with_a_dead_link_is_exempt
run_test test_unreadable_target_is_flagged
run_test test_image_path_from_a_shipped_file_is_clean
run_test test_image_path_missing_from_the_image_is_flagged
run_test test_repository_path_from_a_shipped_file_is_flagged
run_test test_repository_path_from_a_bundled_document_is_flagged
run_test test_link_between_two_bundled_documents_is_clean
run_test test_sibling_instruction_root_link_is_clean
run_test test_provider_config_root_resolves_in_the_image
run_test test_link_resolves_in_every_context_of_the_file
run_test test_link_between_two_instruction_roots_is_clean
run_test test_repository_link_from_an_instruction_root_is_flagged
run_test test_rule_lints_params_text_when_the_file_is_unreadable

test_shipped_document_naming_an_unseeded_convention_is_flagged() {
  local dir cfg out
  dir="$(shipped_root unseeded_convention)"
  printf 'See `.agents/skills/numbering/SKILL.md` for the scheme.\n' > "$dir/workflow/coding-agent/prompts/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_contains "$out" 'unseeded-convention: .agents/skills/numbering/' 'an unseeded convention is flagged'
}

test_shipped_document_naming_a_seeded_convention_is_clean() {
  local dir cfg out
  dir="$(shipped_root seeded_convention)"
  printf 'Read `.agents/skills/work-log/SKILL.md` for the vocabulary.\n' > "$dir/workflow/coding-agent/prompts/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 0 "$(grep -c 'linking' <<< "$out")" 'a seeded convention is clean'
}

test_shipped_document_with_the_generic_form_is_clean() {
  local dir cfg out
  dir="$(shipped_root generic_convention)"
  printf 'Read each convention at `.agents/skills/<name>/SKILL.md`.\n' > "$dir/workflow/coding-agent/prompts/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 0 "$(grep -c 'linking' <<< "$out")" 'the generic <name> form claims no convention and is clean'
}

test_project_scoped_document_naming_an_unseeded_convention_is_clean() {
  local dir cfg out
  dir="$(fixture_root project_convention)"
  printf 'See `.agents/skills/numbering/SKILL.md` for the scheme.\n' > "$dir/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 0 "$(grep -c 'linking' <<< "$out")" 'a project-scoped document may name its own convention'
}

test_shipped_document_naming_a_convention_subfolder_is_flagged() {
  local dir cfg out
  dir="$(shipped_root convention_subfolder)"
  printf 'Read `.agents/skills/numbering/runbooks/scheme.md` for the scheme.\n' > "$dir/workflow/coding-agent/prompts/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_contains "$out" 'unseeded-convention: .agents/skills/numbering/' 'a convention subfolder is flagged: the unit is the convention, not one file in it'
}

test_shipped_document_naming_a_seeded_convention_subfolder_is_clean() {
  local dir cfg out
  dir="$(shipped_root seeded_convention_subfolder)"
  printf 'Read `.agents/skills/work-log/assets/handover.md` for the record shape.\n' > "$dir/workflow/coding-agent/prompts/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 0 "$(grep -c 'linking' <<< "$out")" 'a seeded convention subfolder is clean'
}

test_shipped_document_naming_an_absent_skill_is_flagged() {
  local dir cfg out
  dir="$(shipped_root absent_skill)"
  printf 'Use the `absent-skill` skill here.\n' > "$dir/workflow/coding-agent/prompts/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_contains "$out" 'absent-skill' 'the Markdown gate reports a skill invocation the tree does not provide'
}

test_shipped_document_naming_a_provided_skill_is_clean() {
  local dir cfg out
  dir="$(shipped_root provided_skill)"
  mkdir -p "$dir/workflow/coding-agent/skills/present"
  printf '# Present\n' > "$dir/workflow/coding-agent/skills/present/SKILL.md"
  printf 'Use the `present` skill here.\n' > "$dir/workflow/coding-agent/prompts/doc.md"
  cfg="$(make_cfg)"
  out="$(mdl_run "$dir" "$cfg")"
  assert_eq_num 0 "$(grep -c 'linking' <<< "$out")" 'a skill the tree provides is clean'
}

run_test test_shipped_document_naming_a_convention_subfolder_is_flagged
run_test test_shipped_document_naming_a_seeded_convention_subfolder_is_clean
run_test test_shipped_document_naming_an_unseeded_convention_is_flagged
run_test test_shipped_document_naming_a_seeded_convention_is_clean
run_test test_shipped_document_with_the_generic_form_is_clean
run_test test_project_scoped_document_naming_an_unseeded_convention_is_clean
run_test test_shipped_document_naming_an_absent_skill_is_flagged
run_test test_shipped_document_naming_a_provided_skill_is_clean

test_done
