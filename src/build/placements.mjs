import { load_manifest, manifest_rows, pairs_of, resolve_home } from "./container-interface.mjs";

function normalize_dir(path) {
  return path.replace(/\/+$/, "") + "/";
}

function prefix_of(path) {
  return String(path).endsWith("/") ? String(path) : String(path);
}

export function placements(root) {
  return placements_of_manifest(load_manifest(root), normalize_dir(root));
}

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

export function readers(root) {
  return readers_of_manifest(load_manifest(root), normalize_dir(root));
}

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

export function context_of(root, file) {
  return context_of_file(load_manifest(root), normalize_dir(root), file);
}
