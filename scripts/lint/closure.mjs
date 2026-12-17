// scripts/lint/closure.mjs
// The closure checker: every reference lands inside a zone its own source may
// reach, and every declared route to a root is stated.
//
// A reference resolves in every context its file is read in, which the
// resolution checker decides. This checker decides the other half: the taxonomy's
// stated delivery routes and the manifest's mounts and image destinations are one
// statement of where a root is reachable from, and the two must agree.
//
// It is one of the four checkers over the container interface: resolution,
// agreement, partition and closure. All four import their projection from
// `src/build/container-interface.mjs` rather than re-reading the manifest.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";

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

// project_setup_roots ROOT -- the convention corpus each module's `initialize`
// ships.
function project_setup_roots(root) {
  const workflow = resolve(root, "workflow");
  let modules = [];
  try {
    modules = readdirSync(workflow, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
  } catch {
    return [];
  }
  const out = [];
  for (const entry of modules) {
    const folder = `workflow/${entry}/skills/initialize/assets/conventions/`;
    if (existsSync(resolve(root, folder)) && statSync(resolve(root, folder)).isDirectory()) out.push(folder);
  }
  return out;
}

// check_closure ROOT -- the taxonomy's delivery routes and the manifest's mounts
// and destinations held together, and the project-setup corpus against the
// routes the taxonomy states.
export function check_closure(root, options = {}) {
  const manifestPath = options.manifest || resolve(root, "src/build/container-interface.json");
  const taxonomyPath = options.taxonomy || resolve(root, TAXONOMY_REL);
  const findings = [];
  const add = (subject, message) => findings.push({ file: subject, line: 0, target: subject, kind: "route", failed: [], detail: subject + ": " + message });
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  } catch (error) {
    throw new Error("closure: cannot read " + manifestPath + ": " + error.message);
  }
  const taxonomy = readFileSync(taxonomyPath, "utf8");
  const section = reach_section(taxonomy);
  if (section === undefined) throw new Error("closure: " + taxonomyPath + " has no `## Reach` section");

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
    const at = resolve(root, folder);
    if (!existsSync(at) || !statSync(at).isDirectory()) {
      add(folder, "`## Reach` names it as a delivered folder and the tree has no such directory");
    }
  }
  for (const setup of project_setup_roots(root)) {
    if (!delivered.includes(setup)) add(setup, "the tree carries the project-setup corpus and `## Reach` names no route to it");
  }
  return { findings, mountPoints: mountPoints.length, folders: repositoryOnly.length + delivered.length };
}
