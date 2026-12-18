
import { execFileSync } from "node:child_process";
import { IGNORE, dirs_from_paths } from "./tree.mjs";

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

export function changes(root, base, head = "") {
  const args = ["diff", "--name-status", "--no-renames", base];
  if (head) args.push(head);
  const out = [];
  for (const line of git(root, args).split("\n")) {
    if (line.trim() === "") continue;
    const [code, ...rest] = line.split("\t");
    const path = rest.join("\t");
    if (!path) continue;
    const status = code.startsWith("A") ? "added" : code.startsWith("D") ? "deleted" : "modified";
    out.push({ path, status });
  }
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

export function tree_at(root, rev) {
  const paths = git(root, ["ls-tree", "-r", "--name-only", rev])
    .split("\n")
    .filter((line) => line.trim() !== "")
    .filter((path) => !path.split("/").some((part) => IGNORE.has(part)))
    .sort();
  const set = new Set(paths);
  return {
    paths,
    dirs: dirs_from_paths(paths),
    read(path) {
      if (!set.has(path)) return null;
      return git(root, ["show", `${rev}:${path}`]);
    },
  };
}
