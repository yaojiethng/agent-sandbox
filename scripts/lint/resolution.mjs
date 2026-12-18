
import { dirname, resolve } from "node:path";

import { context_of_file } from "../../src/build/placements.mjs";
import { document } from "./markdown.mjs";
import { has_path } from "./index.mjs";

const EXTERNAL = /^(https?:|mailto:|tel:|data:)/;
const CONVENTION = /\.agents\/skills\/([a-z0-9][a-z0-9-]*)\//g;
const MENTION_INVOCATION = /`([a-z0-9][a-z0-9-]{2,})`\s+skill\b|skill\s+`([a-z0-9][a-z0-9-]{2,})`/g;

export function parse_links(text) {
  const out = [];
  for (const { line, number } of document(text).lines) {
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

export function finding(file, line, name, detail, target = "", failed = []) {
  return { file, line, target, name, failed, detail: file + ":" + line + ": " + name + ": " + detail };
}

function link_finding(file, link, name, contexts, failed) {
  const detail =
    link.target +
    " in " +
    failed.length +
    " of " +
    contexts.length +
    " context(s)" +
    (failed.length > 0 ? " -- " + failed[0].why : "");
  return finding(file, link.line, name, detail, link.target, failed);
}

export function unseeded_conventions(file, contexts, text, seeded) {
  if (contexts.length === 0) return [];
  const shipped = contexts.some((context) => context.via !== "worktree");
  if (!shipped) return [];
  const out = [];
  for (const { line, number } of document(text).lines) {
    for (const match of line.matchAll(CONVENTION)) {
      if (!seeded.has(match[1])) {
        out.push(
          finding(
            file,
            number,
            "unseeded-convention",
            match[0] + " -- shipped document names a convention the seeded corpus lacks",
            match[0],
          ),
        );
      }
    }
  }
  return out;
}

export function check_mentions(file, text, sets) {
  const findings = [];
  const add = (line, name, detail) => findings.push(finding(file, line, name, detail));
  const in_zone = (token) => sets.zones.some((zone) => token.startsWith(zone));
  const declared = (token) => sets.roots.some((root_) => token.startsWith(root_) || root_.startsWith(token));
  const doc = document(text);
  for (const { line, number } of doc.lines) {
    for (const match of line.matchAll(MENTION_INVOCATION)) {
      const name = match[1] || match[2];
      if (!sets.skillNames.has(name)) {
        add(number, "absent-skill", "names `" + name + "` as a skill, and no `*/SKILL.md` in the tree provides it");
      }
    }
  }
  for (const { text: span, line: number } of doc.spans) {
    const token = span.trim().split(/\s+/)[0];
    if (token.length < 2 || !(token.startsWith("/") || token.startsWith("$AGENT_HOME/"))) continue;
    if (/^\/[a-z0-9][a-z0-9-]*$/.test(token)) continue;
    if (!in_zone(token)) continue;
    if (!declared(token)) {
      add(number, "undeclared-root", "names '" + token + "', inside a zone the manifest declares and under no root it names");
    }
  }
  return findings;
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
        findings.push(link_finding(file, link, "missing-fragment", contexts, []));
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
    if (failed.length > 0) findings.push(link_finding(file, link, failed[0].name, contexts, failed));
  }
  return findings;
}

export function check_file_index_rules(ix, file, text) {
  const contexts = context_of_file(ix.placements, ix.project_root, file, ix.readers);
  let findings = check_file_index(ix, file, text, contexts);
  if (ix.has_corpus) findings = findings.concat(unseeded_conventions(file, contexts, text, ix.seeded));
  if (ix.mention_files.has(file)) findings = findings.concat(check_mentions(file, text, ix.mention_sets));
  return findings;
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

export function subject_finding(name, subject, message) {
  return { file: subject, line: 0, target: subject, name, failed: [], detail: subject + ": " + message };
}
