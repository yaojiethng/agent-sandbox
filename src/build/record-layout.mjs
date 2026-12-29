import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const LAYOUT_REL = "src/build/record-layout.json";
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export function load_layout(root = REPO_ROOT) {
  return JSON.parse(readFileSync(join(root, LAYOUT_REL), "utf8"));
}

export function record_trees(layout) {
  return Array.isArray(layout.recordTrees) ? layout.recordTrees : [];
}

export function record_archives(layout) {
  const out = [];
  for (const kind of Object.values(layout.kinds || {})) {
    if (kind.archive) out.push(kind.archive.endsWith("/") ? kind.archive : `${kind.archive}/`);
  }
  return out;
}

function frontmatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  return match ? match[1] : "";
}

function is_active_record(text) {
  return /^status:\s*Active\s*$/m.test(frontmatter(text));
}

export function record_exempt(scope, file, text) {
  if ((scope.recordArchives ?? []).some((tree) => file.startsWith(tree))) return true;
  if (!(scope.recordTrees ?? []).some((tree) => file.startsWith(tree))) return false;
  return !is_active_record(text);
}

export function record_scope(layout) {
  return { recordTrees: record_trees(layout), recordArchives: record_archives(layout) };
}
