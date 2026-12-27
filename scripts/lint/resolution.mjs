
import { dirname, posix, resolve } from "node:path";

import { context_of_file } from "../../src/build/placements.mjs";
import { document } from "./markdown.mjs";
import { has_path } from "./index.mjs";
import { path_token, references_of } from "./references.mjs";

const CONVENTION = /\.agents\/skills\/([a-z0-9][a-z0-9-]*)\//g;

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
  const refs = references_of(text);
  for (const { name, line } of refs.invocations) {
    if (!sets.skillNames.has(name)) {
      add(line, "absent-skill", "names `" + name + "` as a skill, and no `*/SKILL.md` in the tree provides it");
    }
  }
  for (const { text: raw, line } of refs.tokens) {
    const token = path_token(raw);
    if (token.length < 2 || !(token.startsWith("/") || token.startsWith("$AGENT_HOME/"))) continue;
    if (/^\/[a-z0-9][a-z0-9-]*$/.test(token)) continue;
    if (!in_zone(token)) continue;
    if (!declared(token)) {
      add(line, "undeclared-root", "names '" + token + "', inside a zone the manifest declares and under no root it names");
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
  for (const link of references_of(text).links) {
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

// The folder prefixes the workflow's conventions install in a provisioned
// project; a shipped instruction may name a path under one of them.
const PROJECT_LAYOUT = ["devlog/", "docs/", ".agents/", "scripts/", "tests/"];

// A path-shaped code-span word in a shipped instruction is a reference: it must
// resolve in a base its reader holds -- a runtime context, the file's own
// directory, or the project layout.
export function check_span_paths(ix, file, text, contexts) {
  if (!ix.mention_files.has(file)) return [];
  const findings = [];
  for (const { line, text: token } of references_of(text).spanPaths) {
    if (!has_path(ix, token)) continue;
    if (PROJECT_LAYOUT.some((prefix) => token.startsWith(prefix))) continue;
    if (has_path(ix, posix.join(posix.dirname(file), token))) continue;
    if (contexts.some((context) => resolve_in_index(ix, context, token).ok)) continue;
    findings.push(
      finding(
        file,
        line,
        "unreachable-span-path",
        token + " -- names a repository path the reader cannot resolve; state the rule, link the shipped copy, or name the skill",
        token,
      ),
    );
  }
  return findings;
}

export function check_file_index_rules(ix, file, text) {
  const contexts = context_of_file(ix.placements, ix.project_root, file, ix.readers);
  let findings = check_file_index(ix, file, text, contexts);
  if (ix.has_corpus) findings = findings.concat(unseeded_conventions(file, contexts, text, ix.seeded));
  if (ix.mention_files.has(file)) findings = findings.concat(check_mentions(file, text, ix.mention_sets));
  findings = findings.concat(check_span_paths(ix, file, text, contexts));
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
