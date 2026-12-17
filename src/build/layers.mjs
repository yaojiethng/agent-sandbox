import { join } from "node:path";

import { MANIFEST_REL, home_of, load_manifest, manifest_rows, resolve_home } from "./container-interface.mjs";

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

export function layerRoots(root) {
  return layerRootsOf(load_manifest(root));
}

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
