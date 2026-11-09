// workflow/tg-bridge/tests/lock.test.ts
//
// The lock wait reports the holder's identity, once, instead of a bare pid.
// A port of lock-test.sh to node --test and Effect; the bridge under test is
// still the existing .mjs implementation.

import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { Effect } from "effect";

import { decodeBridgeLock } from "../code/v2/records.ts";
import { waitFor } from "./harness.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..", "..");
const COUNTS = process.env.LOCK_COUNTS ?? "";

let pass = 0;
let fail = 0;

function check(name: string, condition: boolean): void {
  if (condition) {
    pass += 1;
    console.log(`ok   ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL ${name}`);
  }
}

const freePort = Effect.promise<number>(
  () =>
    new Promise((resolve, reject) => {
      const probe = createServer();
      probe.once("error", reject);
      probe.listen(0, "127.0.0.1", () => {
        const address = probe.address();
        const port = typeof address === "object" && address !== null ? address.port : 0;
        probe.close(() => resolve(port));
      });
    }),
);

function waitForExit(child: ChildProcess, timeoutMs: number): Effect.Effect<void> {
  return Effect.promise(
    () =>
      new Promise((resolve) => {
        if (child.exitCode !== null || child.signalCode !== null) {
          resolve();
          return;
        }
        const timer = setTimeout(resolve, timeoutMs);
        child.once("exit", () => {
          clearTimeout(timer);
          resolve();
        });
      }),
  );
}

