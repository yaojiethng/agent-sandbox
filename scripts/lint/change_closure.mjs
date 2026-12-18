import { posix } from "node:path";

import { parse_links } from "./resolution.mjs";

const MENTION_PATH = /`([^`\n]+)`/g;

function normalize_ref(raw, base) {
  const path = raw.split("#")[0];
  const joined = base === undefined ? path : posix.join(base, path);
  return posix.normalize(joined).replace(/^\.\//, "");
}

export function referenced_paths(file, text) {
  const out = new Set();
  const add_relative = (raw) => out.add(normalize_ref(raw, posix.dirname(file)));
  const add_repo_path = (raw) => out.add(normalize_ref(raw));
  for (const link of parse_links(text)) {
    if (link.path) add_relative(link.path);
  }
  for (const match of text.matchAll(MENTION_PATH)) {
    const token = match[1].trim().split(/\s+/)[0];
    if (!token.includes("/") || token.startsWith("/") || token.startsWith("$")) continue;
    if (token.startsWith("./") || token.startsWith("../")) add_relative(token);
    else add_repo_path(token);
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
