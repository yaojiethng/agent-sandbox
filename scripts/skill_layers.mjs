#!/usr/bin/env node
// scripts/skill_layers.mjs
//
// The skill layers and the primitives every reader of them shares.
//
// `LAYERS` is the one declaration of which directory is a layer, in what
// precedence. A layer's image path is not restated
// here: `layerRoots` reads it from the container manifest's image and provision
// rows, which own every destination, so a moved destination moves the graph with
// it; a shipped layer no row reaches is reported rather than skipped.
//
// The primitives are the ones four callers used to carry a copy of each: pi's
// no-recurse discovery rule, the Markdown link grammar, the containment test,
// which layer owns a path, the file walk, and the resolution of pi's own package
// entry.
//
// Usage:
//   node scripts/skill_layers.mjs [--list] [--root DIR]
//
// --list prints one row per layer as NAME<TAB>SOURCE<TAB>IMAGE_PATH, so a shell
// test builds its fixture from the table instead of restating the paths.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { LAYERS, layerRoots } from "../src/build/container-interface.mjs";

export { LAYERS, layerRoots };

export const IGNORE = new Set([".git", "node_modules", ".scratchpad"]);

const PACKAGE = join("@earendil-works", "pi-coding-agent");
const ENTRY = join("dist", "index.js");
const LINK = /\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

export function inside(path, root) {
  const rel = relative(resolve(root), resolve(path));
  return rel === "" || (rel !== ".." && !rel.startsWith(`..${sep}`) && !rel.startsWith(sep));
}

// layerOf -- the layer whose source directory holds a path, or null.
export function layerOf(path, root) {
  for (const layer of LAYERS) {
    if (inside(path, resolve(root, layer.source))) return layer;
  }
  return null;
}

export function isDirectory(path) {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

function entriesOf(dir) {
  try {
    return readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

// discoverSkillDirs -- pi's no-recurse rule: a directory holding SKILL.md is a
// skill root, and discovery stops there.
export function discoverSkillDirs(dir, out = []) {
  if (!isDirectory(dir)) return out;
  const entries = entriesOf(dir);
  if (entries.some((entry) => entry.isFile() && entry.name === "SKILL.md")) {
    out.push(dir);
    return out;
  }
  for (const entry of entries) {
    if (entry.isDirectory() && !IGNORE.has(entry.name)) discoverSkillDirs(join(dir, entry.name), out);
  }
  return out;
}

export function walkFiles(dir, out = []) {
  if (!isDirectory(dir)) return out;
  for (const entry of entriesOf(dir)) {
    if (IGNORE.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(path, out);
    else if (entry.isFile()) out.push(path);
  }
  return out;
}

export function markdownFiles(dir, out = []) {
  for (const path of walkFiles(dir)) {
    if (path.endsWith(".md")) out.push(path);
  }
  return out;
}

// markdownLinks -- every relative-target link in a Markdown file, with the line
// it is written on. Fenced blocks and inline code spans are masked rather than
// deleted, so a match index still maps to the line of the original text.
export function markdownLinks(file) {
  const text = readFileSync(file, "utf8")
    .replace(/```[\s\S]*?```/g, mask)
    .replace(/~~~[\s\S]*?~~~/g, mask)
    .replace(/`[^`]*`/g, mask);
  const links = [];
  for (const match of text.matchAll(LINK)) {
    const raw = match[1];
    links.push({
      target: raw.split("#")[0],
      raw,
      line: text.slice(0, match.index).split("\n").length,
    });
  }
  return links;
}

function mask(match) {
  return match.replace(/[^\n]/g, " ");
}

// piModuleEntry -- the file path of pi's package entry, from `pi` on PATH and
// then from PI_PACKAGE_DIR. `pi` on PATH is a symlink into the package, so the
// walk starts at the real file or it never reaches the node_modules holding it.
export function piModuleEntry() {
  let bin = "";
  try {
    bin = execFileSync("sh", ["-c", "command -v pi"], { encoding: "utf8" }).trim();
  } catch {
    bin = "";
  }
  if (bin) {
    let dir = dirname(realpathSync(bin));
    for (let hop = 0; hop < 8; hop++) {
      const module = join(dir, "node_modules", PACKAGE, ENTRY);
      if (existsSync(module)) return module;
      dir = dirname(dir);
    }
  }
  if (process.env.PI_PACKAGE_DIR) {
    const module = join(process.env.PI_PACKAGE_DIR, ENTRY);
    if (existsSync(module)) return module;
  }
  throw new Error("pi's package could not be resolved; set PI_PACKAGE_DIR");
}


function main(args) {
  let root = process.cwd();
  let list = false;
  for (let index = 0; index < args.length; index++) {
    if (args[index] === "--list") list = true;
    else if (args[index] === "--root") root = resolve(args[++index] || "");
    else {
      console.error(`skill layers: unknown argument '${args[index]}'`);
      return 2;
    }
  }
  if (list) {
    const { image } = layerRoots(root);
    for (const layer of LAYERS) {
      console.log(`${layer.name}\t${layer.source}\t${image.get(layer.name)?.path || ""}`);
    }
    return 0;
  }
  console.log("usage: node scripts/skill_layers.mjs [--list] [--root DIR]");
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)));
}
