import { manifest_rows } from "../../src/build/container-interface.mjs";
import { layerRootsOf } from "../../src/build/layers.mjs";

export function check_partition_index(ix) {
  const findings = [];
  const manifest = ix.manifest;
  if (!manifest) return findings;

  const claimed_sources = new Map();
  const claimed_paths = new Map();
  for (const [index, cell] of manifest_rows(manifest, "cells").entries()) {
    const where = `cells[${index}]`;
    for (const source of cell.sources || []) {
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
  }

  const by_source = new Map();
  for (const row of manifest_rows(manifest, "image")) {
    const key = String(row.source).replace(/\/+$/, "") + "/";
    if (!by_source.has(key)) by_source.set(key, new Set());
    by_source.get(key).add(String(row.destination).replace(/\/+$/, "") + "/");
  }
  for (const [source, destinations] of by_source) {
    if (destinations.size > 1) {
      findings.push(`image: source '${source}' is sent to ${destinations.size} destinations (${[...destinations].join(", ")}), so no cell can declare one runtime path for it`);
    }
  }

  findings.push(...layerRootsOf(manifest).findings.filter((line) => /more than one|image rows reach/.test(line)));
  return findings;
}
