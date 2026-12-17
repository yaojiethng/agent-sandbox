
import { parse_links } from "./resolution.mjs";

const MENTION_PATH = /`([^`\n]+)`/g;

export function referenced_paths(text) {
  const out = new Set();
  for (const link of parse_links(text)) {
    if (link.path) out.add(link.path.replace(/^\.\//, ""));
  }
  for (const match of text.matchAll(MENTION_PATH)) {
    const token = match[1].trim().split(/\s+/)[0];
    if (token.includes("/") && !token.startsWith("/") && !token.startsWith("$")) out.add(token.replace(/^\.\//, ""));
  }
  return out;
}

export function change_closure(before, after, changes) {
  const changed = new Set(changes.map((change) => change.path));
  const closure = new Set(changed);
  for (const [path, text] of before.files) {
    if (changed.has(path)) continue;
    for (const ref of referenced_paths(text)) {
      if (changed.has(ref) || changed.has(String(ref).split("#")[0])) {
        closure.add(path);
        break;
      }
    }
  }
  for (const change of changes) {
    if (change.status !== "deleted") closure.add(change.path);
  }
  return closure;
}

export function reach_closure(before, after, changes) {
  const closure = change_closure(before, after, changes);
  const present = new Set(after.paths);
  return [...closure].filter((path) => present.has(path)).sort();
}
