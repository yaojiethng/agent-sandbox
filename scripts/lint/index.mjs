import { manifest_rows } from "../../src/build/container-interface.mjs";
import { placements_of_manifest, readers_of_placements } from "../../src/build/placements.mjs";
import { read, walk } from "./tree.mjs";
import { document } from "./markdown.mjs";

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

function mention_sets_of(files, manifest) {
  const skillNames = new Set();
  for (const path of files.keys()) {
    const match = /(?:^|\/)([^/]+)\/SKILL\.md$/.exec(path);
    if (match) skillNames.add(match[1]);
  }
  const rows = (key) => (manifest && Array.isArray(manifest[key]) ? manifest[key] : []);
  const homes = rows("env")
    .filter((row) => row.name === "AGENT_HOME" && typeof row.value === "string")
    .map((row) => row.value);
  const roots = [
    ...rows("image").map((row) => row.destination),
    ...rows("provision").flatMap((row) => [row.template, row.home]),
    ...rows("mounts").map((row) => row.target),
    ...rows("env").map((row) => row.value),
    ...rows("session").map((row) => row.path),
  ]
    .filter((path) => typeof path === "string" && (path.startsWith("/") || path.startsWith("$AGENT_HOME/")))
    .flatMap((path) => [path, ...homes.map((home) => path.replace(/^\$AGENT_HOME/, home))]);
  const zones = [
    ...new Set(
      roots
        .map((declaredRoot) =>
          declaredRoot.startsWith("$AGENT_HOME/") ? declaredRoot : declaredRoot.split("/").slice(0, 3).join("/") + "/",
        )
        .filter((zone) => zone !== "/"),
    ),
  ];
  return { skillNames, roots, zones };
}

function mention_files_of(files, manifest) {
  const out = new Set();
  for (const cell of manifest_rows(manifest, "cells")) {
    for (const source of cell.sources || []) {
      for (const path of files.keys()) {
        if (path.startsWith(source)) out.add(path);
      }
    }
  }
  return new Set([...out].sort());
}

export function index(walk, read, project_root) {
  const prefix = String(project_root).replace(/\/+$/, "") + "/";
  const [paths, dirs] = walk;
  const [files, manifest] = read;
  const path_set = new Set(paths);
  for (const dir of dirs) path_set.add(dir);
  const anchors = new Map();
  for (const [path, text] of files) anchors.set(path, anchors_of_text(text));
  const { seeded: seeded_set, setup_roots } = setup_from_dirs(dirs);
  const placements = placements_of_manifest(manifest, prefix);
  return {
    readers: readers_of_placements(placements, prefix),
    manifest,
    project_root: prefix,
    files,
    path_set,
    anchors,
    dirs,
    seeded: seeded_set,
    setup_roots,
    placements,
    has_corpus: seeded_set.size > 0,
    mention_sets: mention_sets_of(files, manifest),
    mention_files: mention_files_of(files, manifest),
  };
}

export function has_path(ix, path) {
  return ix.path_set.has(path.replace(/\/+$/, ""));
}

export function anchors_of_text(text) {
  const out = [];
  for (const { line } of document(text).lines) {
    if (!/^#+[ \t]/.test(line)) continue;
    out.push(anchor_of(line.replace(/^#+[ \t]*/, "").replace(/[ \t]*#*$/, "")));
  }
  return out;
}

const memo = new Map();

export function repo_index(root) {
  const key = String(root);
  if (!memo.has(key)) {
    const w = walk(key);
    memo.set(key, index(w, read(key, w), key));
  }
  return memo.get(key);
}
