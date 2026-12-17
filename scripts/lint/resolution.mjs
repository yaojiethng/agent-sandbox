// scripts/lint/resolution.mjs
// The resolution checker: every reference resolves in every context its file is
// read in, every declared source exists, every root resolves.
//
// It is one of the four checkers over the container interface: resolution,
// agreement, partition and closure. All four import their projection from
// `src/build/container-interface.mjs` rather than re-reading the manifest, so
// there is one derivation of what ships where.
//
// The rules here are the reach model's: `tests/model/reach/` states the
// records, the resolution and the laws, and `kinds.md` the closed finding set.
// A finding kind named here is a kind the model declares.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { context_of, context_of_file, load_manifest, manifest_rows, placements } from "../../src/build/container-interface.mjs";

const EXTERNAL = /^(https?:|mailto:|tel:|data:)/;
const CONVENTION = /\.agents\/skills\/([a-z0-9][a-z0-9-]*)\//g;
const MENTION_INVOCATION = /`([a-z0-9][a-z0-9-]{2,})`\s+skill\b|skill\s+`([a-z0-9][a-z0-9-]{2,})`/g;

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
// or a reason it does not map.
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

// check_file ROOT FILE TEXT -- every finding in one file. An empty context set
// is one finding for the file rather than a pass, because a file nobody can say
// who reads is the condition this checker exists to make visible.
export function check_file(root, file, text) {
  const contexts = context_of(root, file);
  const findings = [];
  if (contexts.length === 0) {
    throw new Error(
      "resolution: `context_of` returned no context for " + file + "; L1 of the model states the derivation is total",
    );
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

// project_setup_roots ROOT -- the convention corpus each module's `initialize`
// ships, derived from the tree so a second module joins the check with no edit.
export function project_setup_roots(root) {
  const workflow = resolve(root, "workflow");
  let modules = [];
  try {
    modules = readdirSync(workflow, { withFileTypes: true }).filter((entry) => entry.isDirectory());
  } catch {
    return [];
  }
  return modules
    .map((entry) => `workflow/${entry.name}/skills/initialize/assets/conventions/`)
    .filter((folder) => existsSync(resolve(root, folder)) && existsSync(resolve(root, folder)));
}

// seeded_conventions ROOT -- the convention-skill corpus each module's
// `initialize` ships. A root that declares no corpus yields null and exempts the
// convention rule: the seeding is what delivers a name.
export function seeded_conventions(root) {
  const folders = project_setup_roots(root);
  const names = folders.flatMap((folder) =>
    readdirSync(resolve(root, folder), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name),
  );
  return names.length === 0 ? null : new Set(names);
}

// unseeded_conventions FILE CONTEXTS TEXT SEEDED -- a shipped file may name a
// project convention-skill only where `initialize` seeds it.
export function unseeded_conventions(file, contexts, text, seeded = new Set()) {
  if (contexts.length === 0) return [];
  const shipped = contexts.some((context) => context.via !== "worktree");
  if (!shipped) return [];
  const out = [];
  for (const line of text.split("\n").entries()) {
    for (const match of line[1].matchAll(CONVENTION)) {
      if (!seeded.has(match[1])) {
        out.push({
          file,
          line: line[0] + 1,
          target: match[0],
          kind: "unseeded-convention",
          failed: [],
          detail:
            file +
            ":" +
            (line[0] + 1) +
            ": unseeded-convention: " +
            match[0] +
            " -- shipped document names a convention the seeded corpus lacks",
        });
      }
    }
  }
  return out;
}

// check_file_rules ROOT FILE TEXT SEEDED -- the whole rule set for one file, as
// the value both entry points run.
export function check_file_rules(root, file, text, seeded = seeded_conventions(root)) {
  const findings = check_file(root, file, text);
  if (seeded === null) return findings;
  return findings.concat(unseeded_conventions(file, context_of(root, file), text, seeded));
}

// check_root ROOT FILES -- every finding over a corpus, in path order.
export function check_root(root, files, skip = () => false) {
  const out = [];
  const seeded = seeded_conventions(root);
  for (const file of [...files].sort()) {
    if (skip(file)) continue;
    let text = "";
    try {
      text = readFileSync(resolve(root, file), "utf8");
    } catch {
      continue;
    }
    out.push(...check_file_rules(root, file, text, seeded));
  }
  return out;
}

// mention_sets ROOT -- the two derived corpora the mention rules read: the skill
// names the tree carries, and the roots the manifest declares with the zones
// they sit in.
export function mention_sets(root) {
  const manifest = load_manifest(root);
  const rows = (key) => (manifest && Array.isArray(manifest[key]) ? manifest[key] : []);
  const skillNames = new Set();
  const collect = (dir) => {
    let entries = [];
    try {
      entries = readdirSync(resolve(root, dir), { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name === ".git" || entry.name === "node_modules" || entry.name === ".scratchpad") continue;
      const child = dir === "" ? entry.name : dir + "/" + entry.name;
      if (existsSync(resolve(root, child, "SKILL.md"))) skillNames.add(entry.name);
      collect(child);
    }
  };
  collect("");
  const homes = rows("env")
    .filter((row) => row.name === "AGENT_HOME" && typeof row.value === "string")
    .map((row) => row.value);
  const roots = [
    ...rows("image").map((row) => row.destination),
    ...rows("provision").flatMap((row) => [row.template, row.home]),
    ...rows("mounts").map((row) => row.target),
    ...rows("env").map((row) => row.value),
    ...rows("session").map((row) => row.path),
  ]
    .filter((path) => typeof path === "string" && (path.startsWith("/") || path.startsWith("$AGENT_HOME/")))
    .flatMap((path) => [path, ...homes.map((home) => path.replace(/^\$AGENT_HOME/, home))]);
  const zones = [
    ...new Set(
      roots
        .map((declaredRoot) =>
          declaredRoot.startsWith("$AGENT_HOME/") ? declaredRoot : declaredRoot.split("/").slice(0, 3).join("/") + "/",
        )
        .filter((zone) => zone !== "/"),
    ),
  ];
  return { skillNames, roots, zones };
}

// check_mentions ROOT FILE TEXT SETS -- every mention finding in one file.
export function check_mentions(root, file, text, sets) {
  const findings = [];
  const add = (line, kind, detail) =>
    findings.push({ file, line, target: "", kind, failed: [], detail: file + ":" + line + ": " + kind + ": " + detail });
  const in_zone = (token) => sets.zones.some((zone) => token.startsWith(zone));
  const declared = (token) => sets.roots.some((root_) => token.startsWith(root_) || root_.startsWith(token));
  let in_fence = false;
  text.split("\n").forEach((line, index) => {
    if (/^[ \t]*(```|~~~)/.test(line)) {
      in_fence = !in_fence;
      return;
    }
    if (in_fence) return;
    for (const match of line.matchAll(MENTION_INVOCATION)) {
      const name = match[1] || match[2];
      if (!sets.skillNames.has(name)) {
        add(index + 1, "absent-skill", "names `" + name + "` as a skill, and no `*/SKILL.md` in the tree provides it");
      }
    }
    for (const match of line.matchAll(/`([^`\n]+)`/g)) {
      const token = match[1].trim().split(/\s+/)[0];
      if (token.length < 2 || !(token.startsWith("/") || token.startsWith("$AGENT_HOME/"))) continue;
      if (/^\/[a-z0-9][a-z0-9-]*$/.test(token)) continue;
      if (!in_zone(token)) continue;
      if (!declared(token)) {
        add(index + 1, "undeclared-root", "names '" + token + "', inside a zone the manifest declares and under no root it names");
      }
    }
  });
  return findings;
}

// placements_of ROOT -- the placements the gate reads, for the report and for a
// caller that prints the surface.
export function placements_of(root) {
  return placements(root);
}

// check_placement_sources ROOT -- every declared placement source exists in the
// tree, and every root resolves. A placement is a row the manifest declares, and
// a row whose source folder is gone, or whose root cannot be computed, is an
// error in the placement rather than in a reference.
export function check_placement_sources(root) {
  const findings = [];
  const add = (where, kind, detail) =>
    findings.push({ file: where, line: 0, target: where, kind, failed: [], detail: where + ": " + kind + ": " + detail });
  for (const placement of placements(root)) {
    if (placement.via === "worktree") continue;
    const where = "placement:" + placement.via + ":" + placement.source;
    if (!placement.source) {
      add(where, "missing-placement-source", "declares no source folder");
      continue;
    }
    const at = resolve(root, placement.source);
    if (!existsSync(at)) {
      add(where, "missing-placement-source", "declares source '" + placement.source + "', which the tree does not hold");
    }
    if (!placement.root) {
      add(where, "unresolvable-placement", "declares no root");
    }
  }
  for (const row of manifest_rows(load_manifest(root) || {}, "provision")) {
    const where = "provision:" + row.provider + ":" + row.source;
    if (!row.home || !resolve(row.home.startsWith("$") ? "." : row.home)) {
      add(where, "unresolvable-placement", "declares no home");
    }
  }
  return findings;
}

// markdown_files ROOT -- the corpus the reference walk reads.
export function markdown_files(root) {
  const out = [];
  const skip = new Set(["node_modules", ".git", ".scratchpad", ".pi"]);
  const walk = (dir) => {
    let entries = [];
    try {
      entries = readdirSync(resolve(root, dir), { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (skip.has(entry.name)) continue;
      const at = dir === "" ? entry.name : dir + "/" + entry.name;
      if (entry.isDirectory()) walk(at);
      else if (entry.name.endsWith(".md")) out.push(at);
    }
  };
  walk("");
  return out.sort();
}

// mention_files ROOT -- the Markdown files under a cell's declared sources.
export function mention_files(root) {
  const manifest = load_manifest(root);
  if (!manifest) return [];
  const out = new Set();
  for (const cell of manifest_rows(manifest, "cells")) {
    for (const source of cell.sources || []) {
      for (const file of markdown_files_under(root, source)) out.add(file);
    }
  }
  return [...out].sort();
}

function markdown_files_under(root, dir) {
  const out = [];
  let entries = [];
  try {
    entries = readdirSync(resolve(root, dir), { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const at = dir + entry.name;
    if (entry.isDirectory()) out.push(...markdown_files_under(root, at + "/"));
    else if (entry.name.endsWith(".md")) out.push(at);
  }
  return out;
}

// ---------------------------------------------------------------------------
// The snapshot path: the same rules, over a snapshot value rather than a root.
//
// `index(snapshot, root)` is the pure value the rules read: the manifest the
// snapshot loaded, the working-tree prefix, the file texts, and the set of
// paths the snapshot holds. A rule takes the index and a path; nothing below
// touches the filesystem.

// index SNAPSHOT ROOT -- the values the snapshot rules read. `present` is the
// set of every path the snapshot holds, so a resolver that once stat'ed the
// tree now tests membership.
export function index(snapshot, root) {
  const prefix = String(root).replace(/\/+$/, "") + "/";
  const paths = new Set(snapshot.paths);
  // A link may name a directory, and the root path's `existsSync` held for one
  // too. Add every ancestor prefix, and the tree's own directory set, so a
  // directory target resolves as it did.
  for (const dir of snapshot.dirs || []) {
    paths.add(dir);
    paths.add(dir + "/");
  }
  for (const path of snapshot.paths) {
    const parts = path.split("/");
    for (let i = 1; i < parts.length; i += 1) {
      const dir = parts.slice(0, i).join("/");
      paths.add(dir);
      paths.add(dir + "/");
    }
  }
  const anchors = new Map();
  for (const [path, text] of snapshot.files) anchors.set(path, anchors_of_text(text));
  return { manifest: snapshot.manifest, tree: prefix, files: snapshot.files, present: paths, anchors, dirs: snapshot.dirs || [] };
}

// anchors_of_text TEXT -- every fragment a file's headings yield.
export function anchors_of_text(text) {
  const out = [];
  for (const line of text.split("\n")) {
    if (!/^#+[ \t]/.test(line)) continue;
    out.push(anchor_of(line.replace(/^#+[ \t]*/, "").replace(/[ \t]*#*$/, "")));
  }
  return out;
}

// resolve_in_index INDEX CONTEXT PATH -- the repository file a runtime target maps
// back to, or a reason it does not map, over the index's path set.
function resolve_in_index(ix, context, path) {
  const target = path.startsWith("/") ? path : resolve(dirname(context.file), path);
  const held = context.roots.filter((row) => target.startsWith(row.root));
  if (held.length === 0) {
    return { kind: "outside-context-root", why: target + " is outside every root the " + context.id + " reader holds" };
  }
  for (const row of held) {
    const repo = row.source + target.slice(row.root.length);
    if (ix.present.has(repo)) return { kind: "", repo };
  }
  return { kind: "missing-target", why: target + " maps to no file in the tree" };
}

// check_file_index INDEX FILE TEXT -- every finding in one file, over the index.
export function check_file_index(ix, file, text) {
  const contexts = context_of_file(ix.manifest, ix.tree, file);
  const findings = [];
  if (contexts.length === 0) {
    throw new Error(
      "resolution: `context_of` returned no context for " + file + "; L1 of the model states the derivation is total",
    );
  }
  const anchors = (path) => ix.anchors.get(path) || [];
  for (const link of parse_links(text)) {
    if (link.path === "") {
      if (link.fragment !== "" && !anchors(file).includes(link.fragment)) {
        findings.push(finding(file, link, "missing-fragment", contexts, []));
      }
      continue;
    }
    const failed = [];
    for (const context of contexts) {
      const resolved = resolve_in_index(ix, context, link.path);
      if (resolved.kind !== "") {
        failed.push(resolved);
        continue;
      }
      if (link.fragment !== "" && !anchors(resolved.repo).includes(link.fragment)) {
        failed.push({ kind: "missing-fragment", why: resolved.repo + " carries no heading for #" + link.fragment });
      }
    }
    if (failed.length > 0) findings.push(finding(file, link, failed[0].kind, contexts, failed));
  }
  return findings;
}

// seeded_conventions_index INDEX -- the convention-skill corpus each module's
// `initialize` ships, read from the snapshot's path set rather than from disk.
export function seeded_conventions_index(ix) {
  const names = [];
  for (const path of [...ix.present, ...(ix.dirs || [])]) {
    const match = /^workflow\/[^/]+\/skills\/initialize\/assets\/conventions\/([^/]+)$/.exec(path);
    if (match) names.push(match[1]);
  }
  return names.length === 0 ? null : new Set(names);
}

// mention_sets_index INDEX -- the skill names the snapshot holds and the roots the
// manifest declares with the zones they sit in.
export function mention_sets_index(ix) {
  const skillNames = new Set();
  for (const path of ix.present) {
    const match = /(?:^|\/)([^/]+)\/SKILL\.md$/.exec(path);
    if (match) skillNames.add(match[1]);
  }
  const rows = (key) => (ix.manifest && Array.isArray(ix.manifest[key]) ? ix.manifest[key] : []);
  const homes = rows("env")
    .filter((row) => row.name === "AGENT_HOME" && typeof row.value === "string")
    .map((row) => row.value);
  const roots = [
    ...rows("image").map((row) => row.destination),
    ...rows("provision").flatMap((row) => [row.template, row.home]),
    ...rows("mounts").map((row) => row.target),
    ...rows("env").map((row) => row.value),
    ...rows("session").map((row) => row.path),
  ]
    .filter((path) => typeof path === "string" && (path.startsWith("/") || path.startsWith("$AGENT_HOME/")))
    .flatMap((path) => [path, ...homes.map((home) => path.replace(/^\$AGENT_HOME/, home))]);
  const zones = [
    ...new Set(
      roots
        .map((declaredRoot) =>
          declaredRoot.startsWith("$AGENT_HOME/") ? declaredRoot : declaredRoot.split("/").slice(0, 3).join("/") + "/",
        )
        .filter((zone) => zone !== "/"),
    ),
  ];
  return { skillNames, roots, zones };
}

// check_file_index_rules INDEX FILE TEXT SEEDED -- the whole rule set for one file
// over the index: the link rules and the unseeded-convention rule.
export function check_file_index_rules(ix, file, text, seeded) {
  const findings = check_file_index(ix, file, text);
  if (seeded === null) return findings;
  return findings.concat(unseeded_conventions(file, context_of_file(ix.manifest, ix.tree, file), text, seeded));
}

// check_root_index INDEX FILES SKIP -- every finding over a corpus, read from the
// snapshot's texts.
export function check_root_index(ix, files, skip = () => false) {
  const out = [];
  const seeded = seeded_conventions_index(ix);
  for (const file of [...files].sort()) {
    if (skip(file)) continue;
    const text = ix.files.get(file);
    if (text === undefined) continue;
    out.push(...check_file_index_rules(ix, file, text, seeded));
  }
  return out;
}

// mention_files_index INDEX -- the Markdown files under a cell's declared sources,
// read from the snapshot's path set rather than from disk.
export function mention_files_index(ix) {
  if (!ix.manifest) return [];
  const out = new Set();
  for (const cell of manifest_rows(ix.manifest, "cells")) {
    for (const source of cell.sources || []) {
      for (const path of ix.present) {
        if (!path.startsWith(source) || !path.endsWith(".md")) continue;
        out.add(path);
      }
    }
  }
  return [...out].sort();
}
