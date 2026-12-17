#!/usr/bin/env bash
# TEST_DEADLINE: 120
# tests/test_container_layout.sh
# Behavioural tests for src/build/container-interface.mjs -- the single reader
# of the interface manifest -- and the scripts/check_container_layout.sh gate
# it wraps.
#
# Covers the two halves of that gate: the container rows against what implements
# them (the provider dockerfiles, the entrypoint's provisioning template and the
# provider settings record), and each instruction surface's folder set against
# the one the images and the provisioning derive.
#
#   a conforming tree                        --  rc 0
#   a manifest row no COPY line carries      --  rc 1; the row is named
#   a COPY line no manifest row carries      --  rc 1; the line is named
#   an ENV line no manifest row carries      --  rc 1; the line is named
#   a template the entrypoint disagrees with --  rc 1; both values are named
#   a missing manifest                       --  rc 1 (fails closed)
#   no provider dockerfile                   --  rc 1 (fails closed)
#   a missing settings record                --  rc 1 (a finding, not agreement)
#   a cell source no image sends there       --  rc 1; the source is named
#   a destination no cell declares           --  rc 1; the destination is named
#   a copied folder declared as `none`       --  rc 1; the copy is named
#   an /opt path outside the settings roots  --  rc 1; the record is named
#   a $AGENT_HOME cell with no provision row --  rc 1; the home is named
#   one source landing in two places         --  rc 1; both are named
#   two cells claiming one folder            --  rc 1; the other cell is named
#   a `none` cell naming an image path       --  rc 1; the path is named
#   a project-tree cell the record names   --  rc 0
#   a project-tree cell the record omits    --  rc 1; the record and the path are
#                                                named
#   a project-tree cell named elsewhere      --  rc 1; the declared path is named
#   a project-tree cell naming no provider   --  rc 1; the cell is named
#   a project-tree cell for a copied folder  --  rc 1; the copy is named
#   a providerless cell naming a provider    --  rc 1; the provider is named
#   a cell with no loader                    --  rc 1; the field is named
#   a module root named by a package entry   --  rc 0 (the entry enables it)
#   a module root with no package entry      --  rc 1; the record is named
#   two prompt roots holding one file name   --  rc 1; both roots are named
#   two skill roots holding one skill name   --  rc 1; both roots are named
#   a cell carrying a retired key             --  a finding, so the key stays gone
#   a row naming the installed runtime        --  left to its condition, no finding
#   the `report` CLI                          --  the whole surface, twice, identical
#   the `pairs` CLI                          --  the image rows and the
#                                                provisioning row, the latter
#                                                resolved through AGENT_HOME
#   the `session` CLI                        --  the declared session paths
#
# The fixtures sit under $FIXTURE_DIR, outside the repo tree, and the scan is
# pointed at them with CONTAINER_INTERFACE_SCAN_ROOT, so the repository's own
# manifest is never the subject.
#
# Run:   bash tests/test_container_layout.sh
# Exit:  0 = all passed, non-zero = failure count

set -uo pipefail

TEST_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$TEST_DIR/.." && pwd)"

source "$TEST_DIR/libs/test_common.sh"
test_setup

GATE="$REPO_ROOT/scripts/check_container_layout.sh"
MODULE="$REPO_ROOT/src/build/container-interface.mjs"
MANIFEST_REL="src/build/container-interface.json"

# write_settings ROOT  --  the pi settings record, holding the two /opt roots
# the gate looks for. Its shape is pi's: a list per root kind.
write_settings() {
  local root="$1"
  local path="$root/src/reasoning/agent-runtime/pi/config/agent/settings.json"
  mkdir -p "$(dirname "$path")"
  cat > "$path" <<'EOF'
{
  "packages": ["/opt/workflow/agent", "/opt/workflow/agent/modules/coding-agent"],
  "skills": ["/opt/workflow/agent/skills"],
  "prompts": ["/opt/workflow/agent/prompts"]
}
EOF
}

# write_provider_dockerfile ROOT NAME LINE...  --  one provider dockerfile
# holding the given lines, verbatim.
write_provider_dockerfile() {
  local root="$1" name="$2"
  shift 2
  local path="$root/src/reasoning/agent-runtime/$name/provider.dockerfile"
  mkdir -p "$(dirname "$path")"
  {
    printf 'FROM scratch\n'
    printf '%s\n' "$@"
  } > "$path"
}

