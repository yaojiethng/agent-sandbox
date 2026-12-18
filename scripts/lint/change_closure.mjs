import { posix } from "node:path";

import { normalize_ref, path_token, references_of } from "./references.mjs";

export function referenced_paths(file, text) {
  const out = new Set();
  const refs = references_of(text);
  for (const link of refs.links) {
    if (link.path) out.add(normalize_ref(link.path, posix.dirname(file)));
  }
  for (const { text: raw } of refs.tokens) {
    const token = path_token(raw);
    if (!token.includes("/") || token.startsWith("/") || token.startsWith("$")) continue;
    if (token.startsWith("./") || token.startsWith("../")) out.add(normalize_ref(token, posix.dirname(file)));
    else out.add(normalize_ref(token));
  }
  return out;
}

export function change_closure(before, changes) {
  const [files] = before;
  const changed = new Set(changes.map((change) => change.path));
  const closure = new Set(changed);
  for (const [path, text] of files) {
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
  const [paths] = after;
  const present = new Set(paths);
  return [...closure].filter((path) => present.has(path)).sort();
}
