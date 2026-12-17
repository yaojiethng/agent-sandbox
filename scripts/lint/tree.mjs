// scripts/lint/tree.mjs
// The filesystem edge: a Tree is the one value every core function reads.
//
// A Tree is `{ paths, read(path) }` over a repository root: a sorted list of the
// paths the gate can see, and a reader for one path's text. The working tree is
// built from the filesystem here; the git edge (`git_tree.mjs`) builds the same
// value from a base commit. Nothing below the edges knows which one it has.
//
// The path walk skips the folders no reader holds: the vcs store, installed
// packages and the session scratch.

import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export const IGNORE = new Set([".git", "node_modules", ".scratchpad", ".pi"]);

// tree(dir) -- the Tree for a filesystem root.
export function tree(dir) {
  const root = resolve(dir);
  const paths = [];
  const dirs = [];
  const walk = (dir) => {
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
        walk(at);
      } else paths.push(at);
    }
  };
  walk("");
  paths.sort();
  dirs.sort();
  return {
    paths,
    dirs,
    read(path) {
      try {
        return readFileSync(resolve(root, path), "utf8");
      } catch {
        return null;
      }
    },
  };
}

// tree_of(entries) -- a Tree over a literal map { path: text }. A test builds one
// without touching the filesystem, and the core cannot tell the difference.
export function tree_of(entries) {
  const paths = Object.keys(entries).sort();
  const dirs = new Set();
  for (const path of paths) {
    const parts = path.split("/");
    for (let i = 1; i < parts.length; i += 1) dirs.add(parts.slice(0, i).join("/"));
  }
  return {
    paths,
    dirs: [...dirs].sort(),
    read(path) {
      return Object.prototype.hasOwnProperty.call(entries, path) ? entries[path] : null;
    },
  };
}
