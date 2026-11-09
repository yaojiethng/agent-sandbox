// workflow/tg-bridge/code/load-check.mjs
//
// Parses a candidate door without executing it, and resolves every bare import
// it names. The supervisor uses this to refuse a broken edit before it can take
// the door down, and to fall back to the baked copy when the tree's
// dependencies are not installed.
//
// Node 22 strips TypeScript at run time, but the parser takes the JavaScript,
// so a .ts entry is stripped before it is parsed. The parser is
// `vm.SourceTextModule`: it exposes the dependency specifiers without linking
// or running the module.
//
// The import probe resolves from the entry's directory, the same chain Node
// walks for the entry itself. A relative specifier is not probed: resolving one
// returns a URL whether or not the file exists, so the parser is already the
// whole check for it.

import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";

const PROBE = `
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import vm from "node:vm";

const file = process.argv[1];
let source = readFileSync(file, "utf8");
if (file.endsWith(".ts")) source = stripTypeScriptTypes(source);
const parsed = new vm.SourceTextModule(source, { identifier: pathToFileURL(file).href });
for (const specifier of parsed.dependencySpecifiers) {
  if (specifier.startsWith(".") || specifier.startsWith("/") || specifier.includes(":")) continue;
  try {
    import.meta.resolve(specifier);
  } catch (error) {
    throw new Error('cannot resolve "' + specifier + '" from ' + dirname(file) + ' (' + (error.code ?? error.message) + ')');
  }
}
`;

export function loads(path, log = () => {}) {
  const file = resolve(path);
  try {
    execFileSync(
      process.execPath,
      ["--no-warnings", "--experimental-vm-modules", "--input-type=module", "--eval", PROBE, file],
      { cwd: dirname(file), stdio: ["ignore", "ignore", "pipe"] },
    );
    return true;
  } catch (error) {
    const detail =
      String(error.stderr ?? error.message)
        .split("\n")
        .map((line) => line.trim())
        .find((line) => /^(?:\w*Error)(?::| \[)/.test(line)) ?? "does not parse";
    log(`${path} does not load (${detail}); skipping it`);
    return false;
  }
}