# write_manifest ROOT  --  a conforming manifest for the tree
# write_default_tree builds: four image rows, one provision row, one provider's
# environment, two session rows, and one cell per surface form -- an `/opt` cell,
# a `$AGENT_HOME` cell, and a `none` cell.
write_manifest() {
  local root="$1"
  local path="$root/$MANIFEST_REL"
  mkdir -p "$(dirname "$path")"
  cat > "$path" <<'EOF'
{
  "image": [
    { "provider": "pi", "source": "src/reasoning/agent/skills/", "destination": "/opt/workflow/agent/skills/" },
    { "provider": "pi", "source": "src/reasoning/agent/prompts/", "destination": "/opt/workflow/agent/prompts/" },
    { "provider": "pi", "source": "workflow/coding-agent/prompts/", "destination": "/opt/workflow/agent/modules/coding-agent/prompts/" },
    { "provider": "pi", "source": "workflow/coding-agent/skills/", "destination": "/opt/workflow/agent/modules/coding-agent/skills/" },
    { "provider": "pi", "source": "src/reasoning/agent-runtime/pi/config/", "destination": "/opt/workflow/agent/config/" }
  ],
  "provision": [
    {
      "provider": "pi",
      "source": "src/reasoning/agent-runtime/pi/config/",
      "template": "/opt/workflow/agent/config/",
      "home": "$AGENT_HOME/"
    }
  ],
  "mounts": [
    { "provider": "pi", "source": "${SANDBOX_DIR}/.pi/agent/skills", "target": "/home/agentuser/.pi/agent/skills", "holds": "the operator's skill folder" },
    { "provider": "pi", "source": "${SANDBOX_DIR}/.pi/model-recommendations.md", "target": "/home/agentuser/.pi/model-recommendations.md", "holds": "the operator's role table" }
  ],
  "env": [
    { "provider": "pi", "name": "AGENT_HOME", "value": "/home/agentuser/.pi" }
  ],
  "session": [
    { "path": "/home/agentuser/sandbox/", "holds": "the project tree" },
    { "path": "/opt/sandbox/lib/", "holds": "the harness libraries" }
  ],
  "cells": [
    {
      "sources": ["src/reasoning/agent/prompts/"],
      "runtime_path": "/opt/workflow/agent/prompts/",
      "loader": "the running provider's config lists this path as a prompt root"
    },
    {
      "sources": ["src/reasoning/agent/skills/"],
      "runtime_path": "/opt/workflow/agent/skills/",
      "loader": "the running provider's config lists this path as a skill root"
    },
    {
      "sources": ["workflow/coding-agent/prompts/"],
      "runtime_path": "/opt/workflow/agent/modules/coding-agent/prompts/",
      "loader": "the running provider's config enables the module's package directory"
    },
    {
      "sources": ["workflow/coding-agent/skills/"],
      "runtime_path": "/opt/workflow/agent/modules/coding-agent/skills/",
      "loader": "the running provider's config enables the module's package directory"
    },
    {
      "sources": ["src/reasoning/agent-runtime/pi/config/"],
      "runtime_path": "$AGENT_HOME/",
      "loader": "pi reads its config home at startup",
      "provider": "pi"
    },
    {
      "sources": [".agents/skills/"],
      "runtime_path": "none",
      "loader": "a prompt names a file here by its repository-relative path"
    }
  ]
}
EOF
}

# write_compose ROOT NAME ITEM...  --  one provider's compose overlay. Each ITEM
# is "source=>target", written as the overlay writes it: a `type: bind` item
# with a source and a target line.
write_compose() {
  local root="$1" name="$2"
  shift 2
  local path="$root/src/reasoning/agent-runtime/$name/docker-compose.$name.yml"
  mkdir -p "$(dirname "$path")"
  {
    printf 'services:\n'
    printf '  agent:\n'
    printf '    volumes:\n'
    local item
    for item in "$@"; do
      printf '      - type: bind\n'
      printf '        source: %s\n' "${item%%=>*}"
      printf '        target: %s\n' "${item##*=>}"
    done
  } > "$path"
}

