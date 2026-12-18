
import { dirname, resolve } from "node:path";

import { manifest_rows } from "../../src/build/container-interface.mjs";
import { context_of_file, placements_of_manifest } from "../../src/build/placements.mjs";
import { code_spans, lines_outside_fences } from "./markdown.mjs";

const EXTERNAL = /^(https?:|mailto:|tel:|data:)/;
const CONVENTION = /\.agents\/skills\/([a-z0-9][a-z0-9-]*)\//g;
const MENTION_INVOCATION = /`([a-z0-9][a-z0-9-]{2,})`\s+skill\b|skill\s+`([a-z0-9][a-z0-9-]{2,})`/g;

function anchor_of(heading) {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9 _-]/g, "")
    .replace(/ /g, "-");
}

export function parse_links(text) {
  const out = [];
  for (const { line, number } of lines_outside_fences(text)) {
    for (const match of line.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = match[1].replace(/^</, "").replace(/>$/, "");
      if (EXTERNAL.test(target)) continue;
      const hashAt = target.indexOf("#");
      out.push({
        line: number,
        target,
        path: hashAt === -1 ? target : target.slice(0, hashAt),
        fragment: hashAt === -1 ? "" : target.slice(hashAt + 1),
      });
    }
  }
  return out;
}

function finding(file, link, name, contexts, failed) {
  const detail =
    file +
    ":" +
    link.line +
    ": " +
    name +
    ": " +
    link.target +
    " in " +
    failed.length +
    " of " +
    contexts.length +
    " context(s)" +
    (failed.length > 0 ? " -- " + failed[0].why : "");
  return { file, line: link.line, target: link.target, name, failed, detail };
}

export function unseeded_conventions(file, contexts, text, seeded) {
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
          name: "unseeded-convention",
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

export function check_mentions(file, text, sets) {
  const findings = [];
  const add = (line, name, detail) =>
    findings.push({ file, line, target: "", name, failed: [], detail: file + ":" + line + ": " + name + ": " + detail });
  const in_zone = (token) => sets.zones.some((zone) => token.startsWith(zone));
  const declared = (token) => sets.roots.some((root_) => token.startsWith(root_) || root_.startsWith(token));
  for (const { line, number } of lines_outside_fences(text)) {
    for (const match of line.matchAll(MENTION_INVOCATION)) {
      const name = match[1] || match[2];
      if (!sets.skillNames.has(name)) {
        add(number, "absent-skill", "names `" + name + "` as a skill, and no `*/SKILL.md` in the tree provides it");
      }
    }
    for (const span of code_spans(line)) {
      const token = span.trim().split(/\s+/)[0];
      if (token.length < 2 || !(token.startsWith("/") || token.startsWith("$AGENT_HOME/"))) continue;
      if (/^\/[a-z0-9][a-z0-9-]*$/.test(token)) continue;
      if (!in_zone(token)) continue;
      if (!declared(token)) {
        add(number, "undeclared-root", "names '" + token + "', inside a zone the manifest declares and under no root it names");
      }
    }
  }
  return findings;
}

const SETUP_CORPUS = /^(workflow\/[^/]+\/skills\/initialize\/assets\/conventions)(?:\/([^/]+))?$/;

function setup_from_dirs(dirs) {
  const names = [];
  const roots = new Set();
  for (const dir of dirs) {
    const match = SETUP_CORPUS.exec(dir);
    if (!match) continue;
    roots.add(match[1] + "/");
    if (match[2]) names.push(match[2]);
  }
  return { seeded: new Set(names), setup_roots: [...roots] };
}

export function index(snapshot, project_root) {
  const prefix = String(project_root).replace(/\/+$/, "") + "/";
  const dirs = snapshot.dirs || [];
  const path_set = new Set(snapshot.paths);
  for (const dir of dirs) path_set.add(dir);
  const anchors = new Map();
  for (const [path, text] of snapshot.files) anchors.set(path, anchors_of_text(text));
  const { seeded: seeded_set, setup_roots } = setup_from_dirs(dirs);
  const placements = placements_of_manifest(snapshot.manifest, prefix);
  return {
    manifest: snapshot.manifest,
    project_root: prefix,
    files: snapshot.files,
    path_set,
    anchors,
    dirs,
    seeded: seeded_set,
    setup_roots,
    placements,
    has_corpus: seeded_set.size > 0,
  };
}

export function has_path(ix, path) {
  return ix.path_set.has(path.replace(/\/+$/, ""));
}

export function anchors_of_text(text) {
  const out = [];
  for (const line of text.split("\n")) {
    if (!/^#+[ \t]/.test(line)) continue;
    out.push(anchor_of(line.replace(/^#+[ \t]*/, "").replace(/[ \t]*#*$/, "")));
  }
  return out;
}

function resolve_in_index(ix, context, path) {
  const target = path.startsWith("/") ? path : resolve(dirname(context.file), path);
  const held = context.roots.filter((row) => target.startsWith(row.root));
  if (held.length === 0) {
    return { ok: false, name: "outside-context-root", why: target + " is outside every root the " + context.id + " reader holds" };
  }
  for (const row of held) {
    const repo = row.source + target.slice(row.root.length);
    if (has_path(ix, repo)) return { ok: true, repo };
  }
  return { ok: false, name: "missing-target", why: target + " maps to no file in the tree" };
}

export function check_file_index(ix, file, text, contexts) {
  const findings = [];
  if (contexts.length === 0) {
    throw new Error(
      "resolution: `context_of_file` returned no context for " + file + "; L1 of the model states the derivation is total",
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
      if (!resolved.ok) {
        failed.push(resolved);
        continue;
      }
      if (link.fragment !== "" && !anchors(resolved.repo).includes(link.fragment)) {
        failed.push({ name: "missing-fragment", why: resolved.repo + " carries no heading for #" + link.fragment });
      }
    }
    if (failed.length > 0) findings.push(finding(file, link, failed[0].name, contexts, failed));
  }
  return findings;
}

export function mention_sets_index(ix) {
  const skillNames = new Set();
  for (const path of ix.files.keys()) {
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

export function check_file_index_rules(ix, file, text) {
  const contexts = context_of_file(ix.placements, ix.project_root, file);
  const findings = check_file_index(ix, file, text, contexts);
  if (!ix.has_corpus) return findings;
  return findings.concat(unseeded_conventions(file, contexts, text, ix.seeded));
}

export function check_root_index(ix, files, skip = () => false) {
  const out = [];
  for (const file of [...files].sort()) {
    if (skip(file)) continue;
    const text = ix.files.get(file);
    if (text === undefined) continue;
    out.push(...check_file_index_rules(ix, file, text));
  }
  return out;
}

export function mention_files_index(ix) {
  if (!ix.manifest) return [];
  const out = new Set();
  for (const cell of manifest_rows(ix.manifest, "cells")) {
    for (const source of cell.sources || []) {
      for (const path of ix.files.keys()) {
        if (!path.startsWith(source)) continue;
        out.add(path);
      }
    }
  }
  return [...out].sort();
}
