// scripts/lint/reach_gate.mjs
// The reach model's binding, and the command that runs the checkers over one
// root.
//
// The model's source is `tests/model/reach/`: `model.md` states the records, the
// resolution and the laws L1-L4, and `kinds.md` the closed finding set with the
// fixture and the mutation that bind each kind. This module holds three
// bindings of that source, and `check_model` reports a break in each:
//
//   1. the kinds the gate emits are the kinds the source declares, both ways;
//   2. a declared kind names a mutation id the catalog carries;
//   3. the taxonomy's rendered kind table equals the source's.
//
// The rules live in the four checkers over the container interface:
// `resolution.mjs`, `agreement.mjs`, `partition.mjs` and `closure.mjs`. This
// command runs them together with the model's binding.
//
// The rule set is one value. `check_file_rules` is what the Markdown gate's
// adapter and this command both run, so no entry point selects rules for
// itself, and a rule cannot join one entry alone.
//
// The quantifier is the whole rule. "Some context reaches it" passes a pointer
// whose reader cannot open it, which is the defect this gate replaces.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  check_file,
  check_file_rules,
  check_file_index,
  check_mentions,
  check_placement_sources,
  check_root,
  check_root_index,
  markdown_files,
  mention_files,
  mention_files_index,
  mention_sets,
  mention_sets_index,
  parse_links,
  placements_of,
  seeded_conventions,
  seeded_conventions_index,
  unseeded_conventions,
  index,
} from "./resolution.mjs";
import { check_routes } from "./agreement.mjs";
import { check_partition, check_partition_index } from "./partition.mjs";
import { snapshot } from "./snapshot.mjs";
import { tree as fs_tree } from "./tree.mjs";
import { changes as git_changes, tree_at } from "./git_tree.mjs";
import { reach_closure } from "./change_closure.mjs";

export {
  check_file,
  check_file_rules,
  check_file_index,
  check_mentions,
  check_placement_sources,
  check_root,
  check_root_index,
  markdown_files,
  mention_files,
  mention_files_index,
  mention_sets,
  mention_sets_index,
  parse_links,
  placements_of,
  seeded_conventions,
  seeded_conventions_index,
  index,
  unseeded_conventions,
};


const MODEL_DIR_REL = "tests/model/reach";
const CATALOG_REL = "tests/mutations/catalog.jsonl";
const TAXONOMY_REL = "docs/reference/documentation_taxonomy.md";
const KINDS_BEGIN = "<!-- BEGIN GENERATED: reach-kinds -->";
const KINDS_END = "<!-- END GENERATED: reach-kinds -->";

// KINDS -- every finding kind the gate emits. `check_model` holds this set equal
// to the source’s declared set, so a kind added here without a row, or a row
// added without a kind, is a finding.
export const KINDS = [
  "absent-skill",
  "missing-fragment",
  "missing-target",
  "outside-context-root",
  "route",
  "undeclared-root",
  "unseeded-convention",
];

// block_of TEXT BEGIN END -- the body between two markers, or undefined.
function block_of(text, begin, end) {
  const start = text.indexOf(begin);
  if (start < 0) return undefined;
  const from = start + begin.length;
  const stop = text.indexOf(end, from);
  if (stop < 0) return undefined;
  return text.slice(from, stop).replace(/^\n/, "").replace(/\n+$/, "");
}