# write_default_tree ROOT  --  the dockerfile, entrypoint, settings record and
# manifest that agree, plus the two files the layout check does not read but a
# repository has.
write_default_tree() {
  local root="$1"
  write_settings "$root"
  write_manifest "$root"
  mkdir -p "$root/docs/policies"
  write_compose "$root" pi \
    '${SANDBOX_DIR}/.pi/agent/skills=>/home/agentuser/.pi/agent/skills' \
    '${SANDBOX_DIR}/.pi/model-recommendations.md=>/home/agentuser/.pi/model-recommendations.md'
  write_provider_dockerfile "$root" pi \
    'COPY src/reasoning/agent/skills/                     /opt/workflow/agent/skills/' \
    'COPY src/reasoning/agent/prompts/                    /opt/workflow/agent/prompts/' \
    'COPY workflow/coding-agent/prompts/                  /opt/workflow/agent/modules/coding-agent/prompts/' \
    'COPY workflow/coding-agent/skills/                   /opt/workflow/agent/modules/coding-agent/skills/' \
    'COPY src/reasoning/agent-runtime/pi/config/              /opt/workflow/agent/config/' \
    'ENV AGENT_HOME=/home/agentuser/.pi'
  mkdir -p "$root/src/reasoning"
  mkdir -p "$root/src/reasoning/agent/skills" "$root/src/reasoning/agent/prompts" \
    "$root/workflow/coding-agent/prompts" "$root/workflow/coding-agent/skills" \
    "$root/src/reasoning/agent-runtime/pi/config" "$root/.agents/skills"
  printf 'PROVISION_TEMPLATE="/opt/workflow/agent/config"\n' > "$root/src/reasoning/entrypoint.sh"
}

# manifest_edit ROOT SCRIPT  --  runs SCRIPT against the fixture's manifest with
# node, with the manifest path as argv[1].
manifest_edit() {
  local root="$1" script="$2"
  node -e "$script" "$root/$MANIFEST_REL"
}

GATE_RC=0
GATE_OUT=""
run_gate() {
  GATE_RC=0
  GATE_OUT=$(CONTAINER_INTERFACE_SCAN_ROOT="$1" bash "$GATE" 2>&1) || GATE_RC=$?
}

MODULE_RC=0
MODULE_OUT=""
run_module() {
  MODULE_RC=0
  MODULE_OUT=$(node "$MODULE" "$@" 2>&1) || MODULE_RC=$?
}

# add_project_cell ROOT  --  a cell whose runtime path sits inside the fixture's
# session project-tree row, which is the form a surface read from the project
# takes instead of from an image path. The fixture's settings record names the
# path in its `prompts` key, which is the carrier the gate holds it to.
add_project_cell() {
  local root="$1"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    manifest.cells.push({
      sources: [".agents/prompts/"],
      runtime_path: "/home/agentuser/sandbox/.agents/prompts/",
      loader: "the provider settings record names this directory as a prompt root",
      provider: "pi",
    });
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  settings_edit "$root" '
    settings.prompts = [...(settings.prompts ?? []), "/home/agentuser/sandbox/.agents/prompts"];
  '
  mkdir -p "$root/.agents/prompts"
}

# settings_edit ROOT SCRIPT  --  runs SCRIPT against the fixture's pi settings
# record with node, with `settings` bound and written back at the end.
settings_edit() {
  local root="$1" script="$2"
  node -e "
    const fs = require('fs');
    const file = '$root/src/reasoning/agent-runtime/pi/config/agent/settings.json';
    const settings = JSON.parse(fs.readFileSync(file, 'utf8'));
    $script
    fs.writeFileSync(file, JSON.stringify(settings, null, 2));
  "
}

test_conforming_tree_passes() {
  local root="$FIXTURE_DIR/conforming"
  write_default_tree "$root"
  run_gate "$root"
  assert_rc 0 "$GATE_RC" 'a conforming tree passes'
}

test_manifest_row_with_no_copy_line_flagged() {
  local root="$FIXTURE_DIR/rowonly"
  write_default_tree "$root"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    manifest.image.push({ provider: "pi", source: "docs/reference/", destination: "/opt/sandbox/docs/reference/" });
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a manifest row no COPY line carries fails'
  assert_contains "$GATE_OUT" $'image: the manifest declares \'pi\tdocs/reference/' 'the row is named'
  assert_contains "$GATE_OUT" 'is absent from the provider dockerfiles' 'the direction is named'
}

test_copy_line_with_no_manifest_row_flagged() {
  local root="$FIXTURE_DIR/lineonly"
  write_default_tree "$root"
  printf 'COPY docs/policies/     /opt/sandbox/docs/policies/\n' \
    >> "$root/src/reasoning/agent-runtime/pi/provider.dockerfile"
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a COPY line no manifest row carries fails'
  assert_contains "$GATE_OUT" 'which the manifest does not declare' 'the direction is named'
}

