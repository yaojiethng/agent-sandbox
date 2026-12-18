// Usage: node vocabulary.mjs [--root DIR]

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { lines_outside_fences, prose_line } from "./markdown.mjs";
import { tree } from "./tree.mjs";
import { MANIFEST_REL, DOCS_TREE, INSTRUCTION_TREE, load_manifest_text } from "../../src/build/container-interface.mjs";

const BANS = [
  {
    pattern: /(provider|project|sandbox|user|universal|workflow|record|delivery|reference|instruction|implementation)[ -]layer/,
    skip: null,
  },
  { pattern: /(^|[^A-Za-z0-9_])things?([^A-Za-z0-9_]|$)/, skip: "## thing" },
  { pattern: /(^|[^A-Za-z0-9_])kinds?([^A-Za-z0-9_]|$)/, skip: "## kind" },
];

const rootArg = process.argv.indexOf("--root");
const root = rootArg > -1 ? process.argv[rootArg + 1] : process.cwd();
let manifest_text;
try {
  manifest_text = readFileSync(join(root, MANIFEST_REL), "utf8");
} catch {
  console.error(`Vocabulary gate: ${MANIFEST_REL} is missing; the surfaces are undeclared.`);
  process.exit(1);
}
const manifest = load_manifest_text(manifest_text);

function sources_of(manifest) {
  const rows = Array.isArray(manifest && manifest.image) ? manifest.image : [];
  const out = new Set();
  for (const row of rows) {
    if (typeof row.destination !== "string") continue;
    if (!row.destination.startsWith(INSTRUCTION_TREE) && !row.destination.startsWith(DOCS_TREE)) continue;
    if (typeof row.source === "string") out.add(row.source);
  }
  return [...out].sort();
}

const sources = sources_of(manifest);
if (sources.length === 0) {
  console.error("Vocabulary gate: the manifest declares no instruction-surface source.");
  process.exit(1);
}

const t = tree(root);
const findings = [];
for (const source of sources) {
  const files = t.paths.filter((path) => path.startsWith(source) && path.endsWith(".md"));
  const exists = t.dirs.some((dir) => dir === source.replace(/\/+$/, "")) || files.length > 0;
  if (!exists) {
    findings.push(`${source}: the manifest declares this surface, but it is missing`);
    continue;
  }
  for (const file of files) {
    for (const { line, number } of lines_outside_fences(t.read(file) ?? "")) {
      const prose = prose_line(line);
      if (!BANS.some((ban) => ban.pattern.test(prose) && line !== ban.skip)) continue;
      findings.push(`${file}: ${number}:${line}`);
    }
  }
}

if (findings.length === 0) {
  console.log(`Vocabulary gate: clean across ${sources.length} instruction-surface source(s)`);
  process.exit(0);
}
for (const finding of findings) console.log(finding);
console.error(`Vocabulary gate: ${findings.length} finding(s)`);
console.error("Blocking gate: fix each finding above. A 'layer' sense takes the reserved term (docs/adr/container_execution_model.md); a banned noun takes the artifact or the class the sentence means (docs/reference/terminology.md).");
process.exit(1);
