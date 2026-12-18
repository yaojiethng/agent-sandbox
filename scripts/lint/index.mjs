import { manifest_rows } from "../../src/build/container-interface.mjs";
import { placements_of_manifest, readers_of_placements } from "../../src/build/placements.mjs";
import { snapshot } from "./snapshot.mjs";
import { tree } from "./tree.mjs";
import { lines_outside_fences } from "./markdown.mjs";

function anchor_of(heading) {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9 _-]/g, "")
    .replace(/ /g, "-");
}

const SETUP_CORPUS = /^(workflow\/[^/]+\/skills\/initialize\/assets\/conventions)(?:\/([^/]+))?$/;

function setup_from_dirs(dirs) {
  const names = [];
  const roots = new Set();
  for (const dir of dirs) {
    const match = SETUP_CORPUS.exec(dir);
    if (!match) continue;
    roots.add(match[1] + "/");
    if (match[2]) names.push(match[2]);
  }
  return { seeded: new Set(names), setup_roots: [...roots] };
}

export function index(snapshot, project_root) {
  const prefix = String(project_root).replace(/\/+$/, "") + "/";
  const dirs = snapshot.dirs || [];
  const path_set = new Set(snapshot.paths);
  for (const dir of dirs) path_set.add(dir);
  const anchors = new Map();
  for (const [path, text] of snapshot.files) anchors.set(path, anchors_of_text(text));
  const { seeded: seeded_set, setup_roots } = setup_from_dirs(dirs);
  const placements = placements_of_manifest(snapshot.manifest, prefix);
  return {
    readers: readers_of_placements(placements, prefix),
    manifest: snapshot.manifest,
    project_root: prefix,
    files: snapshot.files,
    path_set,
    anchors,
    dirs,
    seeded: seeded_set,
    setup_roots,
    placements,
    has_corpus: seeded_set.size > 0,
  };
}

export function has_path(ix, path) {
  return ix.path_set.has(path.replace(/\/+$/, ""));
}

export function anchors_of_text(text) {
  const out = [];
  for (const { line } of lines_outside_fences(text)) {
    if (!/^#+[ \t]/.test(line)) continue;
    out.push(anchor_of(line.replace(/^#+[ \t]*/, "").replace(/[ \t]*#*$/, "")));
  }
  return out;
}

const memo = new Map();

export function repo_index(root) {
  const key = String(root);
  if (!memo.has(key)) memo.set(key, index(snapshot(tree(key)), key));
  return memo.get(key);
}
