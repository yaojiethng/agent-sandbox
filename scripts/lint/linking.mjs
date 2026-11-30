// markdownlint custom rule: a link resolves where every reader of its file can
// open it. The rule lives in `scripts/lint/reach_gate.mjs`; this file is the
// Markdown gate's adapter over it, so an editor and the command line read one
// implementation rather than two.
//
// This adapter owns only what the Markdown gate knows and the rule does not: the
// exempt record trees, the Active-record rule, and the path the glob produced.
//
// ESM form: `.markdownlint-cli2.mjs` imports this as a custom rule.

import { readFileSync, readdirSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { check_file, unseeded_conventions } from "./reach_gate.mjs";
import { context_of } from "../../src/build/container-interface.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

// The convention-skill corpus `initialize` seeds into a project. A shipped
// document may name one of these, because a project that has run `initialize`
// holds it. The set is derived from the corpus directory so a new stub joins it
// with no edit here, and an unreadable corpus is a hard failure rather than an
// empty set, which would silently pass every name.
const seededConventions = (() => {
  const corpusDir = resolve(repoRoot, "workflow/coding-agent/skills/initialize/assets/conventions");
  let names = [];
  try {
    names = readdirSync(corpusDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
  } catch {
    names = [];
  }
  if (names.length === 0) {
    throw new Error(
      "linking: the initialize corpus is empty or unreadable at " +
        corpusDir +
        "; a shipped document's convention name cannot be checked",
    );
  }
  return new Set(names);
})();

// A record under an exempt tree is held only while it is Active. A closed record
// is a snapshot of the tree at the time it was written, and its pointers stay as
// written.
function is_active_record(file) {
  let text;
  try {
    text = readFileSync(resolve(file), "utf8");
  } catch {
    return false;
  }
  const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  return Boolean(block && /^status:\s*Active\s*$/m.test(block[1]));
}

export default [
  {
    names: ["linking"],
    description: "A link resolves in every context its file is read in",
    tags: ["links"],
    function: function rule(params, onError) {
      const recordTrees = params.config.recordTrees ?? [];
      const recordArchives = params.config.recordArchives ?? [];
      // markdownlint-cli2 hands the rule the path its glob produced, which may be
      // relative or absolute depending on the invocation, so the carve-out test
      // compares against the path relative to the working directory.
      const name = relative(process.cwd(), resolve(params.name)).replace(/\\/g, "/");
      const inRecordTree = recordTrees.some((root) => name.startsWith(root));
      const inArchive = recordArchives.some((root) => name.startsWith(root));
      if (inRecordTree && (inArchive || !is_active_record(params.name))) {
        return;
      }
      const text = params.lines.join("\n");
      const findings = [
        ...check_file(repoRoot, name, text),
        ...unseeded_conventions(name, context_of(repoRoot, name), text, seededConventions),
      ];
      for (const finding of findings) {
        onError({ lineNumber: finding.line, detail: finding.detail });
      }
    },
  },
];
