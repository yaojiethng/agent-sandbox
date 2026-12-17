// ESM form: `.markdownlint-cli2.mjs` imports this as a custom rule.

import { readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { check_file_index_rules, seeded_conventions_index } from "./resolution.mjs";
import { repo_index } from "./index.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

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
