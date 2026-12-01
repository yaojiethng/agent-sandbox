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

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { context_of, load_manifest, placements } from "../../src/build/container-interface.mjs";

const EXTERNAL = /^(https?:|mailto:|tel:|data:)/;
const CONVENTION = /\.agents\/skills\/([a-z0-9][a-z0-9-]*)\//g;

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
export function check_root(root, files, skip = () => false) {
  const out = [];
  for (const file of [...files].sort()) {
    if (skip(file)) continue;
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

// --- the route check -------------------------------------------------------
//
// The taxonomy states a delivery route per root, and the manifest mounts those
// roots. Neither copies the other, so the two are held together here and the
// finding names the side that moved. A root the taxonomy classifies as
// delivered must exist in the tree, and a root it states repository-only must be
// reached by no manifest path.

const TAXONOMY_REL = "docs/reference/documentation_taxonomy.md";

// spans TEXT -- the code spans that name a root, which end in a slash. A
// template such as `.agents/skills/<name>/` is a form rather than a root.
function spans(text) {
  return [...text.matchAll(/`([^`\n]+)`/g)]
    .map((match) => match[1].trim())
    .filter((value) => value.endsWith("/") && !value.includes("<"));
}

// reach_section TAXONOMY -- the `## Reach` body, or undefined when the document
// states none.
function reach_section(taxonomy) {
  const start = taxonomy.search(/^## Reach$/m);
  if (start < 0) return undefined;
  const rest = taxonomy.slice(start + "## Reach".length);
  const next = rest.search(/^## /m);
  return next < 0 ? rest : rest.slice(0, next);
}

// project_setup_roots ROOT -- the convention corpus each module's `initialize`
// ships, derived from the tree so a second module joins the check with no edit.
function project_setup_roots(root) {
  const workflow = resolve(root, "workflow");
  let modules = [];
  try {
    modules = readdirSync(workflow, { withFileTypes: true }).filter((entry) => entry.isDirectory());
  } catch {
    return [];
  }
  return modules
    .map((entry) => `workflow/${entry.name}/skills/initialize/assets/conventions/`)
    .filter((folder) => existsSync(resolve(root, folder)) && statSync(resolve(root, folder)).isDirectory());
}

// check_routes ROOT -- the taxonomy and the manifest held together, as findings
// of the same shape the link rule emits.
export function check_routes(root, options = {}) {
  const manifestPath = options.manifest || resolve(root, "src/build/container-interface.json");
  const taxonomyPath = options.taxonomy || resolve(root, TAXONOMY_REL);
  const findings = [];
  const add = (subject, message) => findings.push({ file: subject, line: 0, target: subject, kind: "route", failed: [], detail: subject + ": " + message });
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  } catch (error) {
    throw new Error("reach gate: cannot read " + manifestPath + ": " + error.message);
  }
  let taxonomy;
  try {
    taxonomy = readFileSync(taxonomyPath, "utf8");
  } catch (error) {
    throw new Error("reach gate: cannot read " + taxonomyPath + ": " + error.message);
  }
  const section = reach_section(taxonomy);
  if (section === undefined) throw new Error("reach gate: " + taxonomyPath + " has no `## Reach` section");

  const imageRows = Array.isArray(manifest.image) ? manifest.image : [];
  const destinations = imageRows.map((row) => row.destination).filter((value) => typeof value === "string" && value.startsWith("/"));
  const sources = imageRows
    .map((row) => row.source)
    .filter((value) => typeof value === "string" && !value.startsWith("/"))
    .map((value) => value.replace(/\/?$/, "/"));

  const rows = section
    .split("\n")
    .filter((line) => line.trim().startsWith("|") && !/^\|[\s|:-]+\|$/.test(line.trim()))
    .map((line) => line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim()))
    .filter((cells) => cells.length >= 3);
  const mountPoints = [...new Set(rows.flatMap((cells) => spans(cells[1] ?? "").filter((value) => value.startsWith("/"))))];
  const repositoryOnly = [...new Set(rows.filter((cells) => /^nothing$/i.test(cells[0] ?? "")).flatMap((cells) => spans(cells[1] ?? "")))];
  const delivered = [...new Set(rows.filter((cells) => !/^nothing$/i.test(cells[0] ?? "")).flatMap((cells) => spans(cells[1] ?? "").filter((value) => !value.startsWith("/"))))];

  if (mountPoints.length === 0) add("## Reach", "names no mount point, so no image route is stated");
  if (repositoryOnly.length === 0) add("## Reach", "states no repository-only folder, so the hand route is unstated");
  for (const destination of destinations) {
    if (!mountPoints.some((mount) => destination.startsWith(mount))) {
      add(destination, "the manifest mounts it and `## Reach` states no route to a root that covers it");
    }
  }
  for (const mount of mountPoints) {
    if (!destinations.some((destination) => destination.startsWith(mount))) {
      add(mount, "`## Reach` names it and the manifest mounts nothing there");
    }
  }
  const shippedPaths = [...destinations, ...sources];
  for (const folder of repositoryOnly) {
    const shipped = shippedPaths.find((path) => path.startsWith(folder) || folder.startsWith(path));
    if (shipped) add(folder, "`## Reach` states it is repository-only and the manifest reaches it through " + shipped);
  }
  for (const folder of delivered) {
    const at = resolve(root, folder);
    if (!existsSync(at) || !statSync(at).isDirectory()) {
      add(folder, "`## Reach` names it as a delivered folder and the tree has no such directory");
    }
  }
  for (const setup of project_setup_roots(root)) {
    if (!delivered.includes(setup)) add(setup, "the tree carries the project-setup corpus and `## Reach` names no route to it");
  }
  return { findings, mountPoints: mountPoints.length, folders: repositoryOnly.length + delivered.length };
}

// markdown_files ROOT -- the corpus the reference walk reads: every Markdown
// file in the tree, minus the folders no reader holds and the scratch a session
// keeps for itself.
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

// layout_of ROOT -- the record trees and archives the layout declares. A root
// that carries no layout exempts nothing, which is the state a fixture is in.
function layout_of(root) {
  try {
    return JSON.parse(readFileSync(resolve(root, "src/build/record-layout.json"), "utf8"));
  } catch {
    return {};
  }
}

function read_file(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return "";
  }
}

// --- the command -----------------------------------------------------------

function main(argv) {
  const value_of = (flag, fallback) => {
    const at = argv.indexOf(flag);
    return at >= 0 && argv[at + 1] ? argv[at + 1] : fallback;
  };
  const root = resolve(value_of("--root", process.cwd()));
  const routes = check_routes(root, {
    manifest: value_of("--manifest", ""),
    taxonomy: value_of("--taxonomy", ""),
  });
  const { recordTrees = [], recordArchives = [] } = layout_of(root);
  const skip = (file) => {
    if (recordArchives.some((tree) => file.startsWith(tree))) return true;
    if (!recordTrees.some((tree) => file.startsWith(tree))) return false;
    return !/^status:\s*Active\s*$/m.test(read_file(resolve(root, file)));
  };
  const links = check_root(root, markdown_files(root), skip);
  const sets = mention_sets(root);
  for (const file of mention_files(root)) {
    if (skip(file)) continue;
    let text = "";
    try {
      text = readFileSync(resolve(root, file), "utf8");
    } catch {
      continue;
    }
    links.push(...check_mentions(root, file, text, sets));
  }
  const findings = [...routes.findings, ...links];
  for (const finding of findings) process.stdout.write(finding.detail + "\n");
  process.stdout.write(
    findings.length === 0
      ? "reach: clean across " + routes.mountPoints + " mount point(s), " + routes.folders + " folder(s) and the reference walk\n"
      : "reach: " + findings.length + " finding(s)\n",
  );
  return findings.length === 0 ? 0 : 1;
}


// --- the mention rules -----------------------------------------------------
//
// A link is not the only reference a file makes. Two mentions are decidable from
// the tree with no judgement, and both fail closed:
//
//   1. A backticked token adjacent to the word "skill" names a skill the tree
//      provides. A sentence naming an absent skill reports something broken
//      whether it reads as an instruction or as a remark.
//   2. An absolute path in a backticked token lands inside a zone the manifest
//      works in, and under a root it declares. A token may be an ancestor of a
//      root, so `/opt/sandbox/docs/` passes while `/etc/passwd` does not. A path
//      outside every zone is not this rule's subject.
//
// A repository-relative mention is not checked, and the reason is narrower than
// it looks: `devlog/roadmap.md` and `docs/reference/` are the layout the
// conventions install, so the reader's project holds them. A path this
// repository holds and a convention does not install -- `src/`, `workflow/`,
// `docs/development/` -- is a name a shipped reader cannot open, and no
// declaration says which is which, so the rule cannot draw the line yet. The
// roadmap row holds that gap.

const MENTION_INVOCATION = /`([a-z0-9][a-z0-9-]{2,})`\s+skill\b|skill\s+`([a-z0-9][a-z0-9-]{2,})`/g;

// mention_sets ROOT -- the two derived corpora the mention rules read: the skill
// names the tree carries, and the roots the manifest declares with the zones they
// sit in. Neither is a list in this file.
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

// mention_files ROOT -- the Markdown files under a cell's declared sources, which
// is the corpus the mention rules are about. A file added in the same commit
// counts, so the walk reads the tree rather than a ref.
export function mention_files(root) {
  const manifest = load_manifest(root);
  if (!manifest) return [];
  const out = new Set();
  for (const cell of manifest.cells || []) {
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

// The command runs last, so every rule above is initialized before it reads.
if (process.argv[1] && process.argv[1].endsWith("reach_gate.mjs")) {
  try {
    process.exit(main(process.argv.slice(2)));
  } catch (error) {
    process.stderr.write(error.message + "\n");
    process.exit(1);
  }
}
