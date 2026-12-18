// Exit codes: 0 = no findings, 1 = findings or the gate could not run. The
// finding count is printed, never encoded in the exit code.

import { readFileSync, existsSync } from "fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "path";
import { fileURLToPath } from "url";
import { loadPiFrontmatter } from "./pi-frontmatter.mjs";
import { lines_outside_fences } from "./markdown.mjs";
import { kind_archive, kind_root, load_layout, walk_kind } from "../../src/build/record-layout.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

const DEFAULT_CUTOVER = "20261001";

const TYPES = [
  "Implementation", "Discussion", "Design", "Plan", "Documentation",
  "Workflow", "Housekeeping", "Audit",
];

const STATUSES = ["Open", "Active", "Closed"];

const TEMPLATE_REL = ".agents/skills/work-log/assets/handover.md";

function readRequiredSections(root) {
  const path = join(root, TEMPLATE_REL);
  if (!existsSync(path)) {
    console.error(`missing template: ${TEMPLATE_REL}; the work-log convention declares the record format there`);
    process.exit(1);
  }
  return readFileSync(path, "utf8")
    .split("\n")
    .map((line) => line.match(/^##\s+(.+?)\s*$/))
    .filter(Boolean)
    .map((match) => match[1]);
}

function sectionBody(text, name) {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.trim() === `## ${name}`);
  if (start < 0) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => /^## /.test(l));
  return { line: start + 1, lines: end < 0 ? rest : rest.slice(0, end) };
}

const FORBIDDEN_SECTIONS = ["Deferred", "Carried forward", "What's Next"];

function argValue(args, name) {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : null;
}

const args = process.argv.slice(2);
const cutover = (argValue(args, "cutover") || DEFAULT_CUTOVER).replace(/-/g, "");
const root = argValue(args, "root") ? resolve(argValue(args, "root")) : REPO_ROOT;
const named = args.filter((a) => !a.startsWith("--"));
const force = args.includes("--force");
// The default scan reads the live handover folder, which holds only the records
// of every record written before the frontmatter rule, so an absent block there
// is a finding rather than history. A named file list keeps the cutover.
const defaultScan = named.length === 0;
const required = readRequiredSections(root);

// Pi's parser is `yaml`'s `parse` behind the product's own block extractor, so a
// handover's block is read by the same rules a prompt's is.
const { parseFrontmatter } = await loadPiFrontmatter("Handover format gate");

function frontmatterOf(text) {
  if (!text.startsWith("---\n")) return null;
  const end = text.indexOf("\n---", 4);
  if (end < 0) return null;
  return { body: text.slice(4, end), offset: 1 };
}

function headings(text) {
  const out = [];
  for (const { line, number } of lines_outside_fences(text)) {
    const match = /^## (.+?)\s*$/.exec(line);
    if (match) out.push({ name: match[1], line: number });
  }
  return out;
}

function display(file) {
  const abs = resolve(file);
  return abs.startsWith(root + "/") ? abs.slice(root.length + 1) : file;
}

const findings = [];
const files = [];
let handoverBase = null;
let handoverArchive = null;

if (named.length > 0) {
  files.push(...named);
  // A named fixture may sit outside a tree that declares the layout.
  try {
    const layout = load_layout(root);
    handoverBase = kind_root(root, layout, "handover");
    handoverArchive = kind_archive(root, layout, "handover");
  } catch {
    handoverBase = null;
  }
} else {
  const layout = load_layout(root);
  handoverBase = kind_root(root, layout, "handover");
  handoverArchive = kind_archive(root, layout, "handover");
  files.push(...walk_kind(root, layout, "handover"));
}

function filedUnder(file) {
  if (!handoverBase) return null;
  const abs = resolve(file);
  if (handoverArchive && (abs === handoverArchive || abs.startsWith(handoverArchive + sep))) return null;
  const rel = relative(handoverBase, abs);
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) return null;
  const parts = rel.split(sep).filter(Boolean);
  return parts.length > 1 ? parts[0] : null;
}

function atHandoverRoot(file) {
  if (!handoverBase) return false;
  const abs = resolve(file);
  if (handoverArchive && (abs === handoverArchive || abs.startsWith(handoverArchive + sep))) return false;
  const rel = relative(handoverBase, abs);
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) return false;
  return rel.split(sep).filter(Boolean).length === 1;
}

function fieldLine(text, key) {
  const index = text.split("\n").findIndex((line) => line.startsWith(`${key}:`));
  return index < 0 ? 1 : index + 1;
}