test_env_line_with_no_manifest_row_flagged() {
  local root="$FIXTURE_DIR/envonly"
  write_default_tree "$root"
  printf 'ENV WORKSPACE_DIR=/home/agentuser/workspace\n' \
    >> "$root/src/reasoning/agent-runtime/pi/provider.dockerfile"
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'an ENV line no manifest row carries fails'
  assert_contains "$GATE_OUT" "env: " 'the layer is named'
  assert_contains "$GATE_OUT" "WORKSPACE_DIR" 'the variable is named'
}

test_template_entrypoint_disagreement_flagged() {
  local root="$FIXTURE_DIR/template"
  write_default_tree "$root"
  printf 'PROVISION_TEMPLATE="/opt/elsewhere/config"\n' > "$root/src/reasoning/entrypoint.sh"
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a template the entrypoint disagrees with fails'
  assert_contains "$GATE_OUT" 'PROVISION_TEMPLATE reads' 'the entrypoint value is named'
}

test_missing_manifest_fails_closed() {
  local root="$FIXTURE_DIR/nomanifest"
  write_settings "$root"
  write_provider_dockerfile "$root" pi 'COPY src/reasoning/agent/skills/   /opt/workflow/agent/skills/'
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a missing manifest fails closed'
  assert_contains "$GATE_OUT" 'container-interface.json is missing' 'the missing input is named'
}

test_no_provider_dockerfile_reported() {
  local root="$FIXTURE_DIR/nodockerfile"
  write_default_tree "$root"
  rm "$root/src/reasoning/agent-runtime/pi/provider.dockerfile"
  run_module check --root "$root"
  assert_rc 1 "$MODULE_RC" 'no provider dockerfile is a finding, not an empty map'
  assert_contains "$MODULE_OUT" 'no provider dockerfile' 'the missing input is named'
}

test_missing_settings_reported() {
  local root="$FIXTURE_DIR/nosettings"
  write_default_tree "$root"
  rm "$root/src/reasoning/agent-runtime/pi/config/agent/settings.json"
  run_module check --root "$root"
  assert_rc 1 "$MODULE_RC" 'a missing settings record is a finding, not agreement'
  assert_contains "$MODULE_OUT" 'settings.json: missing or does not parse' 'the missing record is named'
}

test_cell_source_no_image_sends_flagged() {
  local root="$FIXTURE_DIR/nosource"
  write_default_tree "$root"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    manifest.cells[1].sources = ["src/reasoning/agent/skills/", "docs/reference/"];
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a declared source no image sends to the path fails'
  assert_contains "$GATE_OUT" "declares source 'docs/reference/'" 'the source is named'
  assert_contains "$GATE_OUT" 'which no image row sends to this runtime path' 'the direction is named'
}

test_destination_no_cell_declares_flagged() {
  local root="$FIXTURE_DIR/nocell"
  write_default_tree "$root"
  printf 'COPY docs/reference/   /opt/workflow/agent/reference/\n' \
    >> "$root/src/reasoning/agent-runtime/pi/provider.dockerfile"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    manifest.image.push({ provider: "pi", source: "docs/reference/", destination: "/opt/workflow/agent/reference/" });
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a destination in the agent tree with no cell fails'
  assert_contains "$GATE_OUT" "sends 'docs/reference/' to '/opt/workflow/agent/reference/'" 'the destination is named'
  assert_contains "$GATE_OUT" 'which no cell declares' 'the rule is named'
}

test_none_cell_for_a_copied_folder_flagged() {
  local root="$FIXTURE_DIR/nonecopied"
  write_default_tree "$root"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    manifest.cells = manifest.cells.filter((cell) => cell.runtime_path !== "/opt/workflow/agent/skills/");
    manifest.cells.find((cell) => cell.runtime_path === "none").sources = ["src/reasoning/agent/skills/"];
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  run_gate "$root"
  assert_rc 1 "$GATE_RC" "a copied folder declared as 'none' fails"
  assert_contains "$GATE_OUT" "runtime path 'none' while pi copies" 'the copy is named'
}

