
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export const IGNORE = new Set([".git", "node_modules", ".scratchpad", ".pi"]);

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

export function dirs_from_paths(paths) {
  const dirs = new Set();
  for (const path of paths) {
    const parts = path.split("/");
    for (let i = 1; i < parts.length; i += 1) dirs.add(parts.slice(0, i).join("/"));
  }
  return [...dirs].sort();
}

export function tree_of(entries) {
  const paths = Object.keys(entries).sort();
  return {
    paths,
    dirs: dirs_from_paths(paths),
    read(path) {
      return Object.prototype.hasOwnProperty.call(entries, path) ? entries[path] : null;
    },
  };
}
