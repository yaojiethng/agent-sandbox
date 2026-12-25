import { document } from "./markdown.mjs";
import { subject_finding } from "./resolution.mjs";
import { TAXONOMY_REL } from "./agreement.mjs";

export const FINDINGS_BEGIN = "<!-- BEGIN GENERATED: reach-findings -->";
const FINDINGS_END = "<!-- END GENERATED: reach-findings -->";
export const FINDINGS_REL = "tests/model/reach/findings.md";
export const CATALOG_REL = "tests/mutations/catalog.jsonl";
export const MODEL_INPUTS = [FINDINGS_REL, TAXONOMY_REL, CATALOG_REL];

function block_of(text, begin, end) {
  const start = text.indexOf(begin);
  if (start < 0) return undefined;
  const from = start + begin.length;
  const stop = text.indexOf(end, from);
  if (stop < 0) return undefined;
  return text.slice(from, stop).replace(/^\n/, "").replace(/\n+$/, "");
}

function finding_rows(text) {
  const rows = [];
  for (const { cells: raw } of document(text).rows) {
    const cells = raw.map((cell, i) => (i === 0 || i === 3 ? cell.replace(/^`([^`]*)`$/, "$1") : cell));
    if (cells[0] === "Finding" || cells.length < 4) continue;
    rows.push({ name: cells[0], rule: cells[1], fixture: cells[2], mutation: cells[3] });
  }
  return rows;
}

function render_findings(rows) {
  const lines = ["| Finding | Rule | Fixture | Mutation |", "|---|---|---|---|"];
  for (const row of rows) {
    lines.push("| `" + row.name + "` | " + row.rule + " | " + row.fixture + " | `" + row.mutation + "` |");
  }
  return lines.join("\n");
}

function catalog_ids(text) {
  const ids = new Set();
  const malformed = [];
  for (const [index, line] of text.split("\n").entries()) {
    if (line.trim() === "") continue;
    try {
      const row = JSON.parse(line);
      if (row.id !== undefined) ids.add(String(row.id));
    } catch {
      malformed.push(index + 1);
    }
  }
  return { ids, malformed };
}

function check_rows(rows, catalog, catalog_label, where, add) {
  if (catalog === null) add(catalog_label, "cannot be read, so the mutation ids it carries are unstated");
  else for (const line of catalog.malformed) add(catalog_label, "line " + line + " does not parse");
  for (const row of rows) {
    if (!row.rule || !row.fixture || !row.mutation) {
      add(where, "the row for `" + row.name + "` leaves a cell empty");
      continue;
    }
    if (!/^\d+$/.test(row.mutation)) {
      add(where, "the row for `" + row.name + "` names no mutation id");
      continue;
    }
    if (catalog !== null && !catalog.ids.has(row.mutation)) {
      add(where, "the row for `" + row.name + "` names mutation " + row.mutation + ", which " + catalog_label + " does not carry");
    }
  }
}

export function check_model({ findings_text, catalog_text, taxonomy_text, labels }) {
  const where = labels.findings;
  const catalog_label = labels.catalog;
  const taxonomy_label = labels.taxonomy;
  const findings = [];
  const add = (subject, message) => findings.push(subject_finding("model", subject, message));
  if (findings_text === undefined) {
    add(where, "cannot be read, so the finding set is unstated");
    return { findings, rowCount: 0 };
  }
  const rows = finding_rows(block_of(findings_text, FINDINGS_BEGIN, FINDINGS_END) ?? "");
  if (rows.length === 0) {
    add(where, "declares no finding row inside its generated block");
    return { findings, rowCount: 0 };
  }
  check_rows(rows, catalog_text === undefined ? null : catalog_ids(catalog_text), catalog_label, where, add);
  if (taxonomy_text === undefined) {
    add(taxonomy_label, "cannot be read, so the rendered finding table is unstated");
  } else {
    const rendered = block_of(taxonomy_text, FINDINGS_BEGIN, FINDINGS_END);
    if (rendered === undefined) add(taxonomy_label, "carries no rendered finding table, so the model is stated in one place only");
    else if (rendered !== render_findings(rows)) add(taxonomy_label, "the rendered finding table disagrees with " + where);
  }
  return { findings, rowCount: rows.length };
}
