import { load_manifest_text } from "../../src/build/container-interface.mjs";
import { index, seeded_conventions_index } from "./resolution.mjs";
import { MANIFEST_PATH, snapshot } from "./snapshot.mjs";
import { tree } from "./tree.mjs";
import { resolve } from "node:path";

const memo = new Map();
const repoRoot = resolve(new URL("../..", import.meta.url).pathname);

export function repo_index(root) {
  const key = String(root);
  if (!memo.has(key)) {
    const snap = snapshot(tree(key));
    let seeded;
    if (snap.manifest === undefined) {
      const repo = snapshot(tree(repoRoot));
      snap.manifest = repo.manifest;
      const repoSeeded = seeded_conventions_index(index(repo, repoRoot));
      if (repoSeeded !== null) seeded = repoSeeded;
    }
    memo.set(key, index(snap, key, seeded));
  }
  return memo.get(key);
}

export function reset_repo_index(root) {
  if (root === undefined) memo.clear();
  else memo.delete(String(root));
}
