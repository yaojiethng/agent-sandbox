// markdownlint custom rule: a link resolves where every reader of its file can
// open it. The rule is `check_file_index` over the index for the tree the glob
// ran over, the same rule the reach command runs.
//
// This adapter owns only what the Markdown gate knows and the rule does not: the
// exempt record trees, the Active-record rule, and the path the glob produced.
// The index is built once per root for the process by the memo edge in
// `scripts/lint/index.mjs`; the rule itself stays a pure function of it.
//
// ESM form: `.markdownlint-cli2.mjs` imports this as a custom rule.

import { readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { check_file_index_rules, seeded_conventions_index } from "./resolution.mjs";
import { repo_index } from "./index.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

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
      const root = resolve(process.cwd());
      const name = relative(root, resolve(params.name)).replace(/\\/g, "/");
      const inRecordTree = recordTrees.some((root) => name.startsWith(root));
      const inArchive = recordArchives.some((root) => name.startsWith(root));
      if (inRecordTree && (inArchive || !is_active_record(params.name))) {
        return;
      }
      const text = params.lines.join("\n");
      const ix = repo_index(root);
      for (const finding of check_file_index_rules(ix, name, text, seeded_conventions_index(ix))) {
        onError({ lineNumber: finding.line, detail: finding.detail });
      }
    },
  },
];
