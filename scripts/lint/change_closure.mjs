// scripts/lint/change_closure.mjs
// The closure by link over a change set: which files a change can have moved.
//
// A link that resolved before a change still resolves if neither its from-file
// nor its target was touched. So a change can only introduce a violation in the
// changed paths themselves, or in a file that points at a changed path in the
// state before the change. `change_closure` returns exactly that set, and
// `reach_closure` the paths in it that the reach check evaluates.
//
// Everything here is pure over two snapshots and a change list: no filesystem,
// no git. The shell loads the snapshots; the edge modules build them.

import { parse_links } from "./resolution.mjs";

const MENTION_PATH = /`([^`\n]+)`/g;

// referenced_paths(text) -- every path one file's text names, by relative link or
// by a backticked path mention. The link half is the resolution rule's own
// parser; the mention half is a backticked token that looks like a path.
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

// change_closure(before, after, changes) -- the changed paths plus every path in
// `before` whose text references one of them. `before` and `after` are snapshots.
// A rename is a deletion plus an addition, and both endpoints are in `changes`.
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

// reach_closure(before, after, changes) -- the closure the reach check evaluates:
// the changed paths a state still holds, plus the files that point at a changed
// path. A deleted path is dropped from the evaluation set, but stays in the
// closure so its referrers are checked.
export function reach_closure(before, after, changes) {
  const closure = change_closure(before, after, changes);
  const present = new Set(after.paths);
  return [...closure].filter((path) => present.has(path)).sort();
}
