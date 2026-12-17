// src/build/container-interface.mjs
// The container interface, read once and served to every check that needs it.
//
// `src/build/container-interface.json` declares the interface. This module is
// its only reader: the checks call it rather than parsing the manifest
// themselves, so there is one parse, one derivation and one resolution rule.
// The truth the manifest claims is the provider dockerfiles' `COPY`, `ENV`,
// `WORKDIR` and `CMD` lines and the entrypoint's provisioning, and
// `scripts/check_container_layout.sh` holds them equal in both directions.
//
// Two halves of the manifest need different treatment. The `image`, `provision`
// and `env` rows describe the container, and their truth is the dockerfiles.
// The `session` and `cells` rows describe what an agent reads: the session rows
// are the environment every surface is read from, and a cell is one instruction
// surface whose folder set is derived from the image and provision rows rather
// than declared a second time.
//
// A source directory can land in more than one place, and does: the provider
// config is copied to `/opt/workflow/agent/config/` by a `COPY` line, and the
// entrypoint copies that template into `$AGENT_HOME/` at every start. Both
// destinations exist in the container, so the map carries both and a consumer
// accepts any of them. `sources_of` inverts the relation the same way.
//
// CLI:
//   node container-interface.mjs pairs   [--root DIR]  TSV: layer, provider, source, destination
//   node container-interface.mjs session [--root DIR]  one session path per line
//   node container-interface.mjs check   [--root DIR]  findings, one per line; exit 1 on any
//
// A missing or unparseable manifest, and a missing dockerfile, are findings
// rather than empty results, so a broken input never reads as a clean run.

import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

export const MANIFEST_REL = "src/build/container-interface.json";
const PROVIDERS_REL = "src/reasoning/agent-runtime";
const ENTRYPOINT_REL = "src/reasoning/entrypoint.sh";
const DOCKERFILE_NAME = "provider.dockerfile";
// The agent tree the images place prompts, skills and the config template in.
// It is the namespace the coverage check reads: a destination under it is
// either a declared cell or the provision template, and anything else is a
// surface the image carries with nobody declaring what loads it.
const INSTRUCTION_TREE = "/opt/workflow/agent/";
const SETTINGS_REL = "src/reasoning/agent-runtime/pi/config/agent/settings.json";
const SETTINGS_ROOTS = ["prompts", "skills"];

// provider_names ROOT -- the provider directories that carry a dockerfile,
// sorted. The set is read from the tree rather than declared, so a new provider
// is reported as a manifest gap instead of being silently unseen.
export function provider_names(root) {
  const dir = join(root, PROVIDERS_REL);
  let names;
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  return names
    .filter((name) => {
      try {
        return statSync(join(dir, name, DOCKERFILE_NAME)).isFile();
      } catch {
        return false;
      }
    })
    .sort();
}

export function dockerfile_path(root, provider) {
  return join(root, PROVIDERS_REL, provider, DOCKERFILE_NAME);
}

// parse_copies FILE -- the `COPY` lines that send one path to another, as
// { source, destination }. A `COPY` with more than two arguments, or with a
// flag, is not a layout statement and is skipped here; the equality check
// reports it as a line the manifest does not carry.
export function parse_copies(file) {
  const rows = [];
  for (const line of read_lines(file)) {
    const match = /^COPY\s+(\S+)\s+(\S+)\s*$/.exec(line);
    if (match) rows.push({ source: match[1], destination: match[2] });
  }
  return rows;
}

// parse_envs FILE -- the `ENV NAME=VALUE` lines, as { name, value }.
export function parse_envs(file) {
  const rows = [];
  for (const line of read_lines(file)) {
    const match = /^ENV\s+([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(line);
    if (match) rows.push({ name: match[1], value: match[2].trim() });
  }
  return rows;
}

// compose_path ROOT PROVIDER -- the provider's compose overlay, the file that
// declares its host-side bind mounts. Absent for a provider that mounts none.
export function compose_path(root, provider) {
  return join(root, PROVIDERS_REL, provider, `docker-compose.${provider}.yml`);
}

// parse_mounts FILE -- the bind mounts a compose overlay declares, as
// { source, target }. The overlay writes each one as a `- type: bind` item with
// a `source:` and a `target:` line, so the scan is three lines per item and
// stops when the next item begins. A row missing either half is skipped, and
// the equality check then reports the mount as one the manifest does not
// declare.
// A compose scalar may be written quoted, so the value it declares can carry a
// space or a `#`. The scan reads the scalar's content either way.
function unquote(value) {
  if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1).replaceAll("''", "'");
  }
  if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
    return value.slice(1, -1);
  }
  return value;
}

export function parse_mounts(file) {
  const rows = [];
  let pending = null;
  for (const line of read_lines(file)) {
    if (/^\s*-\s*type:\s*bind\s*$/.test(line)) {
      pending = {};
      continue;
    }
    if (pending === null) continue;
    const source = /^\s*source:\s*(.+?)\s*$/.exec(line);
    if (source) {
      pending.source = unquote(source[1]);
      continue;
    }
    const target = /^\s*target:\s*(.+?)\s*$/.exec(line);
    if (target) {
      pending.target = unquote(target[1]);
      rows.push(pending);
      pending = null;
    }
  }
  return rows.filter((row) => row.source && row.target);
}

