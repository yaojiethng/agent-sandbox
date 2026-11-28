// src/libs/pi_extension_gate.mjs
// The executable acceptance gate for the shipped pi extension package.
//
// The package at config/agent/extensions/pi-extensions declares its extensions
// under `pi.extensions`; pi loads the package through its own resource loader.
// Pi silently ignores a declared path that names nothing, so this gate is what
// holds the declaration to the loaded set. It also rejects an extension
// directory that the package does not declare.
//
// Usage:
//   node src/libs/pi_extension_gate.mjs --pi-root DIR --agent-dir DIR
//
// Exit codes: 0 = the declaration and the loaded set agree; 1 = a finding;
// 2 = the inputs or the manifest cannot be read.

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const PACKAGE_MANIFEST = "package.json";
const EXTENSION_DIR = "extensions";
const EXTENSION_FILE = /\.(ts|js)$/;

function arg(name) {
  const at = process.argv.indexOf(name);
  return at === -1 ? undefined : process.argv[at + 1];
}

function inputError(message) {
  console.error(`pi extension gate: ${message}`);
  process.exit(2);
}

function readJson(file, label) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    inputError(`${label} is not valid JSON: ${file}: ${error.message}`);
  }
}

function realOrSelf(file) {
  try {
    return fs.realpathSync(file);
  } catch {
    return path.resolve(file);
  }
}

function inside(parent, child) {
  const base = realOrSelf(parent);
  const target = realOrSelf(child);
  return target === base || target.startsWith(base + path.sep);
}

function extensionProblem(file) {
  if (!fs.existsSync(file)) return "does not exist";
  const stat = fs.statSync(file);
  if (stat.isDirectory()) {
    if (fs.existsSync(path.join(file, "index.ts")) || fs.existsSync(path.join(file, "index.js"))) return "";
    return "directory has no index.ts or index.js";
  }
  return EXTENSION_FILE.test(file) ? "" : "not a TypeScript or JavaScript extension";
}

const piRoot = arg("--pi-root") ?? process.env.PI_PACKAGE_ROOT;
const agentDir = arg("--agent-dir");
if (!piRoot) inputError("--pi-root is required (or set PI_PACKAGE_ROOT)");
if (!agentDir) inputError("--agent-dir is required");
if (!fs.existsSync(path.join(piRoot, "dist", "core", "agent-session-services.js"))) {
  inputError(`no agent-session-services.js under ${piRoot}`);
}
if (!fs.existsSync(agentDir)) inputError(`no agent home at ${agentDir}`);

const extensionsDir = path.join(agentDir, EXTENSION_DIR);
if (!fs.existsSync(extensionsDir)) inputError(`no extensions directory at ${extensionsDir}`);

const packages = [];
const unpackaged = [];
const noManifest = [];
const declared = [];
const declaredReal = new Set();