let checked = 0;
for (const file of files) {
  if (!existsSync(file)) {
    findings.push({ rel: display(file), line: 1, msg: "file does not exist" });
    continue;
  }
  const text = readFileSync(file, "utf8");
  const block = frontmatterOf(text);
  const rel = display(file);

  if (block === null) {
    if (force || defaultScan) {
      checked += 1;
      findings.push({ rel, line: 1, msg: "no YAML frontmatter block; the header fields must be frontmatter" });
    }
    continue;
  }

  let fields;
  try {
    fields = parseFrontmatter(text).frontmatter || {};
  } catch (error) {
    checked += 1;
    findings.push({ rel, line: 1, msg: `frontmatter does not parse: ${String(error.message).split("\n")[0]}` });
    continue;
  }

  const date = fields.date === undefined ? "" : String(fields.date);
  if (!force && date.replace(/-/g, "") < cutover) continue;
  checked += 1;

  for (const key of ["date", "milestone", "type", "status"]) {
    const value = fields[key];
    if (value === undefined || value === null || String(value).trim() === "") {
      findings.push({ rel, line: 1, msg: `frontmatter is missing a non-empty \`${key}\`` });
    }
  }
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    findings.push({ rel, line: 1, msg: `\`date\` is not YYYY-MM-DD: ${date}` });
  }
  if (fields.type !== undefined && !TYPES.includes(String(fields.type))) {
    findings.push({ rel, line: 1, msg: `\`type\` is not one of ${TYPES.join(", ")}: ${fields.type}` });
  }
  if (fields.status !== undefined && !STATUSES.includes(String(fields.status))) {
    findings.push({ rel, line: 1, msg: `\`status\` is not one of ${STATUSES.join(", ")}: ${fields.status}` });
  }

  const track = filedUnder(file);
  if (atHandoverRoot(file)) {
    findings.push({
      rel,
      line: fieldLine(text, "milestone"),
      msg: "record sits at the handovers root; file it under a track folder",
    });
  }
  if (track && fields.milestone !== undefined) {
    const value = String(fields.milestone).trim();
    if (value !== track && !value.startsWith(`${track} - `)) {
      findings.push({
        rel,
        line: fieldLine(text, "milestone"),
        msg: `\`milestone\` names "${value}" but the record is filed under ${track}`,
      });
    }
  }

  if (String(fields.status) === "Closed") {
    const section = sectionBody(text, "Findings");
    if (section) {
      const rows = section.lines
        .map((line, i) => ({ text: line, line: section.line + 1 + i }))
        .filter((r) => /^\s*\|/.test(r.text) && !/^\s*\|[\s:|-]+\|\s*$/.test(r.text));
      const header = rows[0];
      if (header) {
        const cells = header.text.split("|").slice(1, -1).map((c) => c.trim().toLowerCase());
        const index = cells.indexOf("triaged to");
        if (index < 0) {
          findings.push({ rel, line: header.line, msg: "Findings table has no `Triaged to` column; every finding carries a destination" });
        } else {
          for (const row of rows.slice(1)) {
            const cell = (row.text.split("|").slice(1, -1)[index] || "").trim();
            if (cell === "") {
              const label = (row.text.split("|")[1] || "").trim().slice(0, 60);
              findings.push({ rel, line: row.line, msg: `Findings row has no \`Triaged to\` destination: ${label}` });
            }
          }
        }
      }
    }
  }

  const CRITERIA_RULE_DATE = "20261101";
  const countRows = (section) => {
    if (!section) return 0;
    const isRow = (line) => /^\s*\|/.test(line) && !/^\s*\|[\s:|-]+\|\s*$/.test(line);
    const isSeparator = (line) => /^\s*\|[\s:|-]+\|\s*$/.test(line);
    const rows = section.lines.filter(isRow).length;
    const hasHeader = section.lines.some(isSeparator);
    return Math.max(0, rows - (hasHeader ? 1 : 0));
  };
  const criteria = sectionBody(text, "Acceptance criteria");
  const underRule = /^\d{4}-\d{2}-\d{2}$/.test(date) && date.replaceAll("-", "") >= CRITERIA_RULE_DATE;
  if (underRule && countRows(sectionBody(text, "Completed")) > 0 && countRows(criteria) < 1) {
    findings.push({
      rel,
      line: criteria ? criteria.line + 1 : 1,
      msg: "Completed rows with no `## Acceptance criteria` row; a completion needs a criterion that decides it",
    });
  }

  const found = headings(text);
  const names = found.map((h) => h.name);
  for (const section of required) {
    if (!names.includes(section)) {
      findings.push({ rel, line: 1, msg: `missing required section \`## ${section}\`` });
    }
  }
  for (const heading of found) {
    if (FORBIDDEN_SECTIONS.some((f) => heading.name === f || heading.name.startsWith(f + " "))) {
      findings.push({ rel, line: heading.line, msg: `forbidden section \`## ${heading.name}\`; deferred items go to the roadmap` });
    }
  }
}

for (const finding of findings) {
  console.log(`${finding.rel}:${finding.line} ${finding.msg}`);
}

if (findings.length === 0) {
  console.log(`Handover format gate: clean across ${checked} handover(s)`);
} else {
  console.error(`Blocking gate: ${findings.length} finding(s) across ${checked} handover(s).`);
}
process.exit(findings.length === 0 ? 0 : 1);
