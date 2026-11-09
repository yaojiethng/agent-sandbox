// workflow/tg-bridge/tests/door-smoke.test.ts
//
// The minimum the Effect door must do before the rest of the harness is worth
// porting: hold and release the lock, forward one chat message to the RPC
// prompt, and apply one durable request.

import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  HERE,
  freePort,
  readLines,
  startDoor,
  startServer,
  stopChild,
  waitFor,
  waitForExit,
  writeJson,
  writeRequest,
} from "./harness.ts";

test("door smoke: lock with the stub agent", { timeout: 30000 }, async () => {
  const work = mkdtempSync(join(tmpdir(), "tg-bridge-stub-"));
  const state = join(work, "state");
  const sends = join(work, "sends.jsonl");
  const scenario = join(work, "scenario.json");
  const lockPath = join(state, "bridge.lock");

  writeJson(join(state, "binding.json"), { userId: 1, lastChatId: 1 });
  writeJson(scenario, { batches: [] });

  const port = await freePort();
  const server = startServer(port, scenario, sends);
  let door: ReturnType<typeof startDoor> | undefined;

  try {
    await new Promise((resolve) => setTimeout(resolve, 300));
    door = startDoor({
      stateDir: state,
      port,
      piBin: join(HERE, "pi-stub.sh"),
    });

    const held = await waitFor(() => {
      try {
        const record = JSON.parse(readFileSync(lockPath, "utf8")) as { pid?: number };
        return record.pid === door?.child.pid;
      } catch {
        return false;
      }
    }, 10000);
    assert.equal(held, true, "the door holds the lock against the stub agent");
    const run = JSON.parse(readFileSync(join(state, "run.json"), "utf8")) as { impl?: string };
    assert.equal(run.impl, "v2", "the run record names the implementation");

    writeRequest(state, "reload");
    const exited = await waitForExit(door.child, 10000);
    assert.equal(exited, true, "the stub-agent door exits on reload");
    assert.equal(existsSync(lockPath), false, "the stub-agent door releases the lock");
  } finally {
    await stopChild(door?.child);
    await stopChild(server);
    rmSync(work, { recursive: true, force: true });
  }
});

test("door smoke", { timeout: 30000 }, async () => {
  const work = mkdtempSync(join(tmpdir(), "tg-bridge-door-"));
  const state = join(work, "state");
  const piLog = join(work, "pi.jsonl");
  const sends = join(work, "sends.jsonl");
  const scenario = join(work, "scenario.json");
  const lockPath = join(state, "bridge.lock");
  const controlLog = join(state, "control.jsonl");

  writeJson(join(state, "binding.json"), { userId: 1, lastChatId: 1 });
  writeJson(scenario, {
    batches: [[
      {
        update_id: 1,
        message: {
          message_id: 1,
          from: { id: 1 },
          chat: { id: 1 },
          text: "hello",
        },
      },
    ]],
  });

  const port = await freePort();
  const server = startServer(port, scenario, sends);
  let door: ReturnType<typeof startDoor> | undefined;

  try {
    await new Promise((resolve) => setTimeout(resolve, 300));
    door = startDoor({ stateDir: state, port, env: { HARNESS_PI_LOG: piLog } });

    const held = await waitFor(() => {
      try {
        const record = JSON.parse(readFileSync(lockPath, "utf8")) as { pid?: number };
        return record.pid === door?.child.pid;
      } catch {
        return false;
      }
    }, 10000);
    assert.equal(held, true, "the door holds the lock");

    const prompted = await waitFor(
      () => readLines(piLog).some((line) => line.includes('"type":"prompt"') && line.includes('"message":"hello"')),
      10000,
    );
    assert.equal(prompted, true, "one chat message reaches the prompt");

    const requestId = writeRequest(state, "status");
    const applied = await waitFor(
      () =>
        readLines(controlLog).some((line) => line.includes('"op":"status"')) &&
        !existsSync(join(state, "requests", `${requestId}.json`)),
      10000,
    );
    assert.equal(applied, true, "one request is applied and unlinked");

    writeRequest(state, "reload");
    const exited = await waitForExit(door.child, 10000);
    assert.equal(exited, true, "a reload request stops the door");
    assert.equal(door.child.exitCode, 0, "the door exits cleanly");

    const released = await waitFor(() => {
      try {
        readFileSync(lockPath, "utf8");
        return false;
      } catch {
        return true;
      }
    }, 5000);
    assert.equal(released, true, "the lock is released");
  } finally {
    await stopChild(door?.child);
    await stopChild(server);
    rmSync(work, { recursive: true, force: true });
  }
});
