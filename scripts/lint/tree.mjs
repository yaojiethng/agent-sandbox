
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { MANIFEST_REL, load_manifest_text } from "../../src/build/container-interface.mjs";

export const IGNORE = new Set([".git", "node_modules", ".scratchpad", ".pi"]);

export function walk(dir) {
  const root = resolve(dir);
  const paths = [];
  const dirs = [];
  const visit = (dir) => {
    let entries = [];
    try {
      entries = readdirSync(resolve(root, dir), { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (IGNORE.has(entry.name)) continue;
      const at = dir === "" ? entry.name : dir + "/" + entry.name;
      if (entry.isDirectory()) {
        dirs.push(at);
        visit(at);
      } else paths.push(at);
    }
  };
  visit("");
  paths.sort();
  dirs.sort();
  return [paths, dirs];
}

function read_text(path) {
  let text = null;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return null;
  }
  return text;
}

export function read(root, walk) {
  const [paths] = walk;
  const files = new Map();
  for (const path of paths) {
    if (!path.endsWith(".md")) continue;
    const text = read_text(resolve(root, path));
    if (text !== null) files.set(path, text);
  }
  const manifest_text = read_text(resolve(root, MANIFEST_REL));
  return [files, manifest_text === null ? undefined : load_manifest_text(manifest_text)];
}
