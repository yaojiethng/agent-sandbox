// workflow/tg-bridge/tests/reload.test.ts
//
// The reload contract against the TypeScript door: a reload stops the agent and
// releases the lock, an unparseable candidate is refused while the live door
// keeps serving, and the supervisor reaps the bridge's process group and falls
// back to the baked copy.

import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  HERE,
  ROOT,
  finish,
  freePort,
  procAlive,
  startDoor,
  startServer,
  stopChild,
  waitFor,
  waitForExit,
  writeJson,
  writeRequest,
} from "./harness.ts";
import { createAgent, loadConfig } from "../code/v2/door.ts";

const COUNTS = process.env.RELOAD_COUNTS ?? "";

function pidFile(path: string): number {
  try {
    return Number(readFileSync(path, "utf8").trim());
  } catch {
    return 0;
  }
}

test("reload harness", { timeout: 90000 }, async () => {
  const work = mkdtempSync(join(tmpdir(), "tg-bridge-reload-"));
  const state = join(work, "state");
  const sends = join(work, "sends.jsonl");
  const scenario = join(work, "scenario.json");
  const lockPath = join(state, "bridge.lock");

  writeJson(join(state, "binding.json"), { userId: 1, lastChatId: 1 });
  writeJson(join(state, "run.json"), { startedAt: "2026-11-06T00:00:00.000Z", pid: 1 });
  writeJson(scenario, { batches: [] });

  let pass = 0;
  let fail = 0;
  const check = (name: string, condition: boolean): void => {
    if (condition) {
      pass += 1;
      console.log(`ok   ${name}`);
    } else {
      fail += 1;
      console.log(`FAIL ${name}`);
    }
  };

  let door: ReturnType<typeof startDoor> | undefined;
  let server: ReturnType<typeof startServer> | undefined;
  let supervisor: ChildProcess | undefined;

  try {
    const port = await freePort();
    server = startServer(port, scenario, sends);
    await new Promise((resolve) => setTimeout(resolve, 300));

    // A clean reload: the request stops the agent, releases the lock and exits.
    const agents = join(work, "agents.pid");
    door = startDoor({
      stateDir: state,
      port,
      piBin: join(HERE, "pi-recorder.sh"),
      env: { HARNESS_AGENT_PID_FILE: agents },
    });
    await waitFor(() => pidFile(join(state, "bridge.lock")) > 0, 10000);
    const agent = pidFile(agents);
    writeRequest(state, "reload");
    const exited = await waitForExit(door.child, 12000);
    check("clean reload: the bridge exits", exited);
    check("clean reload: the agent stops", agent > 0 && (await waitFor(() => !procAlive(agent), 6000)));
    check("clean reload: the lock is released", await waitFor(() => !existsSync(lockPath), 6000));
    door = undefined;

    // A candidate that does not parse is refused while this process keeps serving.
    const badProject = join(work, "bad-project");
    mkdirSync(join(badProject, "workflow/tg-bridge/code/v2"), { recursive: true });
    writeFileSync(
      join(badProject, "workflow/tg-bridge/code/v2/telegram-bridge.ts"),
      "this is not typescript\n",
    );
    const agents2 = join(work, "agents2.pid");
    door = startDoor({
      stateDir: state,
      port,
      projectDir: badProject,
      piBin: join(HERE, "pi-recorder.sh"),
      env: { HARNESS_AGENT_PID_FILE: agents2 },
    });
    await waitFor(() => pidFile(join(state, "bridge.lock")) > 0, 10000);
    const agent2 = pidFile(agents2);
    writeRequest(state, "reload");
    const refused = await waitFor(() => door?.output().includes("reload refused") ?? false, 8000);
    check("refused reload: the bridge keeps running", refused && procAlive(door.child.pid ?? 0));
    check("refused reload: the agent keeps running", procAlive(agent2));
    check("refused reload: the log names the refusal", refused);
    await stopChild(door.child);
    door = undefined;
    await waitFor(() => !existsSync(lockPath), 6000);

    // The supervisor: reap the group on a crash and skip an unparseable tree copy.
    const sup = join(work, "sup");
    const treeDir = join(sup, "tree/code/v1");
    const bakedDir = join(sup, "baked/v1");
    mkdirSync(treeDir, { recursive: true });
    mkdirSync(bakedDir, { recursive: true });
    mkdirSync(join(sup, "state"), { recursive: true });
    copyFileSync(join(ROOT, "workflow/tg-bridge/code/pi-supervise.mjs"), join(sup, "supervise.mjs"));
    copyFileSync(join(ROOT, "workflow/tg-bridge/code/load-check.mjs"), join(sup, "load-check.mjs"));
    const identity = 'export const IDENTITY = Object.freeze({ impl: "v1", entry: "telegram-bridge.mjs" });\n';
    writeFileSync(join(treeDir, "identity.mjs"), identity);
    writeFileSync(join(bakedDir, "identity.mjs"), identity);
    writeFileSync(
      join(treeDir, "telegram-bridge.mjs"),
      [
        'import { spawn } from "node:child_process";',
        'import { writeFileSync } from "node:fs";',
        'const here = new URL("./", import.meta.url).pathname;',
        'const grand = spawn("sleep", ["60"], { stdio: "ignore" });',
        "writeFileSync(`${here}grand.pid`, String(grand.pid));",
        "writeFileSync(`${here}tree.pid`, String(process.pid));",
        "setInterval(() => {}, 1000);",
        "",
      ].join("\n"),
    );
    writeFileSync(
      join(bakedDir, "telegram-bridge.mjs"),
      [
        'import { writeFileSync } from "node:fs";',
        'writeFileSync(new URL("./fallback.ran", import.meta.url).pathname, "yes");',
        "setInterval(() => {}, 1000);",
        "",
      ].join("\n"),
    );

    let supervisorOutput = "";
    supervisor = spawn(process.execPath, [join(sup, "supervise.mjs")], {
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        TG_BRIDGE_ROOT: join(sup, "tree"),
        TG_BRIDGE_BAKED: join(sup, "baked"),
        TELEGRAM_STATE_DIR: join(sup, "state"),
      },
    });
    supervisor.stdout?.setEncoding("utf8");
    supervisor.stderr?.setEncoding("utf8");
    supervisor.stdout?.on("data", (data: string) => {
      supervisorOutput += data;
    });
    supervisor.stderr?.on("data", (data: string) => {
      supervisorOutput += data;
    });

    const treeFile = join(treeDir, "tree.pid");
    const firstTree = (await waitFor(() => pidFile(treeFile) > 0, 10000)) ? pidFile(treeFile) : 0;
    const grand = pidFile(join(treeDir, "grand.pid"));
    check("supervisor: runs the tree copy", procAlive(firstTree));

    if (firstTree > 0) process.kill(firstTree, "SIGKILL");
    check(
      "supervisor: a crash reaps the agent",
      grand > 0 && (await waitFor(() => !procAlive(grand), 8000)),
    );

    const secondTree = (await waitFor(() => {
      const pid = pidFile(treeFile);
      return pid > 0 && pid !== firstTree;
    }, 12000))
      ? pidFile(treeFile)
      : 0;
    writeFileSync(join(treeDir, "telegram-bridge.mjs"), "not javascript either\n");
    if (secondTree > 0) process.kill(secondTree, "SIGKILL");
    check(
      "supervisor: skips an unparseable copy",
      await waitFor(() => supervisorOutput.includes("does not load"), 15000),
    );
    check("supervisor: runs the fallback", await waitFor(() => existsSync(join(bakedDir, "fallback.ran")), 15000));

    // A dispatch from the chat writes its record under the chat's state dir.
    const dispatchState = join(work, "dispatch-state");
    const dispatchEnv: NodeJS.ProcessEnv = {
      ...process.env,
      TELEGRAM_STATE_DIR: dispatchState,
      TELEGRAM_PROJECT_DIR: ROOT,
      TELEGRAM_PI_BIN: join(HERE, "pi-stub.sh"),
      TELEGRAM_SESSION_ID: "harness",
    };
    delete dispatchEnv.DISPATCH_STATE_DIR;
    loadConfig(dispatchEnv);
    check(
      "dispatch: defaults to the chat state dir",
      dispatchEnv.DISPATCH_STATE_DIR === join(dispatchState, "dispatch"),
    );
    const pinnedEnv: NodeJS.ProcessEnv = { ...dispatchEnv, DISPATCH_STATE_DIR: "/tmp/kept" };
    loadConfig(pinnedEnv);
    check("dispatch: an explicit state dir wins", pinnedEnv.DISPATCH_STATE_DIR === "/tmp/kept");

    // The agent pid is mutable: an exited agent must read as starting, not as
    // the pid of the process that just died.
    const agentState = join(work, "agent-state");
    const agentConfig = loadConfig({
      ...process.env,
      TELEGRAM_STATE_DIR: agentState,
      TELEGRAM_PROJECT_DIR: ROOT,
      TELEGRAM_PI_BIN: join(HERE, "pi-stub.sh"),
      TELEGRAM_SESSION_ID: "harness",
    });
    const handle = createAgent(agentConfig, {
      onRecord: () => {},
      onUnavailable: () => {},
      log: () => {},
    });
    const startedPid = handle.pid;
    check("agent pid: a started agent has a pid", startedPid !== null);
    if (startedPid !== null) process.kill(startedPid, "SIGTERM");
    check(
      "agent pid: an exited agent reads as starting",
      await waitFor(() => handle.pid === null, 2500),
    );
    await handle.stop();
  } catch (error) {
    fail += 1;
    console.log(`FAIL reload: the harness completed (${String(error)})`);
  } finally {
    await stopChild(door?.child);
    await stopChild(supervisor);
    await stopChild(server);
    rmSync(work, { recursive: true, force: true });
    finish("reload", pass, fail, COUNTS);
  }

  assert.equal(fail, 0);
});