// kind_rows TEXT -- the rows of the generated kind table, as
// { kind, rule, fixture, mutation }, with the kind unwrapped from its backticks.
export function kind_rows(text) {
  const rows = [];
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|") || /^\|[\s|:-]+\|$/.test(trimmed)) continue;
    const cells = trimmed
      .replace(/^\||\|$/g, "")
      .split("|")
      .map((cell) => cell.trim())
      .map((cell) => (/^`[^`]*`$/.test(cell) ? cell.slice(1, -1) : cell));
    if (cells[0] === "Kind" || cells.length < 4) continue;
    rows.push({ kind: cells[0], rule: cells[1], fixture: cells[2], mutation: cells[3] });
  }
  return rows;
}

// render_kinds ROWS -- the generated body, so the taxonomy's copy is this
// function's output rather than a second hand-written table.
export function render_kinds(rows) {
  const lines = ["| Kind | Rule | Fixture | Mutation |", "|---|---|---|---|"];
  for (const row of rows) {
    lines.push("| `" + row.kind + "` | " + row.rule + " | " + row.fixture + " | `" + row.mutation + "` |");
  }
  return lines.join("\n");
}

// catalog_ids PATH -- every id the mutation catalog carries, so a kind's binding
// names a row that exists.
function catalog_ids(path) {
  const ids = new Set();
  for (const line of read_file(path).split("\n")) {
    if (line.trim() === "") continue;
    try {
      const row = JSON.parse(line);
      if (row.id !== undefined) ids.add(String(row.id));
    } catch {
      // A malformed row is the catalog's own check's finding, not this binding's.
    }
  }
  return ids;
}

// check_model ROOT OPTIONS -- the three bindings as findings of the gate's shape.
export function check_model(root, options = {}) {
  const dir = resolve(root, options.model || MODEL_DIR_REL);
  const source = read_file(resolve(dir, "kinds.md"));
  if (source === "") return { findings: [], kinds: 0 };
  const findings = [];
  const add = (subject, message) =>
    findings.push({ file: subject, line: 0, target: subject, kind: "model", failed: [], detail: subject + ": " + message });
  const where = MODEL_DIR_REL + "/kinds.md";
  const rows = kind_rows(block_of(source, KINDS_BEGIN, KINDS_END) ?? "");
  if (rows.length === 0) {
    add(where, "declares no kind row inside its generated block");
    return { findings, kinds: 0 };
  }
  const declared = rows.map((row) => row.kind);
  for (const kind of KINDS) {
    if (!declared.includes(kind)) add(where, "the gate emits `" + kind + "` and no row declares it");
  }
  for (const kind of declared) {
    if (!KINDS.includes(kind)) add(where, "declares `" + kind + "`, which the gate never emits");
  }
  const ids = catalog_ids(resolve(root, options.catalog || CATALOG_REL));
  for (const row of rows) {
    if (!row.rule || !row.fixture || !row.mutation) {
      add(where, "the row for `" + row.kind + "` leaves a cell empty");
      continue;
    }
    if (!/^\d+$/.test(row.mutation)) {
      add(where, "the row for `" + row.kind + "` names no mutation id");
      continue;
    }
    if (!ids.has(row.mutation)) {
      add(where, "the row for `" + row.kind + "` names mutation " + row.mutation + ", which " + CATALOG_REL + " does not carry");
    }
  }
  const taxonomy = read_file(resolve(root, options.taxonomy || TAXONOMY_REL));
  if (taxonomy === "") {
    add(TAXONOMY_REL, "cannot be read, so the rendered kind table is unstated");
  } else {
    const rendered = block_of(taxonomy, KINDS_BEGIN, KINDS_END);
    if (rendered === undefined) add(TAXONOMY_REL, "carries no rendered kind table, so the model is stated in one place only");
    else if (rendered !== render_kinds(rows)) add(TAXONOMY_REL, "the rendered kind table disagrees with " + where);
  }
  return { findings, kinds: rows.length };
}


// layout_of ROOT -- the record trees and archives the layout declares. A root
// that carries no layout exempts nothing, which is the state a fixture is in.
function layout_of(root) {
  try {
    return JSON.parse(readFileSync(resolve(root, "src/build/record-layout.json"), "utf8"));
  } catch {
    return {};
  }
}

function read_file(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return "";
  }
}

// --- the command -----------------------------------------------------------

function main(argv) {
  const value_of = (flag, fallback) => {
    const at = argv.indexOf(flag);
    return at >= 0 && argv[at + 1] ? argv[at + 1] : fallback;
  };
  const root = resolve(value_of("--root", process.cwd()));
  const scope = value_of("--scope", "tree");
  const base = value_of("--base", "HEAD");

  // The scope decides what the reference walk reads: the whole tree, or the
  // closure of the change set from `base` to the working tree. The closure is
  // computed from two snapshots loading through the same edges any other caller
  // uses, so a change that touches neither end of a link cannot fail it.
  let only = null;
  let closure_size = 0;
  const snap = snapshot(fs_tree(root));
  if (scope === "change") {
    const before = snapshot(tree_at(root, base));
    const changed = git_changes(root, base);
    const set = new Set(reach_closure(before, snap, changed));
    only = set;
    closure_size = set.size;
  }
  const ix = index(snap, root);

  const routes = check_routes(root, {
    manifest: value_of("--manifest", ""),
    taxonomy: value_of("--taxonomy", ""),
  });
  const { recordTrees = [], recordArchives = [] } = layout_of(root);
  const skip = (file) => {
    if (recordArchives.some((tree) => file.startsWith(tree))) return true;
    if (!recordTrees.some((tree) => file.startsWith(tree))) return false;
    return !/^status:\s*Active\s*$/m.test(ix.files.get(file) || "");
  };
  const corpus = only ? [...only].filter((path) => path.endsWith(".md")) : [...ix.files.keys()];
  const links = check_root_index(ix, corpus, skip);
  const sets = mention_sets_index(ix);
  const mention_corpus = only ? [...only].filter((path) => path.endsWith(".md")) : mention_files_index(ix);
  for (const file of mention_corpus) {
    if (skip(file)) continue;
    const text = ix.files.get(file);
    if (text === undefined) continue;
    if (!only || mention_files_index(ix).includes(file)) links.push(...check_mentions(root, file, text, sets));
  }
  const model = check_model(root, {
    model: value_of("--model", ""),
    catalog: value_of("--catalog", ""),
    taxonomy: value_of("--taxonomy", ""),
  });
  const placements = placements_of(root);
  const partition = check_partition_index(ix).map((line) => ({ file: line.split(":")[0], line: 0, target: line, kind: "partition", failed: [], detail: line }));
  const findings = [...routes.findings, ...links, ...model.findings, ...partition];
  for (const finding of findings) process.stdout.write(finding.detail + "\n");
  process.stdout.write(
    findings.length === 0
      ? "reach: clean across " +
          routes.mountPoints +
          " mount point(s), " +
          routes.folders +
          " folder(s), " +
          model.kinds +
          " kind(s), " +
          placements.length +
          " placement(s)" +
          (only ? ", " + closure_size + " file(s) in the change closure" : "") +
          " and the reference walk\n"
      : "reach: " + findings.length + " finding(s)\n",
  );
  return findings.length === 0 ? 0 : 1;
}



if (process.argv[1] && process.argv[1].endsWith("reach_gate.mjs")) {
  try {
    process.exit(main(process.argv.slice(2)));
  } catch (error) {
    process.stderr.write(error.message + "\n");
    process.exit(1);
  }
}

