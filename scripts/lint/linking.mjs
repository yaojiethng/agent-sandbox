// ESM form: `.markdownlint-cli2.mjs` imports this as a custom rule.

import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";

import { check_file_index_rules } from "./resolution.mjs";
import { repo_index } from "./index.mjs";
import { record_exempt } from "../../src/build/record-layout.mjs";

export default [
  {
    names: ["linking"],
    description: "A link resolves in every context its file is read in",
    tags: ["links"],
    function: function rule(params, onError) {
      const root = resolve(process.cwd());
      const name = relative(root, resolve(params.name)).replace(/\\/g, "/");
      let file_text;
      try {
        file_text = readFileSync(resolve(params.name), "utf8");
      } catch {
        return;
      }
      if (record_exempt(params.config, name, file_text)) return;
      const text = params.lines.join("\n");
      const ix = repo_index(root);
      for (const finding of check_file_index_rules(ix, name, text)) {
        onError({ lineNumber: finding.line, detail: finding.detail });
      }
    },
  },
];