# When: the settings record names the harness roots only through its package entries
# Then: the gate reads the same roots from them and the tree still passes
test_roots_from_the_package_entries_alone_pass() {
  local root="$FIXTURE_DIR/packages-only"
  write_default_tree "$root"
  cat > "$root/src/reasoning/agent-runtime/pi/config/agent/settings.json" <<'EOF'
{
  "packages": ["/opt/workflow/agent", "/opt/workflow/agent/modules/coding-agent"]
}
EOF
  run_gate "$root"
  assert_rc 0 "$GATE_RC" 'the package entries alone name the roots'
}

# When: an /opt path sits outside every root the settings record names
# Then: the gate reports it and names the settings record
test_opt_path_outside_settings_roots_flagged() {
  local root="$FIXTURE_DIR/notroot"
  write_default_tree "$root"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    for (const row of manifest.image) {
      if (row.destination === "/opt/workflow/agent/skills/") row.destination = "/opt/elsewhere/skills/";
    }
    manifest.cells.find((cell) => cell.runtime_path === "/opt/workflow/agent/skills/").runtime_path = "/opt/elsewhere/skills/";
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  sed -i 's#/opt/workflow/agent/skills/#/opt/elsewhere/skills/#' "$root/src/reasoning/agent-runtime/pi/provider.dockerfile"
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'an /opt path outside the settings roots fails'
  assert_contains "$GATE_OUT" 'is not a root in' 'the settings record is named'
}

test_provisioned_cell_without_provision_row_flagged() {
  local root="$FIXTURE_DIR/noprovision"
  write_default_tree "$root"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    delete manifest.provision;
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a $AGENT_HOME cell with no provision row fails'
  assert_contains "$GATE_OUT" "sits in no provision row's home" 'the home is named'
}

test_one_source_two_destinations_flagged() {
  local root="$FIXTURE_DIR/disagree"
  write_default_tree "$root"
  write_provider_dockerfile "$root" fixture \
    'COPY src/reasoning/agent/skills/   /opt/other/skills/' \
    'ENV AGENT_HOME=/home/agentuser/.fixture'
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    manifest.image.push({ provider: "fixture", source: "src/reasoning/agent/skills/", destination: "/opt/other/skills/" });
    manifest.env.push({ provider: "fixture", name: "AGENT_HOME", value: "/home/agentuser/.fixture" });
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'one source landing in two places fails'
  assert_contains "$GATE_OUT" "one source has one runtime path" 'the rule is named'
  assert_contains "$GATE_OUT" '/opt/other/skills/' 'the second destination is named'
}

test_two_cells_claiming_one_folder_flagged() {
  local root="$FIXTURE_DIR/duplicate"
  write_default_tree "$root"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    manifest.cells.find((cell) => cell.runtime_path === "none").sources = ["src/reasoning/agent/skills/"];
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'two cells claiming one folder fails'
  assert_contains "$GATE_OUT" 'is already declared by cells[' 'the other cell is named'
}

test_none_cell_naming_an_image_path_flagged() {
  local root="$FIXTURE_DIR/noneimage"
  write_default_tree "$root"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    manifest.cells.find((cell) => cell.runtime_path === "none").loader =
      "a prompt names a file here by its repository-relative path, and the image carries it at /opt/workflow/agent/skills/";
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a surface no image carries naming an image path fails'
  assert_contains "$GATE_OUT" 'a surface no image carries names the image path' 'the rule is named'
}

test_providerless_cell_naming_a_provider_flagged() {
  local root="$FIXTURE_DIR/providername"
  write_default_tree "$root"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    manifest.cells[0].loader = "pi lists this path as a prompt root";
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a surface that belongs to no provider naming one fails'
  assert_contains "$GATE_OUT" "a surface that belongs to no provider names 'pi'" 'the provider is named'
}

test_cell_without_a_loader_flagged() {
  local root="$FIXTURE_DIR/noloader"
  write_default_tree "$root"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    delete manifest.cells[0].loader;
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a cell with no loader fails'
  assert_contains "$GATE_OUT" 'declares no loader' 'the field is named'
}

test_cell_carrying_a_retired_key_flagged() {
  local root="$FIXTURE_DIR/retiredkey"
  write_default_tree "$root"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    manifest.cells[1].reachable = [{ path: "docs/", holds: "x", condition: "y" }];
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a retired cell key fails the gate'
  assert_contains "$GATE_OUT" "declares 'reachable', which a cell does not carry" 'the key is named'
}

