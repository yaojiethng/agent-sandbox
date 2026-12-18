import { posix } from "node:path";

import { code_spans, lines_outside_fences } from "./markdown.mjs";
import { parse_links } from "./resolution.mjs";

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
  for (const { line } of lines_outside_fences(text)) {
    for (const span of code_spans(line)) {
      const token = span.trim().split(/\s+/)[0];
      if (!token.includes("/") || token.startsWith("/") || token.startsWith("$")) continue;
      if (token.startsWith("./") || token.startsWith("../")) add_relative(token);
      else add_repo_path(token);
    }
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
