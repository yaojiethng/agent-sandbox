
import { relative, resolve } from "node:path";
import { readFileSync } from "node:fs";

import {
  check_mentions,
  check_root_index,
  mention_files_index,
  mention_sets_index,
  index,
} from "./resolution.mjs";
import { check_routes_index, TAXONOMY_REL } from "./agreement.mjs";
import { snapshot } from "./snapshot.mjs";
import { tree as fs_tree } from "./tree.mjs";
import { changes as git_changes, tree_at } from "./git_tree.mjs";
import { reach_closure } from "./change_closure.mjs";
import { load_manifest_text } from "../../src/build/container-interface.mjs";

const MODEL_DIR_REL = "tests/model/reach";
const FINDINGS_REL = MODEL_DIR_REL + "/findings.md";
const CATALOG_REL = "tests/mutations/catalog.jsonl";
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

export function check_model({ names: source, catalog, taxonomy, labels }) {
  const where = labels.names;
  const catalog_label = labels.catalog;
  const taxonomy_label = labels.taxonomy;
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

function read_text(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
}

function require_text(path, flag) {
  const text = read_text(path);
  if (text === null) throw new Error("reach: " + flag + " names " + path + ", which cannot be read");
  return text;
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
  if (scope !== "tree" && scope !== "change") {
    throw new Error("reach: --scope '" + scope + "' is not tree or change");
  }

  const override = (flag) => {
    const value = value_of(flag, "");
    return value ? resolve(root, value) : "";
  };
  const manifestOverride = override("--manifest");
  const taxonomyOverride = override("--taxonomy");
  const modelOverride = override("--model");
  const catalogOverride = override("--catalog");

  const fsTree = fs_tree(root);
  const snap = snapshot(fsTree);
  let closure = null;
  if (scope === "change") {
    const before = snapshot(tree_at(root, base));
    const changed = git_changes(root, base);
    closure = new Set(reach_closure(before, snap, changed));
  }
  if (manifestOverride) snap.manifest = load_manifest_text(require_text(manifestOverride, "--manifest"));
  const findings_path = modelOverride ? resolve(modelOverride, "findings.md") : resolve(root, FINDINGS_REL);
  if (modelOverride) snap.files.set(FINDINGS_REL, require_text(findings_path, "--model"));
  if (taxonomyOverride) snap.files.set(TAXONOMY_REL, require_text(taxonomyOverride, "--taxonomy"));
  const ix = index(snap, root);

  const routes = check_routes_index(ix);
  const { recordTrees = [], recordArchives = [] } = layout_of(fsTree);
  const skip = (file) => {
    if (recordArchives.some((tree) => file.startsWith(tree))) return true;
    if (!recordTrees.some((tree) => file.startsWith(tree))) return false;
    return !/^status:\s*Active\s*$/m.test(ix.files.get(file) || "");
  };
  const markdown = (paths) => [...paths].filter((path) => path.endsWith(".md"));
  const corpus = closure === null ? [...ix.files.keys()] : markdown(closure);
  const links = check_root_index(ix, corpus, skip);
  const sets = mention_sets_index(ix);
  const mention_files = new Set(mention_files_index(ix));
  const mention_corpus = closure === null ? [...mention_files] : markdown(closure).filter((file) => mention_files.has(file));
  for (const file of mention_corpus) {
    if (skip(file)) continue;
    const text = ix.files.get(file);
    if (text === undefined) continue;
    links.push(...check_mentions(file, text, sets));
  }
  const label_of = (path) => {
    const rel = relative(root, path).replace(/\\/g, "/");
    return rel.startsWith("..") ? path : rel;
  };
  const catalog_path = catalogOverride || resolve(root, CATALOG_REL);
  const model = check_model({
    names: ix.files.get(FINDINGS_REL) ?? "",
    catalog: read_text(catalog_path) ?? "",
    taxonomy: ix.files.get(TAXONOMY_REL) ?? "",
    labels: {
      names: label_of(findings_path),
      catalog: label_of(catalog_path),
      taxonomy: label_of(taxonomyOverride || resolve(root, TAXONOMY_REL)),
    },
  });
  const findings = [...routes.findings, ...links, ...model.findings];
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
          ix.placements.length +
          " placement(s)" +
          (closure === null ? "" : ", " + closure.size + " file(s) in the change closure") +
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

