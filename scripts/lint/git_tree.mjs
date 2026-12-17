// scripts/lint/git_tree.mjs
// The git edge: a Tree at a base commit, and the change set between a base and
// the working tree.
//
// Git lives here and nowhere below. Both functions return the same values the
// filesystem edge returns (`tree.mjs`): a Tree is `{ paths, read(path) }`, and a
// change is `{ path, status }` with status `added`, `modified` or `deleted`. A
// caller that builds its own Tree and change list needs no git at all.

import { execFileSync } from "node:child_process";
import { IGNORE } from "./tree.mjs";

function git(root, args) {
  try {
    return execFileSync("git", ["-C", root, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch {
    return "";
  }
}

// changes(root, base, head = "HEAD") -- the change set from base to head (the
// working tree by default), as [{ path, status }]. A rename is reported as a
// deletion plus an addition, so the closure sees both endpoints.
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

// tree_at(root, rev) -- the Tree at a commit, for the A side of a change.
export function tree_at(root, rev) {
  const paths = git(root, ["ls-tree", "-r", "--name-only", rev])
    .split("\n")
    .filter((line) => line.trim() !== "")
    .filter((path) => !path.split("/").some((part) => IGNORE.has(part)))
    .sort();
  return {
    paths,
    read(path) {
      const out = git(root, ["show", `${rev}:${path}`]);
      return out === "" ? null : out;
    },
  };
}
