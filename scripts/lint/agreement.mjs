// scripts/lint/agreement.mjs
// The agreement checker: the declaration equals what implements it.
//
// Two statements of one fact must agree. The manifest declares the container
// interface; the provider dockerfiles, the compose overlays, the entrypoint and
// the provider settings record are the interface as built. Neither is generated
// from the other, so this checker holds them together in both directions.
//
// It is one of the four checkers over the container interface: resolution,
// agreement, partition and closure. All four import their projection from
// `src/build/container-interface.mjs` rather than re-reading the manifest.

import { check as check_layout } from "../../src/build/container-interface.mjs";
import { check as check_surface_table } from "../../src/build/surface_table.mjs";

// check_agreement ROOT -- the manifest against the dockerfiles, the compose
// overlays, the entrypoint and the settings record, and the reference documents'
// generated table against the manifest.
export function check_agreement(root) {
  return [...check_layout(root), ...check_surface_table(root)];
}
