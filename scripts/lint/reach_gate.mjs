// scripts/lint/reach_gate.mjs
// The reference gate. A file is read in a set of contexts, and a reference must
// resolve in every one of them. A context is a placement whose source holds the
// file: an image destination, a provisioned home, a cell's runtime path, or the
// working tree. The contexts come from `placements()` in
// `src/build/container-interface.mjs`, so a new delivery mechanism is a manifest
// row and no edit here.
//
// The quantifier is the whole rule. "Some context reaches it" passes a pointer
// whose reader cannot open it, which is the defect this gate replaces.
//
// A finding names the file, the line, the target as authored, a kind, and every
// context that failed:
//
//   outside-context-root  the target is not under the root the reader holds
//   missing-target        the target maps back to no file in the tree
//   missing-fragment      the target file carries no such heading
//   no-context            no placement holds the file, and no working tree was
//                         declared, so the gate cannot say who reads it
//   unseeded-convention   a shipped file names a convention the seeded corpus
//                         does not hold
//
// The rule reads a file's text, so the Markdown gate's adapter and the command
// line run one implementation.

import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { context_of, placements } from "../../src/build/container-interface.mjs";

const EXTERNAL = /^(https?:|mailto:|tel:|data:)/;
const CONVENTION = /\.agents\/skills\/([a-z0-9][a-z0-9-]*)\/SKILL\.md/g;

// anchor_of HEADING -- the fragment a link uses to reach a heading.
function anchor_of(heading) {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9 _-]/g, "")
    .replace(/ /g, "-");
}

// anchors_of FILE -- every fragment the file's headings yield. An unreadable
// file yields nothing, which makes every link into it a finding rather than a
// silent pass.
function anchors_of(file) {
  let text = "";
  try {
    text = readFileSync(file, "utf8");
  } catch {
    return [];
  }
  const out = [];
  for (const line of text.split("\n")) {
    if (!/^#+[ \t]/.test(line)) continue;
    out.push(anchor_of(line.replace(/^#+[ \t]*/, "").replace(/[ \t]*#*$/, "")));
  }
  return out;
}

// parse_links TEXT -- the inline links a reader can follow, as
// { line, target, path, fragment }. A fenced block is source text rather than a
// pointer, and an external target leaves the tree, so neither is a link.
export function parse_links(text) {
  const out = [];
  let inFence = false;
  text.split("\n").forEach((line, index) => {
    if (/^[ \t]*(```|~~~)/.test(line)) {
      inFence = !inFence;
      return;
    }
    if (inFence) return;
    for (const match of line.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = match[1].replace(/^</, "").replace(/>$/, "");
      if (EXTERNAL.test(target)) continue;
      const hashAt = target.indexOf("#");
      out.push({
        line: index + 1,
        target,
        path: hashAt === -1 ? target : target.slice(0, hashAt),
        fragment: hashAt === -1 ? "" : target.slice(hashAt + 1),
      });
    }
  });
  return out;
}

// resolve_in CONTEXT PATH -- the repository file a runtime target maps back to,
// or a reason it does not map. A context carries every root its session holds,
// so a prompt may reach a sibling root of the same image; the map back to a
// repository source is the root's own, so no second table exists.
function resolve_in(context, path) {
  const target = path.startsWith("/") ? path : resolve(dirname(context.file), path);
  const held = context.roots.filter((row) => target.startsWith(row.root));
  if (held.length === 0) {
    return {
      kind: "outside-context-root",
      why: target + " is outside every root the " + context.id + " reader holds",
    };
  }
  for (const row of held) {
    const repo = row.source + target.slice(row.root.length);
    if (existsSync(repo)) return { kind: "", repo };
  }
  return { kind: "missing-target", why: target + " maps to no file in the tree" };
}

// check_file ROOT FILE TEXT -- every finding in one file. An empty context set
// is one finding for the file rather than a pass, because a file nobody can say
// who reads is the condition this gate exists to make visible.
export function check_file(root, file, text) {
  const contexts = context_of(root, file);
  const findings = [];
  if (contexts.length === 0) {
    return [{ file, line: 0, target: "", kind: "no-context", detail: file + ": no context holds this file" }];
  }
  for (const link of parse_links(text)) {
    if (link.path === "") {
      if (link.fragment !== "" && !anchors_of(file).includes(link.fragment)) {
        findings.push(finding(file, link, "missing-fragment", contexts, []));
      }
      continue;
    }
    const failed = [];
    for (const context of contexts) {
      const resolved = resolve_in(context, link.path);
      if (resolved.kind !== "") {
        failed.push(resolved);
        continue;
      }
      if (link.fragment !== "" && !anchors_of(resolved.repo).includes(link.fragment)) {
        failed.push({ kind: "missing-fragment", why: resolved.repo + " carries no heading for #" + link.fragment });
      }
    }
    if (failed.length > 0) findings.push(finding(file, link, failed[0].kind, contexts, failed));
  }
  return findings;
}

function finding(file, link, kind, contexts, failed) {
  const detail =
    file +
    ":" +
    link.line +
    ": " +
    kind +
    ": " +
    link.target +
    " in " +
    failed.length +
    " of " +
    contexts.length +
    " context(s)" +
    (failed.length > 0 ? " -- " + failed[0].why : "");
  return { file, line: link.line, target: link.target, kind, failed, detail };
}

// unseeded_conventions FILE CONTEXTS TEXT -- a shipped file may name a
// project convention-skill only where `initialize` seeds it, because the
// seeding is what delivers it. The corpus is read by the caller's gate and
// passed here, so this module holds no second copy of the list.
export function unseeded_conventions(file, contexts, text, seeded = new Set()) {
  if (contexts.length === 0) return [];
  const shipped = contexts.some((context) => context.via !== "worktree");
  if (!shipped) return [];
  const out = [];
  for (const link of text.split("\n").entries()) {
    for (const match of link[1].matchAll(CONVENTION)) {
      if (!seeded.has(match[1])) {
        out.push({
          file,
          line: link[0] + 1,
          target: match[0],
          kind: "unseeded-convention",
          failed: [],
          detail:
            file +
            ":" +
            (link[0] + 1) +
            ": shipped document names a convention the seeded corpus lacks: " +
            match[0],
        });
      }
    }
  }
  return out;
}

// check_root ROOT FILES -- every finding over a corpus, in path order.
export function check_root(root, files) {
  const out = [];
  for (const file of [...files].sort()) {
    let text = "";
    try {
      text = readFileSync(resolve(root, file), "utf8");
    } catch {
      continue;
    }
    out.push(...check_file(root, file, text));
  }
  return out;
}

// placements_of ROOT -- the placements the gate reads, for the report and for a
// caller that prints the surface.
export function placements_of(root) {
  return placements(root);
}