test_report_prints_the_surface_identically_twice() {
  local root="$FIXTURE_DIR/report"
  write_default_tree "$root"
  local first second
  first="$(node "$MODULE" report --root "$root")"
  second="$(node "$MODULE" report --root "$root")"
  assert_eq "$first" "$second" 'two runs print the same bytes'
  assert_contains "$first" 'session	/opt/sandbox/lib/' 'the session rows are reported'
  assert_contains "$first" 'cell	0	src/reasoning/agent/prompts/' 'each cell is reported with its runtime path'
  assert_contains "$first" 'mount	pi	' 'each mount is reported'
  assert_contains "$first" 'image	pi	src/reasoning/agent/skills/' 'the delivery rows are reported'
}

test_mount_row_absent_from_the_overlay_flagged() {
  local root="$FIXTURE_DIR/mount-row-only"
  write_default_tree "$root"
  write_compose "$root" pi '\${SANDBOX_DIR}/.pi/agent/skills=>/home/agentuser/.pi/agent/skills'
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a manifest mount row with no overlay item fails'
  assert_contains "$GATE_OUT" 'is absent from the compose overlay' 'the side that is missing is named'
}

test_mount_in_the_overlay_not_declared_flagged() {
  local root="$FIXTURE_DIR/mount-overlay-only"
  write_default_tree "$root"
  write_compose "$root" pi \
    '\${SANDBOX_DIR}/.pi/agent/skills=>/home/agentuser/.pi/agent/skills' \
    '\${SANDBOX_DIR}/.pi/model-recommendations.md=>/home/agentuser/.pi/model-recommendations.md' \
    '\${SANDBOX_DIR}/.pi/agent/prompts=>/home/agentuser/.pi/agent/prompts'
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'an overlay mount with no manifest row fails'
  assert_contains "$GATE_OUT" 'which the manifest does not declare' 'the side that is missing is named'
  assert_contains "$GATE_OUT" 'agent/prompts' 'the mount is named'
}

test_pairs_cli_emits_both_layers() {
  local root="$FIXTURE_DIR/pairs"
  write_default_tree "$root"
  run_module pairs --root "$root"
  assert_rc 0 "$MODULE_RC" 'the pairs command succeeds'
  assert_contains "$MODULE_OUT" 'image	pi	src/reasoning/agent/prompts/	/opt/workflow/agent/prompts/' 'the image pair is emitted'
  # The provision row resolves through the provider's AGENT_HOME, so a file
  # beneath the template has a second destination.
  assert_contains "$MODULE_OUT" 'provision	pi	src/reasoning/agent-runtime/pi/config/	/home/agentuser/.pi/' 'the provision pair is resolved'
}

test_session_cli_emits_the_paths() {
  local root="$FIXTURE_DIR/session"
  write_default_tree "$root"
  run_module session --root "$root"
  assert_rc 0 "$MODULE_RC" 'the session command succeeds'
  assert_contains "$MODULE_OUT" '/home/agentuser/sandbox/' 'the project tree is emitted'
  assert_contains "$MODULE_OUT" '/opt/sandbox/lib/' 'the library root is emitted'
}

test_providers_row_expands_to_one_pair_per_provider() {
  local root="$FIXTURE_DIR/providersrow"
  write_default_tree "$root"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    manifest.image = [
      { providers: ["a", "b"], source: "src/libs/", destination: "/opt/sandbox/lib/" }
    ];
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  run_module pairs --root "$root"
  assert_rc 0 "$MODULE_RC" 'a providers row yields one pair per provider'
  assert_contains "$MODULE_OUT" $'image\ta\tsrc/libs/\t/opt/sandbox/lib/' 'the first provider pair is emitted'
  assert_contains "$MODULE_OUT" $'image\tb\tsrc/libs/\t/opt/sandbox/lib/' 'the second provider pair is emitted'
}

test_row_with_both_provider_keys_flagged() {
  local root="$FIXTURE_DIR/bothkeys"
  write_default_tree "$root"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    manifest.image[0].providers = ["pi"];
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a row carrying both provider keys fails'
  assert_contains "$GATE_OUT" 'image[0]: carries both' 'the row and the rule are named'
}

test_row_with_neither_provider_key_flagged() {
  local root="$FIXTURE_DIR/neitherkey"
  write_default_tree "$root"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    delete manifest.image[0].provider;
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a row carrying neither provider key fails'
  assert_contains "$GATE_OUT" 'image[0]: carries neither' 'the row and the rule are named'
}

