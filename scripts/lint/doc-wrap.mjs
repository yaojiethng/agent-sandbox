import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { record_exempt } from "../../src/build/record-layout.mjs";

export default [
  {
    names: ["doc-wrap"],
    description: "Prose paragraphs must stay on one physical line",
    tags: ["prose", "format"],
    function: function rule(params, onError) {
      const opts = params.config && typeof params.config === "object"
        ? params.config
        : {};
      const legacy = Array.isArray(opts.legacyFiles) ? opts.legacyFiles : [];
      const enforced = (process.env.DOC_WRAP_ENFORCE ?? "")
        .split(",")
        .filter((entry) => entry.length > 0);
      // markdownlint hands the rule the absolute path it resolved the glob to, so a
      // tree test compares against the path relative to the working directory.
      const fn = relative(process.cwd(), resolve(String(params.name || ""))).replace(/\\/g, "/");
      let file_text;
      try {
        file_text = readFileSync(resolve(String(params.name)), "utf8");
      } catch {
        return;
      }
      if (record_exempt(opts, fn, file_text)) {
        return;
      }
      if (legacy.some((pattern) => fn.endsWith(pattern)) && !enforced.includes(fn)) {
        return;
      }
      for (const token of params.tokens) {
        if (token.type !== "inline" || !token.map) {
          continue;
        }
        const lines = token.map[1] - token.map[0];
        if (lines <= 1) {
          continue;
        }
        onError({
          lineNumber: token.map[0] + 1,
          detail: "paragraph spans " + lines +
            " physical lines; keep one paragraph per physical line" +
            " (`.agents/skills/project-documentation/SKILL.md` ### What a document may contain)",
        });
      }
    },
  },
];