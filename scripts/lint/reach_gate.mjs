
import { basename, dirname, relative, resolve } from "node:path";

import {
  check_mentions,
  check_root_index,
  mention_files_index,
  mention_sets_index,
  placements_of,
  index,
} from "./resolution.mjs";
import { check_routes_index } from "./agreement.mjs";
import { check_partition_index } from "./partition.mjs";
import { snapshot } from "./snapshot.mjs";
import { tree as fs_tree } from "./tree.mjs";
import { changes as git_changes, tree_at } from "./git_tree.mjs";
import { reach_closure } from "./change_closure.mjs";

const MODEL_DIR_REL = "tests/model/reach";
const CATALOG_REL = "tests/mutations/catalog.jsonl";
const TAXONOMY_REL = "docs/reference/documentation_taxonomy.md";
const FINDINGS_BEGIN = "<!-- BEGIN GENERATED: reach-findings -->";
const FINDINGS_END = "<!-- END GENERATED: reach-findings -->";

// FINDING_NAMES -- every finding name the gate emits. `check_model` holds this set equal
// to the source's declared set, so a name added here without a row, or a row
// added without a name, is a finding.
export const FINDING_NAMES = [
  "absent-skill",
  "missing-fragment",
  "missing-target",
  "outside-context-root",
  "route",
  "undeclared-root",
  "unseeded-convention",
];

function block_of(text, begin, end) {
  const start = text.indexOf(begin);
  if (start < 0) return undefined;
  const from = start + begin.length;
  const stop = text.indexOf(end, from);
  if (stop < 0) return undefined;
  return text.slice(from, stop).replace(/^\n/, "").replace(/\n+$/, "");
}