test("lock harness", { timeout: 30000 }, async () => {
  const work = mkdtempSync(join(tmpdir(), "tg-bridge-lock-"));
  const state = join(work, "state");
  mkdirSync(state, { recursive: true });
  writeFileSync(join(state, "binding.json"), '{"userId":1,"lastChatId":1}\n');
  writeFileSync(join(state, "run.json"), '{"startedAt":"2026-11-06T00:00:00.000Z","pid":1}\n');

  const lockPath = join(state, "bridge.lock");
  const scenarioPath = join(work, "scenario.json");
  const sendsPath = join(work, "sends.jsonl");
  writeFileSync(scenarioPath, '{"batches":[]}\n');

  // The holder publishes by rename, as the bridge does, so a waiter never reads
  // a truncated record and cannot mistake one refresh for a new holder.
  const holderRecord = {
    pid: 99999,
    host: "other-container",
    session: "old-session",
    revision: "main@abc1234",
    startedAt: "2026-11-05T00:00:00.000Z",
  };
  const writeLock = (): void => {
    const temporary = `${lockPath}.${process.pid}.tmp`;
    writeFileSync(temporary, `${JSON.stringify(holderRecord)}\n`);
    renameSync(temporary, lockPath);
  };
  writeLock();
  const holder = setInterval(writeLock, 3000);

  let server: ChildProcess | undefined;
  let bridge: ChildProcess | undefined;
  let output = "";

  const program = Effect.gen(function* () {
    const port = yield* freePort;
    server = spawn(
      process.execPath,
      [join(HERE, "server.mjs"), String(port), scenarioPath, sendsPath],
      { stdio: "ignore" },
    );
    yield* Effect.sleep("300 millis");

    bridge = spawn(
      process.execPath,
      [join(ROOT, "workflow/tg-bridge/code/v2/telegram-bridge.ts")],
      {
        env: {
          ...process.env,
          TELEGRAM_BOT_TOKEN: "fake",
          TELEGRAM_API_BASE: `http://127.0.0.1:${port}`,
          TELEGRAM_STATE_DIR: state,
          TELEGRAM_SESSION_ID: "harness",
          TELEGRAM_PROJECT_DIR: ROOT,
          TELEGRAM_PI_BIN: join(HERE, "pi-stub.sh"),
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    bridge.stdout?.setEncoding("utf8");
    bridge.stderr?.setEncoding("utf8");
    bridge.stdout?.on("data", (data: string) => (output += data));
    bridge.stderr?.on("data", (data: string) => (output += data));

    yield* Effect.sleep("7 seconds");

    const reports = output
      .split("\n")
      .filter((line) => line.includes("another bridge holds the lock")).length;
    check("lock: one report in seven seconds", reports === 1);
    check("lock: names the holder pid", output.includes("pid 99999"));
    check("lock: names the holder host", output.includes("on other-container"));
    check("lock: names the holder session", output.includes("session old-session"));
    check("lock: names the holder revision", output.includes("revision main@abc1234"));
    check("lock: names the remedy", output.includes("stop that session"));

    bridge.kill("SIGTERM");
    yield* waitForExit(bridge, 3000);
    yield* Effect.sleep("1 second");

    // A waiting bridge must not have rewritten the holder's record, and its
    // exit must not remove a lock it never held.
    let holderRecordSurvives = false;
    try {
      const record = decodeBridgeLock(JSON.parse(readFileSync(lockPath, "utf8")));
      holderRecordSurvives =
        record.pid === 99999 && "host" in record && record.host === "other-container";
    } catch {
      holderRecordSurvives = false;
    }
    check("lock: the waiter leaves the holder's record", holderRecordSurvives);
    check("lock: a waiting exit keeps the holder's lock", existsSync(lockPath));
  });

  try {
    await Effect.runPromise(program);
  } catch (error) {
    fail += 1;
    console.log(`FAIL lock: the harness completed (${String(error)})`);
  } finally {
    clearInterval(holder);
    if (bridge !== undefined && bridge.exitCode === null && bridge.signalCode === null) {
      bridge.kill("SIGKILL");
    }
    if (server !== undefined) server.kill("SIGTERM");
    rmSync(work, { recursive: true, force: true });
    if (COUNTS !== "") writeFileSync(COUNTS, `${pass} ${fail}\n`);
  }

  console.log(`lock: pass=${pass} fail=${fail}`);
  assert.equal(fail, 0);
});

// A door that has acquired the lock can still lose the file to another process.
// The refresh and the release read the record, so neither may overwrite or
// remove a lock that no longer names this process.
test("lock ownership", { timeout: 30000 }, async () => {
  const work = mkdtempSync(join(tmpdir(), "tg-bridge-lock-owner-"));
  const state = join(work, "state");
  mkdirSync(state, { recursive: true });
  writeFileSync(join(state, "binding.json"), '{"userId":1,"lastChatId":1}\n');

  const lockPath = join(state, "bridge.lock");
  const scenarioPath = join(work, "scenario.json");
  const sendsPath = join(work, "sends.jsonl");
  writeFileSync(scenarioPath, '{"batches":[]}\n');

  let server: ChildProcess | undefined;
  let bridge: ChildProcess | undefined;

  try {
    const port = await Effect.runPromise(freePort);
    server = spawn(
      process.execPath,
      [join(HERE, "server.mjs"), String(port), scenarioPath, sendsPath],
      { stdio: "ignore" },
    );
    await new Promise((resolve) => setTimeout(resolve, 300));

    bridge = spawn(
      process.execPath,
      [join(ROOT, "workflow/tg-bridge/code/v2/telegram-bridge.ts")],
      {
        env: {
          ...process.env,
          TELEGRAM_BOT_TOKEN: "fake",
          TELEGRAM_API_BASE: `http://127.0.0.1:${port}`,
          TELEGRAM_STATE_DIR: state,
          TELEGRAM_SESSION_ID: "harness",
          TELEGRAM_PROJECT_DIR: ROOT,
          TELEGRAM_PI_BIN: join(HERE, "pi-stub.sh"),
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );

    const held = await waitFor(() => {
      try {
        return decodeBridgeLock(JSON.parse(readFileSync(lockPath, "utf8"))).pid === bridge?.pid;
      } catch {
        return false;
      }
    }, 10000);
    check("lock owner: the door holds the lock", held);

    const foreign = {
      pid: 99998,
      host: "foreign-container",
      session: "foreign-session",
      revision: "main@def5678",
      startedAt: "2026-11-04T00:00:00.000Z",
    };
    const foreignText = `${JSON.stringify(foreign)}\n`;
    const temporary = `${lockPath}.${process.pid}.tmp`;
    writeFileSync(temporary, foreignText);
    renameSync(temporary, lockPath);

    await new Promise((resolve) => setTimeout(resolve, 4500));

    const afterRefresh = readFileSync(lockPath, "utf8");
    let refreshedPid = 0;
    try {
      refreshedPid = decodeBridgeLock(JSON.parse(afterRefresh)).pid;
    } catch {
      refreshedPid = 0;
    }
    check(
      "lock owner: a refresh does not rewrite a foreign lock",
      afterRefresh === foreignText && refreshedPid === 99998,
    );

    bridge.kill("SIGTERM");
    await new Promise<void>((resolve) => {
      if (bridge?.exitCode !== null || bridge?.signalCode !== null) {
        resolve();
        return;
      }
      const timer = setTimeout(resolve, 3000);
      bridge?.once("exit", () => {
        clearTimeout(timer);
        resolve();
      });
    });

    const afterStop = existsSync(lockPath) ? readFileSync(lockPath, "utf8") : "";
    let stoppedPid = 0;
    try {
      stoppedPid = decodeBridgeLock(JSON.parse(afterStop)).pid;
    } catch {
      stoppedPid = 0;
    }
    check(
      "lock owner: stopping the door leaves the foreign lock",
      afterStop === foreignText && stoppedPid === 99998,
    );
  } catch (error) {
    fail += 1;
    console.log(`FAIL lock owner: the harness completed (${String(error)})`);
  } finally {
    if (bridge !== undefined && bridge.exitCode === null && bridge.signalCode === null) {
      bridge.kill("SIGKILL");
    }
    if (server !== undefined) server.kill("SIGTERM");
    rmSync(work, { recursive: true, force: true });
    if (COUNTS !== "") writeFileSync(COUNTS, `${pass} ${fail}\n`);
  }

  console.log(`lock: pass=${pass} fail=${fail}`);
  assert.equal(fail, 0);
});
