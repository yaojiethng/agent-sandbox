import { index } from "./resolution.mjs";
import { snapshot } from "./snapshot.mjs";
import { tree } from "./tree.mjs";

const memo = new Map();

export function repo_index(root) {
  const key = String(root);
  if (!memo.has(key)) memo.set(key, index(snapshot(tree(key)), key));
  return memo.get(key);
}
