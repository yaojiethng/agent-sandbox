import { execFileSync } from "node:child_process";

import { MANIFEST_REL, load_manifest_text } from "../../src/build/container-interface.mjs";
import { IGNORE } from "./tree.mjs";

function git(root, args) {
  try {
    return execFileSync("git", ["-C", root, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch (error) {
    const detail = (error.stderr || error.message || "").toString().trim();
    throw new Error("git_tree: git " + args.join(" ") + " failed: " + detail);
  }
}

export function changes(root, base) {
  const args = ["diff", "--name-status", "--no-renames", base];
  const out = [];
  for (const line of git(root, args).split("\n")) {
    if (line.trim() === "") continue;
    const [code, ...rest] = line.split("\t");
    const path = rest.join("\t");
    if (!path) continue;
    const status = code.startsWith("A") ? "added" : code.startsWith("D") ? "deleted" : "modified";
    out.push({ path, status });
  }
  const seen = new Set(out.map((change) => change.path));
  for (const path of git(root, ["ls-files", "--others", "--exclude-standard"]).split("\n")) {
    if (path.trim() === "") continue;
    if (IGNORE.has(path.split("/")[0])) continue;
    if (seen.has(path)) continue;
    out.push({ path, status: "added" });
  }
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

function read_blobs(root, rev, paths) {
  const input = paths.map((path) => rev + ":" + path).join("\n") + "\n";
  const output = execFileSync("git", ["-C", root, "cat-file", "--batch"], {
    input,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024,
  });
  const blobs = new Map();
  let at = 0;
  for (const path of paths) {
    const header = output.indexOf("\n", at);
    if (header < 0) break;
    const [, kind, size] = output.slice(at, header).split(" ");
    at = header + 1;
    if (kind === "missing") continue;
    const end = at + Number(size);
    blobs.set(path, output.slice(at, end));
    at = end + 1;
  }
  return blobs;
}

export function walk_at(root, rev) {
  const paths = git(root, ["ls-tree", "-r", "--name-only", rev])
    .split("\n")
    .filter((line) => line.trim() !== "")
    .filter((path) => !path.split("/").some((part) => IGNORE.has(part)))
    .sort();
  const dirs = [...new Set(paths.flatMap((path) => {
    const parts = path.split("/").slice(0, -1);
    return parts.map((_, index) => parts.slice(0, index + 1).join("/"));
  }))].sort();
  return [paths, dirs];
}

export function read_at(root, rev, walk) {
  const [paths] = walk;
  const read_paths = paths.filter((path) => path.endsWith(".md") || path === MANIFEST_REL);
  const blobs = read_blobs(root, rev, read_paths);
  const files = new Map();
  for (const path of paths) {
    if (path.endsWith(".md") && blobs.has(path)) files.set(path, blobs.get(path));
  }
  const manifest_text = blobs.has(MANIFEST_REL) ? blobs.get(MANIFEST_REL) : null;
  return [files, manifest_text === null ? undefined : load_manifest_text(manifest_text)];
}