function read_lines(file) {
  try {
    return readFileSync(file, "utf8").split("\n");
  } catch {
    return [];
  }
}

// load_manifest ROOT -- the parsed manifest, or undefined when it is absent or
// does not parse. The caller turns undefined into a finding.
// load_manifest_text TEXT -- the manifest parsed from its text, so a caller that
// already holds the bytes (a snapshot, a fixture) calls the same parse.
export function load_manifest_text(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function load_manifest(root) {
  try {
    return load_manifest_text(readFileSync(join(root, MANIFEST_REL), "utf8"));
  } catch {
    return undefined;
  }
}

// manifest_rows MANIFEST NAME -- the rows of one layer, always an array, with
// a `providers` row expanded into one row per provider. Every consumer
// downstream reads `provider` as a string; none sees the array form.
export function manifest_rows(manifest, name) {
  const rows = manifest && manifest[name];
  if (!Array.isArray(rows)) return [];
  const out = [];
  for (const row of rows) {
    if (!Array.isArray(row.providers)) {
      out.push(row);
      continue;
    }
    const { providers, ...rest } = row;
    for (const provider of providers) {
      out.push({ ...rest, provider });
    }
  }
  return out;
}

// source_roots ROOT KIND -- the repository directories whose payload seeds a
// cell whose runtime path is that kind's root, deduplicated. `kind` is the
// folder name the loader scans, `skills` or `prompts`. A gate that resolves an
// instruction by name reads its subjects here, so a new root is declared once.
export function source_roots(root, kind) {
  const manifest = load_manifest(root) || {};
  const suffix = "/" + kind + "/";
  const out = [];
  for (const cell of manifest_rows(manifest, "cells")) {
    if (typeof cell.runtime_path !== "string" || !cell.runtime_path.endsWith(suffix)) continue;
    const sources = Array.isArray(cell.sources) ? cell.sources : [];
    for (const source of sources) out.push(String(source).replace(/\/+$/, ""));
  }
  return [...new Set(out)];
}

// home_of MANIFEST PROVIDER -- the provider's `$AGENT_HOME` value, or empty.
export function home_of(manifest, provider) {
  const row = manifest_rows(manifest, "env").find(
    (entry) => entry.provider === provider && entry.name === "AGENT_HOME",
  );
  return row ? row.value : "";
}

// resolve_home MANIFEST PROVIDER REF -- a provision row's `home` reference
// resolved to an absolute path. `$AGENT_HOME/` becomes the provider's home with
// a trailing slash, so a file beneath the template keeps the same suffix.
export function resolve_home(manifest, provider, ref) {
  const home = home_of(manifest, provider);
  if (!home) return "";
  const suffix = ref.replace(/^\$AGENT_HOME/, "");
  return home + suffix;
}

// pairs ROOT -- every repository-directory to image-directory pair a consumer
// may need, as { layer, provider, source, destination }. The `image` layer is
// the `COPY` destinations; the `provision` layer is the entrypoint's copy of
// the config template into the provider home.
export function pairs(root) {
  return pairs_of(load_manifest(root));
}

// pairs_of MANIFEST -- the pairs a manifest declares, with no root to read.
export function pairs_of(manifest) {
  if (!manifest) return [];
  const out = [];
  for (const row of manifest_rows(manifest, "image")) {
    out.push({
      layer: "image",
      provider: row.provider,
      source: row.source,
      destination: row.destination,
    });
  }
  for (const row of manifest_rows(manifest, "provision")) {
    const destination = resolve_home(manifest, row.provider, row.home);
    if (destination) {
      out.push({
        layer: "provision",
        provider: row.provider,
        source: row.source,
        destination,
      });
    }
  }
  return out;
}

// copy_destinations ROOT -- the `image` layer rows, keyed for the check that
// asks what destination a source directory has in each provider's image.
export function copy_destinations(root, source) {
  return pairs(root)
    .filter((row) => row.layer === "image" && row.source === source)
    .map((row) => row.destination);
}

// prefix_of PATH -- the manifest writes a directory source with a trailing slash
// and a single-file source without one, and both kinds are prefixes of a
// repository path. A directory keeps its slash, so a sibling name is not a
// partial match; a file prefix keeps none.
function prefix_of(path) {
  const value = String(path);
  return value.endsWith("/") ? value : value;
}

// placements ROOT -- every runtime location a reader may hold, as
// { via, provider, source, root }. One row per destination, because a source
// with two destinations gives its files two readers and neither stands for the
// other. `via` is `image`, `provision`, `cell` or `worktree`; `source` is the
// repository prefix; `root` is the runtime prefix a reader holds. The `worktree`
// placement carries an empty source, because it holds every file no other
// placement claims.
export function placements(root) {
  return placements_of_manifest(load_manifest(root), normalize_dir(root));
}

// placements_of_manifest MANIFEST TREE -- the placements a manifest declares,
// with the working-tree path a caller already holds. A snapshot reaches the
// same placements without reading the manifest from disk.
export function placements_of_manifest(manifest, tree) {
  if (!manifest) return [];
  const out = [];
  const seen = new Set();
  const add = (row) => {
    const key = row.source + "\t" + row.root;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(row);
  };
  for (const row of pairs_of(manifest)) {
    add({
      via: row.layer,
      provider: row.provider,
      source: prefix_of(row.source),
      root: prefix_of(row.destination),
    });
  }
  for (const cell of manifest_rows(manifest, "cells")) {
    const runtime = cell.runtime_path;
    const sources = Array.isArray(cell.sources) ? cell.sources : [];
    if (typeof runtime !== "string" || runtime === "none" || sources.length === 0) continue;
    // A cell names its runtime path in the provider's home reference, which
    // every reader resolves the same way the entrypoint does.
    const resolved = runtime.startsWith("$AGENT_HOME")
      ? resolve_home(manifest, cell.provider, runtime)
      : runtime;
    if (!resolved) continue;
    for (const source of sources) {
      add({ via: "cell", provider: cell.provider || "", source: prefix_of(String(source)), root: prefix_of(resolved) });
    }
  }
  add({ via: "worktree", provider: "", source: "", root: tree });
  return out;
}

// readers ROOT -- the sessions that can open a file, each with the roots it
// holds and the repository source behind each root, as
// { id, via, provider, roots: [{ root, source }] }. One reader per provider's
// container session, because the image's destinations, the seeded home and the
// mounts are all held by the same session, and one for the working tree. A
// cell whose runtime path sits inside the repository belongs to the working
// tree alone, because that path is the project's rather than the image's.
export function readers(root) {
  return readers_of_manifest(load_manifest(root), normalize_dir(root));
}

// readers_of_manifest MANIFEST TREE -- the sessions that can open a file, from a
// manifest and the working-tree path a caller already holds.
export function readers_of_manifest(manifest, tree) {
  const by = new Map();
  const add = (id, via, provider, row) => {
    if (!by.has(id)) by.set(id, { id, via, provider, roots: [] });
    const reader = by.get(id);
    if (reader.roots.some((held) => held.root === row.root)) return;
    reader.roots.push({ root: row.root, source: row.source });
  };
  for (const row of placements_of_manifest(manifest, tree)) {
    if (row.via === "worktree") continue;
    const inside = row.root.startsWith(tree);
    if (inside) {
      add("worktree", "worktree", "", { root: tree, source: "" });
      continue;
    }
    add(`container:${row.provider}`, "container", row.provider, row);
  }
  add("worktree", "worktree", "", { root: tree, source: "" });
  return [...by.values()];
}

// context_of_file MANIFEST TREE FILE -- the contexts a repository file is read
// in, from a manifest and the working-tree path a caller already holds. This is
// the derivation `context_of` delegates to; a snapshot calls this directly.
export function context_of_file(manifest, tree, file) {
  const rel = String(file).replace(/^\.\//, "");
  const all = readers_of_manifest(manifest, tree);
  const out = [];
  const seen = new Set();
  for (const row of placements_of_manifest(manifest, tree)) {
    if (row.via === "worktree" || row.source === "" || !rel.startsWith(row.source)) continue;
    const at = row.root + rel.slice(row.source.length);
    const id = row.root.startsWith(tree) ? "worktree" : `container:${row.provider}`;
    const reader = all.find((entry) => entry.id === id);
    if (!reader || seen.has(at)) continue;
    seen.add(at);
    out.push({ id, via: reader.via, provider: reader.provider, roots: reader.roots, file: at });
  }
  if (out.length > 0) return out;
  const worktree = all.find((entry) => entry.via === "worktree");
  if (!worktree) return [];
  return [{ id: worktree.id, via: worktree.via, provider: worktree.provider, roots: worktree.roots, file: worktree.roots[0].root + rel }];
}

// context_of ROOT FILE -- the contexts a repository file is read in, as
// { id, via, provider, roots, file }: one context per place the file lands, so a
// source with two destinations yields two, and each carries the roots its own
// session holds. A file no delivery placement holds is read from the working
// tree, which is the last reader. Two placements that land the file at one path
// are one reader, so they collapse.
export function context_of(root, file) {
  return context_of_file(load_manifest(root), normalize_dir(root), file);
}

// session_paths MANIFEST -- the paths a session reads whatever surface it is
// reading from, in declaration order. They describe the environment rather than
// a surface, so no cell restates them and the two AGENTS.md layer tables
// partition them.
export function session_paths(manifest) {
  return manifest_rows(manifest, "session").map((row) => row.path);
}

// check_cell_keys WHERE CELL FINDINGS -- a cell declares the keys the
// declaration carries. An unrecognised key is a finding rather than ignored
// data: a row nothing reads is a decision written where nothing enforces it,
// and the retired `reachable` list is the case this exists for.
const CELL_KEYS = ["sources", "runtime_path", "loader", "provider"];

function check_cell_keys(where, cell, findings) {
  for (const key of Object.keys(cell)) {
    if (!CELL_KEYS.includes(key)) {
      findings.push(`${where}: declares '${key}', which a cell does not carry (${CELL_KEYS.join(", ")})`);
    }
  }
}

// check_cells ROOT MANIFEST PROVIDERS FINDINGS -- the declared instruction
// surfaces checked against the artefacts and against the rules each carries.
// A cell's folder set is derived from the `image` and `provision` rows, so a
// `COPY` line added to an instruction root with no cell is a finding rather
// than an undeclared surface. `runtime_path: none` means no image carries the
// surface, and such a cell may name no image path at all: a surface that
// travels with a project must not assume the container it is read in. A runtime
// path inside a `session` row is read from the project tree, and the provider's
// settings record must name it.
function check_cells(root, manifest, providers, findings) {
  const cells = manifest_rows(manifest, "cells");
  const images = manifest_rows(manifest, "image");
  const provisions = manifest_rows(manifest, "provision");
  const session = session_paths(manifest);
  const root_keys = settings_root_keys(root);
  const roots = root_keys === null ? null : SETTINGS_ROOTS.flatMap((key) => root_keys[key]);

  if (cells.length === 0) {
    findings.push("cells: the manifest declares no instruction surface");
    return;
  }
  if (roots === null) {
    findings.push(`${SETTINGS_REL}: missing or does not parse; cannot check a prompt or skill root`);
  }

  const claimed_sources = new Map();
  const claimed_paths = new Map();
  for (const [index, cell] of cells.entries()) {
    const where = `cells[${index}]`;
    if (!Array.isArray(cell.sources) || cell.sources.length === 0) {
      findings.push(`${where}: declares no source folder`);
      continue;
    }
    for (const source of cell.sources) {
      if (!source.endsWith("/")) {
        findings.push(`${where}: source '${source}' has no trailing slash`);
      }
      if (!existsSync(join(root, source))) {
        findings.push(`${where}: source '${source}' does not exist in the tree`);
      }
      if (claimed_sources.has(source)) {
        findings.push(`${where}: source '${source}' is already declared by cells[${claimed_sources.get(source)}]`);
      } else {
        claimed_sources.set(source, index);
      }
    }
    if (cell.runtime_path !== "none") {
      if (claimed_paths.has(cell.runtime_path)) {
        findings.push(`${where}: runtime path '${cell.runtime_path}' is already declared by cells[${claimed_paths.get(cell.runtime_path)}]`);
      } else {
        claimed_paths.set(cell.runtime_path, index);
      }
    }
    if (typeof cell.loader !== "string" || cell.loader.trim() === "") {
      findings.push(`${where}: declares no loader`);
    }
    if (cell.provider !== undefined && !providers.includes(cell.provider)) {
      findings.push(`${where}: names provider '${cell.provider}', which carries no dockerfile`);
    }
    check_cell_keys(where, cell, findings);
    check_scoping(where, cell, providers, findings);
    check_surface(where, cell, images, provisions, roots, root, session, findings);
  }

  // Every destination in the agent tree is a declared surface or the template
  // the entrypoint seeds the agent home from. Anything else ships with nobody
  // declaring what loads it.
  const declared = new Set(
    cells.map((cell) => normalize_dir(cell.runtime_path)).filter((path) => path.startsWith(INSTRUCTION_TREE)),
  );
  for (const row of images) {
    const destination = normalize_dir(row.destination);
    if (!destination.startsWith(INSTRUCTION_TREE)) continue;
    if (declared.has(destination)) continue;
    if (provisions.some((entry) => normalize_dir(entry.template) === destination)) continue;
    findings.push(
      `image: ${row.provider} sends '${row.source}' to '${row.destination}', which no cell declares and no provision row seeds from`,
    );
  }

  // One source, one destination. A folder the images send to two places has no
  // single runtime path, so no cell can declare it, and the surface would
  // differ by provider with only the loader prose recording that.
  const by_source = new Map();
  for (const row of images) {
    const key = normalize_dir(row.source);
    if (!by_source.has(key)) by_source.set(key, new Set());
    by_source.get(key).add(normalize_dir(row.destination));
  }
  for (const [source, destinations] of by_source) {
    if (destinations.size > 1) {
      findings.push(
        `image: '${source}' lands at ${[...destinations].sort().join(', ')}; one source has one runtime path`,
      );
    }
  }

  check_names(root, manifest, root_keys, findings);
}

// image_source ROOT IMAGE_PATH -- the repository source that populates an image
// path, or undefined when no \`image\` row does. The longest matching destination
// wins, so a subdirectory resolves to the row that carries it rather than to the
// row above it.
export function image_source(root, imagePath) {
  let best;
  for (const row of pairs(root)) {
    if (row.layer !== "image") continue;
    if (!imagePath.startsWith(row.destination)) continue;
    if (best === undefined || row.destination.length > best.destination.length) best = row;
  }
  if (best === undefined) return undefined;
  return join(root, best.source, imagePath.slice(best.destination.length));
}

// check_scoping WHERE CELL PROVIDERS FINDINGS -- the two rules a cell's own row
// carries. A surface no image carries names no image path. A surface that
// belongs to no single provider names none.
function check_scoping(where, cell, providers, findings) {
  if (cell.runtime_path === "none") {
    for (const value of strings_of(cell)) {
      if (/\/opt\/|\$AGENT_HOME/.test(value)) {
        findings.push(`${where}: a surface no image carries names the image path in '${value}'`);
      }
    }
  }
  if (cell.provider === undefined && typeof cell.loader === "string") {
    for (const provider of providers) {
      if (new RegExp(`\\b${provider}\\b`, "i").test(cell.loader)) {
        findings.push(`${where}: a surface that belongs to no provider names '${provider}' in its loader`);
      }
    }
  }
}

// check_surface WHERE CELL IMAGES PROVISIONS ROOTS ROOT SESSION FINDINGS -- the
// cell's runtime path against the artefacts that implement it. The folder set is
// derived rather than trusted: an `/opt` path is a `COPY` destination, a
// `$AGENT_HOME` path is the provision template with the home prefix removed,
// and `none` is a folder no `COPY` line sends anywhere, directly or inside a
// copied tree. An `/opt` path is also a prompt or skill root in the provider's
// settings record, because a path the image carries and the agent cannot load
// is the failure this check exists for. A path inside a `session` row is read
// from the project tree, so no `COPY` line sends it and the provider whose
// launch command names it must carry it there.
function check_surface(where, cell, images, provisions, roots, root, session, findings) {
  const runtime = cell.runtime_path;
  const declared = cell.sources.map(normalize_dir);

  if (runtime === "none") {
    check_no_copy(where, runtime, declared, images, findings);
    return;
  }

  if (runtime.startsWith("/opt/")) {
    const derived = images.filter((row) => normalize_dir(row.destination) === normalize_dir(runtime)).map((row) => normalize_dir(row.source));
    compare_sources(where, declared, derived, findings);
    if (roots !== null && !roots.includes(runtime.replace(/\/+$/, ""))) {
      findings.push(`${where}: runtime path '${runtime}' is not a root in ${SETTINGS_REL}`);
    }
    return;
  }

  if (runtime.startsWith("$AGENT_HOME/")) {
    const provision = provisions.find((row) => runtime.startsWith(row.home));
    if (!provision) {
      findings.push(`${where}: runtime path '${runtime}' sits in no provision row's home`);
      return;
    }
    const remainder = runtime.slice(provision.home.length);
    compare_sources(where, declared, [normalize_dir(provision.source) + remainder], findings);
    return;
  }

  const session_path = session.find((path) => normalize_dir(runtime).startsWith(normalize_dir(path)));
  if (session_path) {
    check_project_surface(where, cell, declared, images, root, findings);
    return;
  }

  findings.push(`${where}: runtime path '${runtime}' is neither an /opt path, a $AGENT_HOME path, a session path, nor 'none'`);
}

// check_no_copy WHERE KIND DECLARED IMAGES FINDINGS -- no `COPY` line may send a
// declared source into an image, directly or as part of a copied tree. A
// surface that travels with the project is read from where the project is, and
// a `none` surface ships nowhere at all, so either way an image copying it
// would be a second copy with no owner. KIND names the runtime path the cell
// declares, for the finding's text.
function check_no_copy(where, kind, declared, images, findings) {
  for (const source of declared) {
    const copied = images.find((row) => normalize_dir(row.source) === source);
    const inside = images.find((row) => source.startsWith(normalize_dir(row.source)));
    if (copied) {
      findings.push(`${where}: runtime path '${kind}' while ${copied.provider} copies '${source}' to '${copied.destination}'`);
    } else if (inside) {
      findings.push(`${where}: runtime path '${kind}' while ${inside.provider} copies '${inside.source}', which contains '${source}'`);
    }
  }
}

// check_project_surface WHERE CELL DECLARED IMAGES ROOT FINDINGS -- a surface
// read from the project tree the session mounts. No image row may send its
// source anywhere, and the provider's settings record must name the path in its
// `prompts` key: a root the record does not name is declared and never loaded,
// and nothing reports the loss. A path the record does not name is also skipped
// silently when it is absent, which is why the record is the carrier rather
// than a launch flag that reports every project without the folder.
function check_project_surface(where, cell, declared, images, root, findings) {
  const runtime = cell.runtime_path;
  check_no_copy(where, "the project tree", declared, images, findings);

  if (cell.provider === undefined) {
    findings.push(`${where}: runtime path '${runtime}' is in the project tree, but the cell names no provider whose settings record reads it`);
    return;
  }

  const keys = settings_root_keys(root);
  if (keys === null) {
    // A missing record is reported once, by check_cells, so it is not restated
    // here as a cell that the record does not name.
    return;
  }
  if (!keys.prompts.includes(strip_dir(runtime))) {
    findings.push(`${where}: ${SETTINGS_REL} names no '${strip_dir(runtime)}' in its prompts key, so nothing loads '${runtime}'`);
  }
}

// compare_sources WHERE DECLARED DERIVED FINDINGS -- the two sets, each
// direction named, because which side to fix is the whole finding.
function compare_sources(where, declared, derived, findings) {
  for (const source of declared) {
    if (!derived.includes(source)) {
      findings.push(`${where}: declares source '${source}', which no image row sends to this runtime path`);
    }
  }
  for (const source of derived) {
    if (!declared.includes(source)) {
      findings.push(`${where}: the image sends '${source}' to this runtime path, which the cell does not declare`);
    }
  }
}

// strings_of VALUE -- every string inside a cell row, so a rule about what a
// row may name reads the whole row rather than one field.
function strings_of(value) {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings_of);
  if (value && typeof value === "object") return Object.values(value).flatMap(strings_of);
  return [];
}

// settings_root_keys ROOT -- the prompt and skill roots the provider's settings
// enables, by key, or null when the record is absent or does not parse. A root
// is enabled either by the key's own list or by a package entry whose
// conventional subdirectory it is: that is how a module's payload reaches the
// settings without the settings naming each of its folders. A missing record is
// a finding, not an empty list, so it never reads as agreement.
export function settings_root_keys(root) {
  let settings;
  try {
    settings = JSON.parse(readFileSync(join(root, SETTINGS_REL), "utf8"));
  } catch {
    return null;
  }
  const packages = (Array.isArray(settings.packages) ? settings.packages : [])
    .filter((entry) => typeof entry === "string" && entry.startsWith("/"))
    .map(strip_dir);
  const out = {};
  for (const key of SETTINGS_ROOTS) {
    const named = (Array.isArray(settings[key]) ? settings[key] : []).map(strip_dir);
    const conventional = packages.map((entry) => entry + "/" + key);
    out[key] = [...new Set([...named, ...conventional])];
  }
  return out;
}

// strip_dir PATH -- a root as the settings record writes it, with no trailing
// slash, which is the form a cell's runtime path is compared against.
function strip_dir(path) {
  return path.replace(/\/+$/, "");
}

// settings_roots ROOT -- the same roots as one list, which is what a cell is
// checked against.
function settings_roots(root) {
  const keys = settings_root_keys(root);
  return keys === null ? null : SETTINGS_ROOTS.flatMap((key) => keys[key]);
}

// entry_names DIR KIND -- the names a root holds. A prompt is a Markdown file
// and a skill is a directory holding `SKILL.md`, read from the source folder the
// image copies, so the check sees what the loader will see.
function entry_names(dir, kind) {
  const names = [];
  const walk = (current) => {
    let entries;
    try {
      entries = readdirSync(current);
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = join(current, entry);
      let stat;
      try {
        stat = statSync(full);
      } catch {
        continue;
      }
      if (stat.isDirectory()) {
        if (kind === "skills" && existsSync(join(full, "SKILL.md"))) names.push(entry);
        walk(full);
      } else if (kind === "prompts" && entry.endsWith(".md")) {
        names.push(entry);
      }
    }
  };
  walk(dir);
  return names;
}

// check_names ROOT MANIFEST KEYS FINDINGS -- no two roots under one settings key
// may hold the same name. The loader resolves one of the two and ignores the
// other, and nothing reports the loser. A module enabled beside the harness
// payload is where that happens, and the failure carries no signal of its own.
function check_names(root, manifest, keys, findings) {
  if (keys === null) return;
  const cells = manifest_rows(manifest, "cells");
  for (const key of SETTINGS_ROOTS) {
    const seen = new Map();
    for (const runtime of keys[key]) {
      const cell = cells.find((row) => normalize_dir(row.runtime_path) === normalize_dir(runtime));
      if (!cell) continue;
      for (const source of cell.sources) {
        for (const name of entry_names(join(root, source), key)) {
          if (seen.has(name)) {
            findings.push(
              `${key}: '${name}' is held by '${seen.get(name)}' and by '${cell.runtime_path}'; one shadows the other`,
            );
          } else {
            seen.set(name, cell.runtime_path);
          }
        }
      }
    }
  }
}

// check_build_rows MANIFEST ROOT FINDINGS -- a `build` row names a source the
// tree carries. The layer declares what the build reads and no image copies, so
// a row pointing at nothing would own a context path that does not exist.
function check_build_rows(manifest, root, findings) {
  const rows = Array.isArray(manifest?.build) ? manifest.build : [];
  for (const [index, row] of rows.entries()) {
    const source = String(row.source || "");
    if (!source) {
      findings.push(`build[${index}]: carries no source`);
    } else if (!existsSync(join(root, source))) {
      findings.push(`build[${index}]: source '${source}' is not in the tree`);
    }
  }
}

// check_row_forms MANIFEST PROVIDERS FINDINGS -- a provider row of the `image`,
// `env` or `provision` layer names its providers with one `provider` key or one
// `providers` list, never both and never neither, and every name is a provider
// whose dockerfile the tree carries.
function check_row_forms(manifest, providers, findings) {
  for (const layer of ["image", "env", "provision"]) {
    const rows = manifest && Array.isArray(manifest[layer]) ? manifest[layer] : [];
    for (const [index, row] of rows.entries()) {
      const where = `${layer}[${index}]`;
      const has_provider = typeof row.provider === "string" && row.provider !== "";
      const has_providers = Array.isArray(row.providers) && row.providers.length > 0;
      if (has_provider && has_providers) {
        findings.push(`${where}: carries both 'provider' and 'providers'; a row names one or the other`);
      } else if (!has_provider && !has_providers) {
        findings.push(`${where}: carries neither 'provider' nor 'providers'; a row names one or the other`);
      }
      const names = has_providers ? row.providers : has_provider ? [row.provider] : [];
      for (const name of names) {
        if (!providers.includes(name)) {
          findings.push(`${where}: names provider '${name}', which carries no dockerfile`);
        }
      }
    }
  }
}

// check ROOT -- findings against the provider dockerfiles. The manifest and the
// `COPY` and `ENV` lines must hold the same set in both directions: a row no
// line carries is a finding, and a line no row carries is a finding.
export function check(root) {
  const findings = [];
  const manifest = load_manifest(root);
  if (!manifest) {
    return [`${MANIFEST_REL}: missing or does not parse`];
  }

  const providers = provider_names(root);
  if (providers.length === 0) {
    return [`${PROVIDERS_REL}: no provider dockerfile to check the manifest against`];
  }

  check_row_forms(manifest, providers, findings);
  check_build_rows(manifest, root, findings);

  const copies = [];
  const envs = [];
  for (const provider of providers) {
    const file = dockerfile_path(root, provider);
    for (const row of parse_copies(file)) copies.push({ provider, ...row });
    for (const row of parse_envs(file)) envs.push({ provider, ...row });
  }

  // A provider the manifest does not mention at all would otherwise pass, with
  // every one of its lines reported as an unlisted row.
  for (const provider of providers) {
    const named = [...manifest_rows(manifest, "image"), ...manifest_rows(manifest, "env")]
      .some((row) => row.provider === provider);
    if (!named) findings.push(`${PROVIDERS_REL}/${provider}: no manifest row names this provider`);
  }

  findings.push(...compare("image", manifest_rows(manifest, "image"), copies, copy_key));
  findings.push(...compare("env", manifest_rows(manifest, "env"), envs, env_key));

  const mounts = [];
  for (const provider of providers) {
    for (const row of parse_mounts(compose_path(root, provider))) {
      mounts.push({ provider, ...row });
    }
  }
  findings.push(
    ...compare("mounts", manifest_rows(manifest, "mounts"), mounts, mount_key, {
      derives: "the compose overlay",
      file_of: (row) => `${PROVIDERS_REL}/${row.provider}/docker-compose.${row.provider}.yml`,
    }),
  );

  const entrypoint = read_lines(join(root, ENTRYPOINT_REL))
    .find((line) => /^PROVISION_TEMPLATE=/.test(line));
  const template = entrypoint ? entrypoint.slice("PROVISION_TEMPLATE=".length).replace(/^"|"$/g, "") : "";

  for (const row of manifest_rows(manifest, "provision")) {
    const image = manifest_rows(manifest, "image").find(
      (entry) => entry.provider === row.provider && entry.source === row.source,
    );
    if (!image) {
      findings.push(`provision: ${row.provider} declares source '${row.source}', which no image row carries`);
    } else if (image.destination !== row.template) {
      findings.push(
        `provision: ${row.provider} names template '${row.template}', the image row sends '${row.source}' to '${image.destination}'`,
      );
    }
    if (!home_of(manifest, row.provider)) {
      findings.push(`provision: ${row.provider} names no AGENT_HOME env row, so '${row.home}' resolves to nothing`);
    }
    if (template && normalize_dir(template) !== normalize_dir(row.template)) {
      findings.push(
        `${ENTRYPOINT_REL}: PROVISION_TEMPLATE reads '${template}', the manifest names '${row.template}'`,
      );
    }
  }

  if (!template) findings.push(`${ENTRYPOINT_REL}: no PROVISION_TEMPLATE line`);

  check_cells(root, manifest, providers, findings);

  return findings;
}

// normalize_dir PATH -- a directory path with exactly one trailing slash, so a
// declaration and a `COPY` line that differ only in the slash compare equal.
function normalize_dir(path) {
  return path.replace(/\/+$/, "") + "/";
}

function copy_key(row) {
  return `${row.provider}\t${row.source}\t${row.destination}`;
}

function env_key(row) {
  return `${row.provider}\t${row.name}\t${row.value}`;
}

function mount_key(row) {
  return `${row.provider}\t${row.source}\t${row.target}`;
}

// compare LAYER DECLARED DERIVED KEY [OPTIONS] -- the two sets against each
// other, with the direction named, so a reader knows which side to fix.
// OPTIONS.derives names the artefact the derived rows come from, and
// OPTIONS.file_of names the file a particular row came from, since a layer's
// rows do not all come from one file.
function compare(
  layer,
  declared,
  derived,
  key,
  {
    derives = "the provider dockerfiles",
    file_of = (row) => `${PROVIDERS_REL}/${row.provider}/${DOCKERFILE_NAME}`,
  } = {},
) {
  const findings = [];
  const declared_keys = new Set(declared.map(key));
  const derived_keys = new Set(derived.map(key));

  for (const row of declared) {
    if (!derived_keys.has(key(row))) {
      findings.push(`${layer}: the manifest declares '${key(row)}', which is absent from ${derives}`);
    }
  }
  for (const row of derived) {
    if (!declared_keys.has(key(row))) {
      findings.push(`${layer}: ${file_of(row)} carries '${key(row)}', which the manifest does not declare`);
    }
  }
  return findings;
}

// LAYERS -- the four skill layers, highest precedence first: the order pi's
// package manager resolves, project auto-discovery, then user auto-discovery,
// then package resources. The two package roots are one rank, the agent root
// before the module root.
export const LAYERS = [
  {
    name: "project",
    source: ".agents/skills",
    shipped: false,
  },
  {
    name: "provider",
    source: "src/reasoning/agent-runtime/pi/config/agent/skills",
    shipped: true,
  },
  {
    name: "agent-sandbox",
    source: "src/reasoning/agent/skills",
    shipped: true,
  },
  {
    name: "workflow",
    source: "workflow/coding-agent/skills",
    shipped: true,
  },
];

// layerRoots ROOT -- the manifest's declaration of where each layer's payload
// lives, in the image and in the session's provider home, in one pass. A row
// that reaches a layer yields that layer's root and travels with it, so a caller
// can name the row that decided it. A layer no image row reaches, two rows that
// reach one layer, a provision row with no resolvable home and two provision
// rows that reach one layer are each a finding here, because the alternative is
// a graph that gets quieter as its declaration gets worse.
export function layerRoots(root) {
  return layerRootsOf(load_manifest(root));
}

// layerRootsOf MANIFEST -- the layer roots a manifest declares, with no root to
// read. A snapshot reaches the same value without reading the manifest again.
export function layerRootsOf(manifest) {
  const image = new Map();
  const host = new Map();
  const findings = [];
  if (!manifest) {
    findings.push(`root: ${MANIFEST_REL}: missing or does not parse`);
    return { image, host, agentHome: "", findings };
  }
  if (manifest_rows(manifest, "provision").length === 0) {
    findings.push("root: the manifest declares no provision row, so no provider home is seeded");
  }
  const reaches = (rowSource, layerSource) =>
    layerSource === rowSource || layerSource.startsWith(`${rowSource}/`);
  const remainder = (rowSource, layerSource) => layerSource.slice(rowSource.length).replace(/^\/+/, "");

  for (const layer of LAYERS) {
    const source = strip_slash(layer.source);
    const rows = manifest_rows(manifest, "image").filter(
      (row) => typeof row.source === "string" && reaches(strip_slash(row.source), source),
    );
    if (rows.length > 1) {
      findings.push(`root: ${rows.length} image rows reach ${layer.name} (${rows.map((row) => row.provider).join(", ")})`);
    }
    if (rows.length === 0) {
      if (layer.shipped) findings.push(`root: ${layer.name} has no image row in the container manifest`);
    } else {
      const row = rows[0];
      image.set(layer.name, {
        path: strip_slash(join(row.destination, remainder(strip_slash(row.source), source))),
        row,
      });
    }

    for (const row of manifest_rows(manifest, "provision")) {
      if (typeof row.source !== "string" || !reaches(strip_slash(row.source), source)) continue;
      const destination = resolve_home(manifest, row.provider, row.home);
      if (!destination) {
        findings.push(`root: the provision row for ${row.provider} names no resolvable home`);
        continue;
      }
      if (host.has(layer.name)) {
        findings.push(`root: more than one provision row reaches ${layer.name}`);
        continue;
      }
      host.set(layer.name, {
        path: strip_slash(join(destination, remainder(strip_slash(row.source), source))),
        row,
      });
    }
  }

  const hostRow = [...host.values()][0]?.row;
  return { image, host, agentHome: hostRow ? home_of(manifest, hostRow.provider) : "", findings };
}

function strip_slash(path) {
  return String(path).replace(/\/+$/, "");
}

// report ROOT -- the instruction surface as declared, one line per fact, in
// the manifest's own order. Nothing here reads the environment, the clock or a
// host path, so two runs over one manifest print the same bytes: that equality
// is what the row this command closes is accepted on. A consumer that needs one
// layer greps the tag rather than running a second command.
export function report(root) {
  const manifest = load_manifest(root);
  if (!manifest) return [];
  const lines = [];
  for (const row of manifest_rows(manifest, "session")) {
    lines.push(["session", row.path].join("\t"));
  }
  for (const [index, cell] of manifest_rows(manifest, "cells").entries()) {
    lines.push(["cell", String(index), (cell.sources || []).join(","), cell.runtime_path].join("\t"));
  }
  for (const row of manifest_rows(manifest, "mounts")) {
    lines.push(["mount", row.provider, row.source, row.target].join("\t"));
  }
  for (const row of pairs(root)) {
    lines.push([row.layer, row.provider, row.source, row.destination].join("\t"));
  }
  for (const row of manifest_rows(manifest, "env")) {
    lines.push(["env", row.provider, row.name, row.value].join("\t"));
  }
  return lines;
}

function parse_args(argv) {
  const args = { command: "", root: process.cwd() };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--root") {
      args.root = argv[i + 1];
      i += 1;
    } else if (!args.command) {
      args.command = argv[i];
    }
  }
  return args;
}

