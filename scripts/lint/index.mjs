// scripts/lint/index.mjs
// The edge that builds an index for a run root, memoised per root for one process.
//
// `index(snapshot, root)` in `resolution.mjs` is pure: it reads a snapshot and a
// root and returns the index the rules read. A per-file caller — the markdownlint
// adapter, which is handed one file at a time — cannot build that index per
// call, and cannot reuse a global: two roots in one process would collide. So
// this edge holds the opinionated invocation, memoisd by resolved root, and the
// core stays pure.
//
// The file's paths come from the run root the caller is in; the manifest its
// contexts come from is the run root's own when it declares one, and the
// repository's otherwise. A fixture root with no manifest therefore resolves
// against the repository's declaration, which is what the rule's shipped-file
// cases state.
//
// Nothing below this file caches. `reset_repo_index` drops the memo so a test
// that rewrites a fixture root starts from a fresh index.

import { load_manifest_text } from "../../src/build/container-interface.mjs";
import { index, seeded_conventions_index } from "./resolution.mjs";
import { MANIFEST_PATH, snapshot } from "./snapshot.mjs";
import { tree } from "./tree.mjs";
import { resolve } from "node:path";

const memo = new Map();
const repoRoot = resolve(new URL("../..", import.meta.url).pathname);

// repo_index ROOT — the index for a run root, built once per process and keyed
// by the resolved root path.
export function repo_index(root) {
  const key = String(root);
  if (!memo.has(key)) {
    const snap = snapshot(tree(key));
    if (snap.manifest === undefined) {
      const repo = snapshot(tree(repoRoot));
      snap.manifest = repo.manifest;
      const seeded = seeded_conventions_index(index(repo, repoRoot));
      if (seeded !== null) snap.seeded = seeded;
    }
    memo.set(key, index(snap, key));
  }
  return memo.get(key);
}

// reset_repo_index ROOT — drop the memo for a root, or for every root when
// called with none. A test that rewrites a fixture root calls this first.
export function reset_repo_index(root) {
  if (root === undefined) memo.clear();
  else memo.delete(String(root));
}
