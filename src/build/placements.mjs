import { manifest_rows, normalize_dir, pairs_of, resolve_home } from "./container-interface.mjs";

export function placements_of_manifest(manifest, project_root) {
  if (!manifest) return [];
  const root = normalize_dir(project_root);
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
      source: String(row.source),
      root: String(row.destination),
    });
  }
  for (const cell of manifest_rows(manifest, "cells")) {
    const runtime = cell.runtime_path;
    const sources = Array.isArray(cell.sources) ? cell.sources : [];
    if (typeof runtime !== "string" || runtime === "none" || sources.length === 0) continue;
    const resolved = runtime.startsWith("$AGENT_HOME")
      ? resolve_home(manifest, cell.provider, runtime)
      : runtime;
    if (!resolved) continue;
    for (const source of sources) {
      add({ via: "cell", provider: cell.provider || "", source: String(source), root: String(resolved) });
    }
  }
  add({ via: "worktree", provider: "", source: "", root });
  return out;
}

function reader_id_of(row, project_root) {
  return row.root.startsWith(project_root) ? "worktree" : `container:${row.provider}`;
}

function worktree_reader(project_root) {
  return { root: project_root, source: "" };
}

export function readers_of_placements(placements, project_root) {
  const root = normalize_dir(project_root);
  const by = new Map();
  const add = (id, via, provider, row) => {
    if (!by.has(id)) by.set(id, { id, via, provider, roots: [] });
    const reader = by.get(id);
    if (reader.roots.some((held) => held.root === row.root)) return;
    reader.roots.push({ root: row.root, source: row.source });
  };
  add("worktree", "worktree", "", worktree_reader(root));
  for (const row of placements) {
    if (row.via === "worktree" || reader_id_of(row, root) === "worktree") continue;
    add(reader_id_of(row, root), "container", row.provider, row);
  }
  return [...by.values()];
}

export function context_of_file(placements, project_root, file, all) {
  const root = normalize_dir(project_root);
  if (all === undefined) all = readers_of_placements(placements, root);
  const rel = String(file).replace(/^\.\//, "");
  const out = [];
  const seen = new Set();
  for (const row of placements) {
    if (row.via === "worktree" || row.source === "" || !rel.startsWith(row.source)) continue;
    const at = row.root + rel.slice(row.source.length);
    const id = reader_id_of(row, root);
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
