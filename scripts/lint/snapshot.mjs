
import { load_manifest_text } from "../../src/build/container-interface.mjs";

export const MANIFEST_PATH = "src/build/container-interface.json";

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
