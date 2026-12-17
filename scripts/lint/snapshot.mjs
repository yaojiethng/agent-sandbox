// scripts/lint/snapshot.mjs
// A snapshot is the loaded state of one Tree: the files it holds, read once.
//
// This is the only module that reads a Tree. Everything downstream is a pure
// function over the snapshot value it returns. There is no cache: a run loads
// the snapshot it needs and drops it.
//
// `files` holds only the Markdown files, read as text; `paths` holds every path
// the Tree carries, so a checker that needs a file's existence still sees it.

import { load_manifest_text } from "../../src/build/container-interface.mjs";

export const MANIFEST_PATH = "src/build/container-interface.json";

// snapshot(tree) -- read one Tree into a snapshot.
export function snapshot(tree) {
  const files = new Map();
  for (const path of tree.paths) {
    if (!path.endsWith(".md")) continue;
    const text = tree.read(path);
    if (text !== null) files.set(path, text);
  }
  const manifest_text = tree.read(MANIFEST_PATH);
  return {
    paths: tree.paths,
    dirs: tree.dirs || [],
    files,
    manifest: manifest_text === null ? undefined : load_manifest_text(manifest_text),
  };
}
