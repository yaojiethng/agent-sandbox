
import { relative, resolve } from "node:path";
import { readFileSync } from "node:fs";

import {
  check_mentions,
  check_root_index,
  mention_files_index,
  mention_sets_index,
  subject_finding,
} from "./resolution.mjs";
import { index } from "./index.mjs";
import { check_routes_index, TAXONOMY_REL } from "./agreement.mjs";
import { check_model } from "./model.mjs";
import { read as fs_read, walk as fs_walk } from "./tree.mjs";
import { changes as git_changes, read_at, walk_at } from "./git_tree.mjs";
import { reach_closure } from "./change_closure.mjs";
import { load_manifest_text, MANIFEST_REL } from "../../src/build/container-interface.mjs";
import { record_exempt, record_scope, LAYOUT_REL } from "../../src/build/record-layout.mjs";

const MODEL_DIR_REL = "tests/model/reach";
const FINDINGS_REL = MODEL_DIR_REL + "/findings.md";
const CATALOG_REL = "tests/mutations/catalog.jsonl";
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

function layout_of(root) {
  const text = read_text(resolve(root, LAYOUT_REL));
  if (text === null) return {};
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error("reach: " + LAYOUT_REL + " does not parse: " + error.message);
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

  const fsWalk = fs_walk(root);
  let [files, manifest] = fs_read(root, fsWalk);
  let closure = null;
  if (scope === "change") {
    const baseWalk = walk_at(root, base);
    const before = read_at(root, base, baseWalk);
    const changed = git_changes(root, base);
    closure = new Set(reach_closure(before, fsWalk, changed));
  }
  if (manifestOverride) manifest = load_manifest_text(require_text(manifestOverride, "--manifest"));
  const findings_path = modelOverride ? resolve(modelOverride, "findings.md") : resolve(root, FINDINGS_REL);
  if (modelOverride) files.set(FINDINGS_REL, require_text(findings_path, "--model"));
  if (taxonomyOverride) files.set(TAXONOMY_REL, require_text(taxonomyOverride, "--taxonomy"));
  const ix = index(fsWalk, [files, manifest], root);

  const routes = check_routes_index(ix);
  const layout = layout_of(root);
  const records = record_scope(layout);
  const skip = (file) => record_exempt(records, file, ix.files.get(file) || "");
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
    findings_text: ix.files.get(FINDINGS_REL) ?? "",
    catalog_text: read_text(catalog_path) ?? "",
    taxonomy_text: ix.files.get(TAXONOMY_REL) ?? "",
    labels: {
      findings: label_of(findings_path),
      catalog: label_of(catalog_path),
      taxonomy: label_of(taxonomyOverride || resolve(root, TAXONOMY_REL)),
    },
  });
  const touched = (paths) => closure === null || paths.some((path) => closure.has(path));
  const findings = [
    ...(touched([MANIFEST_REL, TAXONOMY_REL]) ? routes.findings : []),
    ...links,
    ...(touched([FINDINGS_REL, TAXONOMY_REL, CATALOG_REL]) ? model.findings : []),
  ];
  for (const finding of findings) process.stdout.write(finding.detail + "\n");
  process.stdout.write(
    findings.length === 0
      ? "reach: clean across " +
          routes.mountPoints +
          " mount point(s), " +
          routes.folders +
          " folder(s), " +
          model.rowCount +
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

