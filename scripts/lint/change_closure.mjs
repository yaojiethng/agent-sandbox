import { posix } from "node:path";

import { parse_links } from "./resolution.mjs";

const MENTION_PATH = /`([^`\n]+)`/g;

export function referenced_paths(file, text) {
  const out = new Set();
  const add = (raw, relative) => {
    const path = raw.split("#")[0];
    const resolved = relative ? posix.join(posix.dirname(file), path) : path;
    out.add(posix.normalize(resolved).replace(/^\.\//, ""));
  };
  for (const link of parse_links(text)) {
    if (link.path) add(link.path, true);
  }
  for (const match of text.matchAll(MENTION_PATH)) {
    const token = match[1].trim().split(/\s+/)[0];
    if (!token.includes("/") || token.startsWith("/") || token.startsWith("$")) continue;
    add(token, token.startsWith("./") || token.startsWith("../"));
  }
  return out;
}

export function change_closure(before, changes) {
  const changed = new Set(changes.map((change) => change.path));
  const closure = new Set(changed);
  for (const [path, text] of before.files) {
    if (changed.has(path)) continue;
    for (const ref of referenced_paths(path, text)) {
      if (changed.has(ref)) {
        closure.add(path);
        break;
      }
    }
  }
  return closure;
}

export function reach_closure(before, after, changes) {
  const closure = change_closure(before, changes);
  const present = new Set(after.paths);
  return [...closure].filter((path) => present.has(path)).sort();
}
