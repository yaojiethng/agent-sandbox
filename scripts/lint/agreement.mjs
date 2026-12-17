// scripts/lint/agreement.mjs
// The agreement checker: one fact, two statements, and they must agree.
//
// The manifest declares the container interface; the provider dockerfiles, the
// compose overlays, the entrypoint and the provider settings record are the
// interface as built. Neither is generated from the other, so this checker holds
// them together in both directions. The reference documents' generated table is
// held to the manifest, and the taxonomy's stated delivery routes are held to
// the manifest's mounts and destinations, which is the same agreement question
// over one more pair of statements.
//
// It is one of the checkers over the container interface; all of them import
// their projection from `src/build/container-interface.mjs` rather than
// re-reading the manifest.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { check as check_layout } from "../../src/build/container-interface.mjs";
import { check as check_surface_table } from "../../src/build/surface_table.mjs";
import { index as index_of } from "./resolution.mjs";
import { snapshot } from "./snapshot.mjs";
import { tree } from "./tree.mjs";

const TAXONOMY_REL = "docs/reference/documentation_taxonomy.md";

// spans TEXT -- the code spans that name a root, which end in a slash. A
// template such as `.agents/skills/<name>/` is a form rather than a root.
function spans(text) {
  return [...text.matchAll(/`([^`\n]+)`/g)]
    .map((match) => match[1].trim())
    .filter((value) => value.endsWith("/") && !value.includes("<"));
}

// reach_section TAXONOMY -- the `## Reach` body, or undefined when the document
// states none.
function reach_section(taxonomy) {
  const start = taxonomy.search(/^## Reach$/m);
  if (start < 0) return undefined;
  const rest = taxonomy.slice(start + "## Reach".length);
  const next = rest.search(/^## /m);
  return next < 0 ? rest : rest.slice(0, next);
}

// check_routes ROOT -- the taxonomy's delivery routes and the manifest's mounts
// and destinations held together, and the project-setup corpus against the
// routes the taxonomy states. A caller holding an index calls
// `check_routes_index` instead; this one builds an index for the root. Options
// name override texts, parsed the same way a caller would.
export function check_routes(root, options = {}) {
  const snap = snapshot(tree(root));
  const texts = {};
  if (options.manifest) texts.manifest = JSON.parse(readFileSync(options.manifest, "utf8"));
  if (options.taxonomy) texts.taxonomy = readFileSync(options.taxonomy, "utf8");
  return check_routes_index(index(snap, root), texts);
}

export function check_routes_index(ix, texts = {}) {
  const findings = [];
  const add = (subject, message) => findings.push({ file: subject, line: 0, target: subject, kind: "route", failed: [], detail: subject + ": " + message });
  const manifest = texts.manifest === undefined ? ix.manifest : texts.manifest;
  if (!manifest) throw new Error("agreement: cannot read the manifest: the snapshot carries none");
  const taxonomy = texts.taxonomy === undefined ? ix.files.get(TAXONOMY_REL) : texts.taxonomy;
  if (taxonomy === undefined) throw new Error("agreement: cannot read " + TAXONOMY_REL + ": the snapshot carries none");
  const section = reach_section(taxonomy);
  if (section === undefined) throw new Error("agreement: " + TAXONOMY_REL + " has no `## Reach` section");

  const imageRows = Array.isArray(manifest.image) ? manifest.image : [];
  const destinations = imageRows.map((row) => row.destination).filter((value) => typeof value === "string" && value.startsWith("/"));
  const sources = imageRows
    .map((row) => row.source)
    .filter((value) => typeof value === "string" && !value.startsWith("/"))
    .map((value) => value.replace(/\/?$/, "/"));

  const rows = section
    .split("\n")
    .filter((line) => line.trim().startsWith("|") && !/^\|[\s|:-]+\|$/.test(line.trim()))
    .map((line) => line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim()))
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
    if (!ix.present.has(folder.replace(/\/+$/, "/"))) {
      add(folder, "`## Reach` names it as a delivered folder and the tree has no such directory");
    }
  }
  for (const setup of project_setup_roots_index(ix)) {
    if (!delivered.includes(setup)) add(setup, "the tree carries the project-setup corpus and `## Reach` names no route to it");
  }
  return { findings, mountPoints: mountPoints.length, folders: repositoryOnly.length + delivered.length };
}

// project_setup_roots_index INDEX -- the convention corpus each module's
// `initialize` ships, read from the index's directory set.
function project_setup_roots_index(ix) {
  const out = [];
  for (const dir of ix.dirs || []) {
    const match = /^workflow\/[^/]+\/skills\/initialize\/assets\/conventions$/.exec(dir);
    if (match) out.push(dir + "/");
  }
  return out;
}

// check_agreement ROOT -- the manifest against the dockerfiles, the compose
// overlays, the entrypoint and the settings record, the reference documents'
// generated table against the manifest, and the taxonomy's delivery routes
// against it.
export function check_agreement(root, options = {}) {
  return [...check_layout(root), ...check_surface_table(root), ...check_routes(root, options).findings];
}