export function finding_rows(text) {
  const rows = [];
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|") || /^\|[\s|:-]+\|$/.test(trimmed)) continue;
    const cells = trimmed
      .replace(/^\||\|$/g, "")
      .split("|")
      .map((cell) => cell.trim())
      .map((cell) => (/^`[^`]*`$/.test(cell) ? cell.slice(1, -1) : cell));
    if (cells[0] === "Finding" || cells.length < 4) continue;
    rows.push({ name: cells[0], rule: cells[1], fixture: cells[2], mutation: cells[3] });
  }
  return rows;
}

export function render_findings(rows) {
  const lines = ["| Finding | Rule | Fixture | Mutation |", "|---|---|---|---|"];
  for (const row of rows) {
    lines.push("| `" + row.name + "` | " + row.rule + " | " + row.fixture + " | `" + row.mutation + "` |");
  }
  return lines.join("\n");
}

function catalog_ids(text) {
  const ids = new Set();
  for (const line of text.split("\n")) {
    if (line.trim() === "") continue;
    try {
      const row = JSON.parse(line);
      if (row.id !== undefined) ids.add(String(row.id));
    } catch {
    }
  }
  return ids;
}

export function check_model(model) {
  const { names: source = "", catalog = "", taxonomy = "" } = model;
  const labels = model.labels || {};
  const where = labels.names || MODEL_DIR_REL + "/findings.md";
  const catalog_label = labels.catalog || CATALOG_REL;
  const taxonomy_label = labels.taxonomy || TAXONOMY_REL;
  if (source === "") return { findings: [], names: 0 };
  const findings = [];
  const add = (subject, message) =>
    findings.push({ file: subject, line: 0, target: subject, name: "model", failed: [], detail: subject + ": " + message });
  const rows = finding_rows(block_of(source, FINDINGS_BEGIN, FINDINGS_END) ?? "");
  if (rows.length === 0) {
    add(where, "declares no finding row inside its generated block");
    return { findings, names: 0 };
  }
  const declared = rows.map((row) => row.name);
  for (const name of FINDING_NAMES) {
    if (!declared.includes(name)) add(where, "the gate emits `" + name + "` and no row declares it");
  }
  for (const name of declared) {
    if (!FINDING_NAMES.includes(name)) add(where, "declares `" + name + "`, which the gate never emits");
  }
  const ids = catalog_ids(catalog);
  for (const row of rows) {
    if (!row.rule || !row.fixture || !row.mutation) {
      add(where, "the row for `" + row.name + "` leaves a cell empty");
      continue;
    }
    if (!/^\d+$/.test(row.mutation)) {
      add(where, "the row for `" + row.name + "` names no mutation id");
      continue;
    }
    if (!ids.has(row.mutation)) {
      add(where, "the row for `" + row.name + "` names mutation " + row.mutation + ", which " + catalog_label + " does not carry");
    }
  }
  if (taxonomy === "") {
    add(taxonomy_label, "cannot be read, so the rendered finding table is unstated");
  } else {
    const rendered = block_of(taxonomy, FINDINGS_BEGIN, FINDINGS_END);
    if (rendered === undefined) add(taxonomy_label, "carries no rendered finding table, so the model is stated in one place only");
    else if (rendered !== render_findings(rows)) add(taxonomy_label, "the rendered finding table disagrees with " + where);
  }
  return { findings, names: rows.length };
}

function edge_text(path) {
  return fs_tree(dirname(path)).read(basename(path)) || "";
}

function layout_of(t) {
  const text = t.read("src/build/record-layout.json");
  if (text === null) return {};
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error("reach: src/build/record-layout.json does not parse: " + error.message);
  }
}

function main(argv) {
  const value_of = (flag, fallback) => {
    const at = argv.indexOf(flag);
    return at >= 0 && argv[at + 1] ? argv[at + 1] : fallback;
  };
  const root = resolve(value_of("--root", process.cwd()));
  const scope = value_of("--scope", "tree");
  const base = value_of("--base", "HEAD");

  let only = null;
  let closure_size = 0;
  const fsTree = fs_tree(root);
  const snap = snapshot(fsTree);
  if (scope === "change") {
    const before = snapshot(tree_at(root, base));
    const changed = git_changes(root, base);
    const set = new Set(reach_closure(before, snap, changed));
    only = set;
    closure_size = set.size;
  }
  const ix = index(snap, root);

  const routeTexts = {};
  const manifestOverride = value_of("--manifest", "");
  if (manifestOverride) routeTexts.manifest = JSON.parse(edge_text(resolve(root, manifestOverride)));
  const taxonomyOverride = value_of("--taxonomy", "");
  if (taxonomyOverride) routeTexts.taxonomy = edge_text(resolve(root, taxonomyOverride));
  const routes = check_routes_index(ix, routeTexts);
  const { recordTrees = [], recordArchives = [] } = layout_of(fsTree);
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
    if (!only || mention_files_index(ix).includes(file)) links.push(...check_mentions(file, text, sets));
  }
  const modelPaths = {
    model: resolve(root, value_of("--model", MODEL_DIR_REL)),
    catalog: resolve(root, value_of("--catalog", CATALOG_REL)),
    taxonomy: resolve(root, value_of("--taxonomy", TAXONOMY_REL)),
  };
  const textAt = (path) => {
    const rel = relative(root, path).replace(/\\/g, "/");
    return ix.files.has(rel) ? ix.files.get(rel) : edge_text(path);
  };
  const model = check_model({
    names: textAt(resolve(modelPaths.model, "findings.md")),
    catalog: textAt(modelPaths.catalog),
    taxonomy: textAt(modelPaths.taxonomy),
    labels: {
      names: MODEL_DIR_REL + "/findings.md",
      catalog: CATALOG_REL,
      taxonomy: TAXONOMY_REL,
    },
  });
  const placements = placements_of(root);
  const partition = check_partition_index(ix).map((line) => ({ file: line.split(":")[0], line: 0, target: line, name: "partition", failed: [], detail: line }));
  const findings = [...routes.findings, ...links, ...model.findings, ...partition];
  for (const finding of findings) process.stdout.write(finding.detail + "\n");
  process.stdout.write(
    findings.length === 0
      ? "reach: clean across " +
          routes.mountPoints +
          " mount point(s), " +
          routes.folders +
          " folder(s), " +
          model.names +
          " finding(s), " +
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