function main(argv) {
  const args = parse_args(argv);
  if (args.command === "pairs") {
    for (const row of pairs(args.root)) {
      process.stdout.write(`${row.layer}\t${row.provider}\t${row.source}\t${row.destination}\n`);
    }
    return 0;
  }
  if (args.command === "session") {
    const paths = session_paths(load_manifest(args.root) || {});
    for (const path of paths) process.stdout.write(`${path}\n`);
    return paths.length === 0 ? 1 : 0;
  }
  if (args.command === "roots") {
    const kind = argv[argv.indexOf("--kind") + 1];
    if (kind !== "skills" && kind !== "prompts") {
      process.stderr.write("roots needs --kind skills|prompts\n");
      return 2;
    }
    const dirs = source_roots(args.root, kind);
    for (const dir of dirs) process.stdout.write(`${dir}\n`);
    return dirs.length === 0 ? 1 : 0;
  }
  if (args.command === "report") {
    const lines = report(args.root);
    for (const line of lines) process.stdout.write(`${line}\n`);
    return lines.length === 0 ? 1 : 0;
  }
  if (args.command === "check") {
    const findings = check(args.root);
    for (const finding of findings) process.stdout.write(`${finding}\n`);
    return findings.length === 0 ? 0 : 1;
  }
  process.stderr.write(
    "usage: container-interface.mjs pairs|session|roots|report|check [--root DIR] [--kind skills|prompts]\n",
  );
  return 2;
}

if (process.argv[1] && process.argv[1].endsWith("container-interface.mjs")) {
  process.exit(main(process.argv.slice(2)));
}