for (const entry of fs.readdirSync(extensionsDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
  if (!entry.isDirectory()) continue;
  const packageDir = path.join(extensionsDir, entry.name);
  const manifestFile = path.join(packageDir, PACKAGE_MANIFEST);
  if (!fs.existsSync(manifestFile)) {
    unpackaged.push(path.relative(agentDir, packageDir));
    continue;
  }
  const manifest = readJson(manifestFile, `package manifest ${manifestFile}`);
  const list = manifest.pi?.extensions;
  if (!Array.isArray(list) || list.length === 0) {
    noManifest.push(path.relative(agentDir, packageDir));
    continue;
  }
  if (list.some((item) => typeof item !== "string" || item.length === 0)) {
    inputError(`${manifestFile}: pi.extensions must hold non-empty strings`);
  }
  const relativePackage = path.relative(agentDir, packageDir);
  packages.push({ dir: relativePackage, name: manifest.name ?? relativePackage, declared: [...list] });

  for (const item of list) {
    const resolved = path.resolve(packageDir, item);
    if (!inside(packageDir, resolved)) {
      inputError(`${manifestFile}: pi.extensions path leaves its package: ${item}`);
    }
    const real = realOrSelf(resolved);
    if (declaredReal.has(real)) {
      inputError(`${manifestFile}: duplicate pi.extensions path: ${item}`);
    }
    declaredReal.add(real);
    declared.push({ package: relativePackage, file: resolved, relative: path.relative(agentDir, resolved) });

  }
}

if (packages.length === 0) inputError(`no package under ${extensionsDir} declares pi.extensions`);

const unlisted = [];
for (const entry of fs.readdirSync(extensionsDir, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const packageDir = path.join(extensionsDir, entry.name);
  const manifestFile = path.join(packageDir, PACKAGE_MANIFEST);
  if (!fs.existsSync(manifestFile)) continue;
  const manifest = readJson(manifestFile, `package manifest ${manifestFile}`);
  const list = manifest.pi?.extensions;
  if (!Array.isArray(list) || list.length === 0) continue;
  const conventional = path.join(packageDir, EXTENSION_DIR);
  if (!fs.existsSync(conventional)) continue;
  for (const child of fs.readdirSync(conventional, { withFileTypes: true })) {
    if (!child.isDirectory()) continue;
    const childPath = path.resolve(conventional, child.name);
    const real = realOrSelf(childPath);
    if (!declaredReal.has(real)) unlisted.push(path.relative(agentDir, childPath));
  }
}

const missingFiles = declared
  .map(({ file, relative }) => ({ file, relative, problem: extensionProblem(file) }))
  .filter(({ problem }) => problem !== "");

const errors = [];
const diagnostics = [];
const loaded = [];
try {
  const entry = pathToFileURL(path.join(piRoot, "dist", "core", "agent-session-services.js")).href;
  const { createAgentSessionServices } = await import(entry);
  process.env.PI_OFFLINE = "1";
  const services = await createAgentSessionServices({ cwd: agentDir, agentDir });
  const extensions = services.resourceLoader.getExtensions();
  loaded.push(...extensions.extensions.map((extension) => path.relative(agentDir, realOrSelf(extension.path))));
  errors.push(...extensions.errors.map(({ path: errorPath, error }) => ({
    path: errorPath,
    message: error instanceof Error ? error.message : String(error),
  })));
  diagnostics.push(...services.diagnostics.map((diagnostic) => ({
    type: diagnostic.type,
    message: diagnostic.message,
  })));
} catch (error) {
  errors.push({ path: "<services>", message: error instanceof Error ? error.message : String(error) });
}

const loadedReal = new Set(loaded.map((relative) => realOrSelf(path.resolve(agentDir, relative))));
const missing = declared.filter(({ file }) => !loadedReal.has(realOrSelf(file))).map(({ relative }) => relative);
const declaredAll = new Set(declared.map(({ file }) => realOrSelf(file)));
const undeclared = loaded.filter((relative) => {
  const real = realOrSelf(path.resolve(agentDir, relative));
  return inside(extensionsDir, real) && !declaredAll.has(real);
});

const ok =
  packages.length > 0 &&
  declared.length > 0 &&
  unpackaged.length === 0 &&
  noManifest.length === 0 &&
  unlisted.length === 0 &&
  missingFiles.length === 0 &&
  missing.length === 0 &&
  undeclared.length === 0 &&
  errors.length === 0 &&
  !diagnostics.some((diagnostic) => diagnostic.type === "error");

console.log(JSON.stringify({
  ok,
  piRoot,
  agentDir,
  packages,
  declared: declared.map(({ relative }) => relative),
  loaded,
  missing,
  missingFiles: missingFiles.map(({ relative, problem }) => ({ path: relative, problem })),
  unlisted,
  unpackaged,
  noManifest,
  undeclared,
  errors,
  diagnostics,
}, null, 2));
process.exit(ok ? 0 : 1);
