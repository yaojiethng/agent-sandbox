import { document } from "./markdown.mjs";
import { subject_finding } from "./resolution.mjs";
import { has_path } from "./index.mjs";
import { MANIFEST_REL } from "../../src/build/container-interface.mjs";

export const TAXONOMY_REL = "docs/reference/documentation_taxonomy.md";
export const ROUTE_INPUTS = [MANIFEST_REL, TAXONOMY_REL];

function spans(text) {
  return document(text)
    .spans.map((span) => span.text.trim())
    .filter((value) => value.endsWith("/") && !value.includes("<"));
}

function reach_section(taxonomy) {
  const start = taxonomy.search(/^## Reach$/m);
  if (start < 0) return undefined;
  const rest = taxonomy.slice(start + "## Reach".length);
  const next = rest.search(/^## /m);
  return next < 0 ? rest : rest.slice(0, next);
}

export function check_routes_index(ix) {
  const findings = [];
  const add = (subject, message) => findings.push(subject_finding("route", subject, message));
  const manifest = ix.manifest;
  if (!manifest) throw new Error("agreement: cannot read the manifest");
  const taxonomy = ix.files.get(TAXONOMY_REL);
  if (taxonomy === undefined) throw new Error("agreement: cannot read " + TAXONOMY_REL);
  const section = reach_section(taxonomy);
  if (section === undefined) throw new Error("agreement: " + TAXONOMY_REL + " has no `## Reach` section");

  const imageRows = Array.isArray(manifest.image) ? manifest.image : [];
  const destinations = imageRows.map((row) => row.destination).filter((value) => typeof value === "string" && value.startsWith("/"));
  const sources = imageRows
    .map((row) => row.source)
    .filter((value) => typeof value === "string" && !value.startsWith("/"))
    .map((value) => value.replace(/\/?$/, "/"));

  const rows = document(section).rows
    .map((row) => row.cells)
    .filter((cells) => cells.length >= 3);
  const mountPoints = [...new Set(rows.flatMap((cells) => spans(cells[1] ?? "").filter((value) => value.startsWith("/"))))];
  const repositoryOnly = [...new Set(rows.filter((cells) => /^nothing$/i.test(cells[0] ?? "")).flatMap((cells) => spans(cells[1] ?? "")))];
  const delivered = [...new Set(rows.filter((cells) => !/^nothing$/i.test(cells[0] ?? "")).flatMap((cells) => spans(cells[1] ?? "").filter((value) => !value.startsWith("/"))))];

  if (mountPoints.length === 0) add("## Reach", "names no mount point, so no image route is stated");
  if (repositoryOnly.length === 0) add("## Reach", "states no repository-only folder, so the hand route is unstated");
  for (const destination of destinations) {
    if (!mountPoints.some((mount) => destination.startsWith(mount))) {
      add(destination, "the manifest mounts it and `## Reach` states no route to a root that covers it");
    }
  }
  for (const mount of mountPoints) {
    if (!destinations.some((destination) => destination.startsWith(mount))) {
      add(mount, "`## Reach` names it and the manifest mounts nothing there");
    }
  }
  const shippedPaths = [...destinations, ...sources];
  for (const folder of repositoryOnly) {
    const shipped = shippedPaths.find((path) => path.startsWith(folder) || folder.startsWith(path));
    if (shipped) add(folder, "`## Reach` states it is repository-only and the manifest reaches it through " + shipped);
  }
  for (const folder of delivered) {
    if (!has_path(ix, folder)) {
      add(folder, "`## Reach` names it as a delivered folder and the tree has no such directory");
    }
  }
  for (const setup of ix.setup_roots || []) {
    if (!delivered.includes(setup)) add(setup, "the tree carries the project-setup corpus and `## Reach` names no route to it");
  }
  return { findings, mountPoints: mountPoints.length, folders: repositoryOnly.length + delivered.length };
}