test_row_naming_unknown_provider_flagged() {
  local root="$FIXTURE_DIR/unknownprovider"
  write_default_tree "$root"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    manifest.image.push({ provider: "ghost", source: "docs/reference/", destination: "/opt/sandbox/docs/reference/" });
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a row naming an unknown provider fails'
  assert_contains "$GATE_OUT" "names provider 'ghost', which carries no dockerfile" 'the unknown provider is named'
}

test_module_root_with_no_package_entry_flagged() {
  local root="$FIXTURE_DIR/nopackage"
  write_default_tree "$root"
  node -e '
    const fs = require("fs");
    const p = process.argv[1];
    const settings = JSON.parse(fs.readFileSync(p, "utf8"));
    settings.packages = ["/opt/workflow/agent"];
    fs.writeFileSync(p, JSON.stringify(settings, null, 2));
  ' "$root/src/reasoning/agent-runtime/pi/config/agent/settings.json"
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a module root no package entry enables fails'
  assert_contains "$GATE_OUT" "/opt/workflow/agent/modules/coding-agent/prompts/' is not a root in" 'the record is named'
}

test_prompt_name_in_two_roots_flagged() {
  local root="$FIXTURE_DIR/promptname"
  write_default_tree "$root"
  mkdir -p "$root/src/reasoning/agent/prompts" "$root/workflow/coding-agent/prompts"
  printf -- '---\ndescription: probe\n---\n' > "$root/src/reasoning/agent/prompts/plan.md"
  printf -- '---\ndescription: probe\n---\n' > "$root/workflow/coding-agent/prompts/plan.md"
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'one prompt name in two roots fails'
  assert_contains "$GATE_OUT" "prompts: 'plan.md' is held by" 'both roots are named'
}

test_skill_name_in_two_roots_flagged() {
  local root="$FIXTURE_DIR/skillname"
  write_default_tree "$root"
  mkdir -p "$root/src/reasoning/agent/skills/check-in" "$root/workflow/coding-agent/skills/check-in"
  printf -- '---\nname: check-in\ndescription: probe\n---\n' > "$root/src/reasoning/agent/skills/check-in/SKILL.md"
  printf -- '---\nname: check-in\ndescription: probe\n---\n' > "$root/workflow/coding-agent/skills/check-in/SKILL.md"
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'one skill name in two roots fails'
  assert_contains "$GATE_OUT" "skills: 'check-in' is held by" 'both roots are named'
}

# When: a cell's runtime path is inside the session's project-tree row, nothing
# copies it, and the provider's settings record names it
# Then: the tree passes, because the declaration and the record agree
test_project_tree_cell_named_by_the_settings_passes() {
  local root="$FIXTURE_DIR/projecttree"
  write_default_tree "$root"
  add_project_cell "$root"
  run_gate "$root"
  assert_rc 0 "$GATE_RC" 'a project-tree cell the settings record names passes'
}

# When: the cell declares a project-tree surface and the settings record omits it
# Then: the gate reports it, because the surface is declared and never loaded
test_project_tree_cell_missing_from_settings_flagged() {
  local root="$FIXTURE_DIR/projecttree-nokey"
  write_default_tree "$root"
  add_project_cell "$root"
  settings_edit "$root" '
    settings.prompts = (settings.prompts ?? []).filter((entry) => !entry.includes(".agents/prompts"));
  '
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a project-tree cell the settings record omits fails'
  assert_contains "$GATE_OUT" "names no '/home/agentuser/sandbox/.agents/prompts' in its prompts key" 'the record and the path are named'
}

# When: the settings record names a different path from the one the cell declares
# Then: the gate reports both, because the cell names one and the record loads
#       the other
test_project_tree_cell_named_at_another_path_flagged() {
  local root="$FIXTURE_DIR/projecttree-elsewhere"
  write_default_tree "$root"
  add_project_cell "$root"
  settings_edit "$root" '
    settings.prompts = (settings.prompts ?? []).map((entry) => entry.includes(".agents/prompts") ? "/home/agentuser/sandbox/docs/prompts" : entry);
  '
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a project-tree cell named at another path fails'
  assert_contains "$GATE_OUT" "names no '/home/agentuser/sandbox/.agents/prompts'" 'the declared path is named'
}

