import fs from "node:fs";
import path from "node:path";

const ROOT = process.env.MUTATION_ANCHORS_ROOT || process.cwd();
const CATALOG = process.env.MUTATIONS_CATALOG || path.join(ROOT, "tests/mutations/catalog.jsonl");
const BASELINE = path.join(ROOT, "scripts/lint/mutation-anchors.baseline");
const UPDATE = process.argv.includes("--update");

function read_baseline() {
  if (!fs.existsSync(BASELINE)) return null;
  return fs
    .readFileSync(BASELINE, "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
}

function stale_rows() {
  const out = [];
  const subjects = new Map();
  const lines = fs.readFileSync(CATALOG, "utf8").split("\n");
  for (const [index, line] of lines.entries()) {
    if (!line.trim()) continue;
    let row;
    try {
      row = JSON.parse(line);
    } catch (error) {
      throw new Error("mutation-anchors: " + CATALOG + " line " + (index + 1) + " does not parse: " + error.message);
    }
    if (row.schema !== undefined || row.control) continue;
    if (!subjects.has(row.subject)) {
      const subject = path.join(ROOT, row.subject);
      subjects.set(row.subject, fs.existsSync(subject) ? fs.readFileSync(subject, "utf8") : null);
    }
    const text = subjects.get(row.subject);
    if (text === null || !text.includes(row.old)) out.push(row);
  }
  return out;
}

const stale = stale_rows();

if (UPDATE) {
  const head = [
    "# scripts/lint/mutation-anchors.baseline",
    "# Mutation rows whose `old` text no longer sits in its subject when the gate",
    "# landed. Regenerate with: bash scripts/check_mutation_anchors.sh --update",
    "# An entry leaving this file is the edit that repoints a row.",
  ];
  const rows = stale.map((row) => String(row.id)).sort((a, b) => Number(a) - Number(b));
  fs.writeFileSync(BASELINE, [...head, ...rows].join("\n") + "\n");
  console.log("mutation-anchors: baseline holds " + rows.length + " row(s)");
  process.exit(0);
}

const baseline = read_baseline();
if (baseline === null) {
  console.error("mutation-anchors: no baseline at scripts/lint/mutation-anchors.baseline; run --update");
  process.exit(2);
}
const known = new Set(baseline);
const staleIds = new Set(stale.map((row) => String(row.id)));
let findings = 0;
for (const row of stale) {
  if (known.has(String(row.id))) continue;
  console.log("STALE " + row.id + " " + row.name + ": old text not found in " + row.subject);
  findings++;
}
for (const id of baseline) {
  if (!staleIds.has(id)) {
    console.log("PRUNABLE " + id + ": baseline entry has no stale row left; --update drops it");
    findings++;
  }
}
if (findings === 0) {
  console.log("mutation-anchors: clean, " + stale.length + " baselined row(s)");
  process.exit(0);
}
process.exit(1);
