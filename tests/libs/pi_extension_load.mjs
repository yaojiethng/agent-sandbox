// Load every extension in an agent home through pi's real resource loader.
//
// The unit gate runs this against the installed pin; the fresh-install
// knowledge test runs it against a clean `npm ci` of the registry lock. Both
// ask the same question, so the loader logic lives here once and the two
// callers differ only in the `--pi-root` they pass.
//
// Usage:
//   node tests/libs/pi_extension_load.mjs --pi-root <dir> --agent-dir <dir>
//
// Prints one JSON object. Exits 0 when the loader and the runtime diagnostics
// carry no error, 1 when either does, and 2 when the inputs are unusable.
//
// The load is offline by construction: the subject is module and config
// loading, and a network source would make the result depend on the provider.

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

function arg(name) {
	const at = process.argv.indexOf(name);
	return at === -1 ? undefined : process.argv[at + 1];
}

function fail(message) {
	console.error(`pi extension load: ${message}`);
	process.exit(2);
}

const piRoot = arg("--pi-root") ?? process.env.PI_PACKAGE_ROOT;
const agentDir = arg("--agent-dir");
if (!piRoot) fail("--pi-root is required (or set PI_PACKAGE_ROOT)");
if (!agentDir) fail("--agent-dir is required");
if (!fs.existsSync(path.join(piRoot, "dist", "core", "agent-session-services.js"))) {
	fail(`no agent-session-services.js under ${piRoot}`);
}
if (!fs.existsSync(agentDir)) fail(`no agent home at ${agentDir}`);

process.env.PI_OFFLINE = "1";

const result = {
	piRoot,
	agentDir,
	extensions: [],
	errors: [],
	diagnostics: [],
};

try {
	const entry = pathToFileURL(path.join(piRoot, "dist", "core", "agent-session-services.js")).href;
	const { createAgentSessionServices } = await import(entry);
	const services = await createAgentSessionServices({
		cwd: agentDir,
		agentDir,
	});
	const loaded = services.resourceLoader.getExtensions();
	result.extensions = loaded.extensions.map((extension) => ({ path: extension.path }));
	result.errors = loaded.errors.map(({ path: errorPath, error }) => ({
		path: errorPath,
		message: error instanceof Error ? error.message : String(error),
	}));
	result.diagnostics = services.diagnostics.map((diagnostic) => ({
		type: diagnostic.type,
		message: diagnostic.message,
	}));
} catch (error) {
	result.errors.push({ path: "<services>", message: error instanceof Error ? error.message : String(error) });
}

const runtimeErrors = result.diagnostics.filter((diagnostic) => diagnostic.type === "error");
const ok = result.errors.length === 0 && runtimeErrors.length === 0;
console.log(JSON.stringify({ ok, ...result }, null, 2));
process.exit(ok ? 0 : 1);