# When: a project-tree cell names no provider
# Then: no settings record can carry it, and the gate says so
test_project_tree_cell_with_no_provider_flagged() {
  local root="$FIXTURE_DIR/projecttree-noprovider"
  write_default_tree "$root"
  add_project_cell "$root"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    delete manifest.cells.find((cell) => cell.runtime_path.includes(".agents/prompts")).provider;
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a project-tree cell naming no provider fails'
  assert_contains "$GATE_OUT" 'names no provider whose settings record reads it' 'the cell is named'
}

# When: an image row sends a folder a project-tree cell declares
# Then: the surface has two homes, and the gate names the copy
test_project_tree_cell_for_a_copied_folder_flagged() {
  local root="$FIXTURE_DIR/projecttree-copied"
  write_default_tree "$root"
  add_project_cell "$root"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    manifest.cells.find((cell) => cell.runtime_path.includes(".agents/prompts")).sources = ["src/reasoning/agent/prompts/"];
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a project-tree cell for a copied folder fails'
  assert_contains "$GATE_OUT" "runtime path 'the project tree' while pi copies" 'the copy is named'
}

run_test test_conforming_tree_passes
run_test test_manifest_row_with_no_copy_line_flagged
run_test test_copy_line_with_no_manifest_row_flagged
run_test test_env_line_with_no_manifest_row_flagged
run_test test_template_entrypoint_disagreement_flagged
run_test test_missing_manifest_fails_closed
run_test test_no_provider_dockerfile_reported
run_test test_missing_settings_reported
run_test test_roots_from_the_package_entries_alone_pass
run_test test_cell_source_no_image_sends_flagged
run_test test_destination_no_cell_declares_flagged
run_test test_none_cell_for_a_copied_folder_flagged
run_test test_opt_path_outside_settings_roots_flagged
run_test test_provisioned_cell_without_provision_row_flagged
# Given: a manifest build row naming a source the tree does not carry
# When:  the layout gate runs
# Then:  it fails and names the row and the path
# Asserts: the build layer cannot declare a context path that does not exist
test_a_build_row_naming_a_missing_source_fails() {
  local root="$FIXTURE_DIR/buildrow"
  write_default_tree "$root"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    manifest.build = [{ source: "src/not-there/" }];
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  run_gate "$root"
  assert_rc 1 "$GATE_RC" 'a build row pointing at nothing fails'
  assert_contains "$GATE_OUT" "is not in the tree" 'the missing source is named'
}

# Given: a manifest build row whose source the tree carries
# When:  the layout gate runs
# Then:  the row passes and the gate stays clean
# Asserts: the check's positive branch, so the negative above is not vacuous
test_a_build_row_with_a_real_source_passes() {
  local root="$FIXTURE_DIR/buildrow_ok"
  write_default_tree "$root"
  mkdir -p "$root/src/reg"
  printf 'x' > "$root/src/reg/lock.json"
  manifest_edit "$root" '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    manifest.build = [{ source: "src/reg/" }];
    fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2));
  '
  run_gate "$root"
  assert_rc 0 "$GATE_RC" 'a build row with a real source passes'
}

run_test test_one_source_two_destinations_flagged
run_test test_a_build_row_naming_a_missing_source_fails
run_test test_a_build_row_with_a_real_source_passes
run_test test_two_cells_claiming_one_folder_flagged
run_test test_none_cell_naming_an_image_path_flagged
run_test test_project_tree_cell_named_by_the_settings_passes
run_test test_project_tree_cell_missing_from_settings_flagged
run_test test_project_tree_cell_named_at_another_path_flagged
run_test test_project_tree_cell_with_no_provider_flagged
run_test test_project_tree_cell_for_a_copied_folder_flagged
run_test test_providerless_cell_naming_a_provider_flagged
run_test test_cell_without_a_loader_flagged
run_test test_cell_carrying_a_retired_key_flagged
run_test test_module_root_with_no_package_entry_flagged
run_test test_prompt_name_in_two_roots_flagged
run_test test_skill_name_in_two_roots_flagged
run_test test_report_prints_the_surface_identically_twice
run_test test_mount_row_absent_from_the_overlay_flagged
run_test test_mount_in_the_overlay_not_declared_flagged
run_test test_pairs_cli_emits_both_layers
run_test test_session_cli_emits_the_paths
run_test test_providers_row_expands_to_one_pair_per_provider
run_test test_row_with_both_provider_keys_flagged
run_test test_row_with_neither_provider_key_flagged
run_test test_row_naming_unknown_provider_flagged

test_done
