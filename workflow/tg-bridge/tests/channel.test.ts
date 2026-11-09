// workflow/tg-bridge/tests/channel.test.ts
//
// The durable channel: a pre-start request is applied at start, the door parses
// no chat text, and every applied request leaves an audit line with provenance.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  CODE,
  ROOT,
  finish,
  freePort,
  readJson,
  readLines,
  startDoor,
  startServer,
  stopChild,
  waitFor,
  waitForExit,
  writeJson,
} from "./harness.ts";

const COUNTS = process.env.CHANNEL_COUNTS ?? "";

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

function ctl(state: string, op: string, ...args: string[]): void {
  execFileSync(process.execPath, [join(CODE, "tg-control.mjs"), op, ...args], {
    env: {
      ...process.env,
      TELEGRAM_STATE_DIR: state,
      TELEGRAM_PROJECT_DIR: ROOT,
      TELEGRAM_SESSION_ID: "harness",
    },
    stdio: "ignore",
  });
}

function sentTexts(path: string): string[] {
  return readLines(path)
    .map((line) => {
      try {
        return String((JSON.parse(line) as { text?: string }).text ?? "");
      } catch {
        return "";
      }
    })
    .filter((text) => text !== "");
}

test("channel harness", { timeout: 45000 }, async () => {
  const work = mkdtempSync(join(tmpdir(), "tg-bridge-channel-"));
  const state = join(work, "state");
  const sends = join(work, "sends.jsonl");
  const piLog = join(work, "pi.jsonl");
  const scenario = join(work, "scenario.json");

  writeJson(join(state, "binding.json"), { userId: 245866832, lastChatId: 245866832 });
  writeJson(scenario, {
    batches: [[
      {
        update_id: 1,
        message: {
          message_id: 1,
          from: { id: 245866832 },
          chat: { id: 245866832 },
          text: "/name foo",
        },
      },
    ]],
  });

  let door: ReturnType<typeof startDoor> | undefined;
  let server: ReturnType<typeof startServer> | undefined;

  try {
    ctl(state, "status");

    const port = await freePort();
    server = startServer(port, scenario, sends);
    await new Promise((resolve) => setTimeout(resolve, 300));
    door = startDoor({ stateDir: state, port, env: { HARNESS_PI_LOG: piLog } });

    const pendingRequests = (): string[] => {
      try {
        return readdirSync(join(state, "requests")).filter((name) => name.endsWith(".json"));
      } catch {
        return [];
      }
    };
    const preStartApplied = await waitFor(
      () => sentTexts(sends).some((text) => text.includes("Status.")) && pendingRequests().length === 0,
      15000,
    );
    check("durable: the pre-start request is applied", preStartApplied);
    check(
      "durable: the request is unlinked after apply",
      !existsSync(join(state, "requests")) ||
        readdirSync(join(state, "requests")).every((name) => !name.endsWith(".json")),
    );

    ctl(state, "compact", "focus", "on", "the", "bridge");
    const compactReached = await waitFor(
      () => readLines(piLog).some((line) => line.includes('"type":"compact"')),
      15000,
    );
    const compactHeard = await waitFor(
      () => sentTexts(sends).some((text) => text.includes("Compaction finished.")),
      15000,
    );
    check("compact: reaches the RPC pipe", compactReached);
    check("compact: the chat hears the outcome", compactHeard);

    const auditLines = readLines(join(state, "control.jsonl"));
    check("audit: names the requester", auditLines.some((line) => line.includes('"by":"tg-control"')));
    check("audit: names the operation", auditLines.some((line) => line.includes('"op":"compact"')));
    check("audit: records the door revision", auditLines.some((line) => line.includes('"door":{')));

    ctl(state, "new", "tg-test");
    const newReached = await waitFor(
      () => readLines(piLog).some((line) => line.includes('"type":"new_session"')),
      15000,
    );
    const newHeard = await waitFor(
      () => sentTexts(sends).some((text) => text.includes("Started tg-test.")),
      15000,
    );
    const registry = readJson<Record<string, unknown>>(join(state, "sessions.json"), {});
    check("new: creates a session", newReached);
    check("new: the chat hears it", newHeard);
    check("new: the registry carries the name", Object.hasOwn(registry, "tg-test"));

    const rawMessage = await waitFor(
      () => readLines(piLog).some((line) => line.includes('"message":"/name foo"')),
      15000,
    );
    check("reader: /name reaches the agent", rawMessage);
    check(
      "reader: the door did not answer /name",
      !sentTexts(sends).some((text) => text.includes("This chat is named")),
    );
  } catch (error) {
    fail += 1;
    console.log(`FAIL channel: the harness completed (${String(error)})`);
  } finally {
    await stopChild(door?.child);
    await stopChild(server);
    rmSync(work, { recursive: true, force: true });
    finish("channel", pass, fail, COUNTS);
  }

  assert.equal(fail, 0);
});

// The poller holds a long-poll request open for up to the poll timeout. The
// Scope owns an AbortController, so closing the door cancels that request
// instead of waiting for it to return.
test("poller harness", { timeout: 30000 }, async () => {
  const work = mkdtempSync(join(tmpdir(), "tg-bridge-poller-"));
  const state = join(work, "state");
  const sends = join(work, "sends.jsonl");
  const scenario = join(work, "scenario.json");
  const marker = join(work, "held.marker");

  writeJson(join(state, "binding.json"), { userId: 1, lastChatId: 1 });
  writeJson(scenario, { batches: [], holdPolls: true, holdMarker: marker });

  let door: ReturnType<typeof startDoor> | undefined;
  let server: ReturnType<typeof startServer> | undefined;

  try {
    const port = await freePort();
    server = startServer(port, scenario, sends);
    await new Promise((resolve) => setTimeout(resolve, 300));
    door = startDoor({ stateDir: state, port });

    const held = await waitFor(() => existsSync(marker), 15000);
    check("poller: the fake server holds a long poll", held);

    door.child.kill("SIGTERM");
    const exited = await waitForExit(door.child, 3000);
    check("poller: the door exits within three seconds of the close signal", exited);
    if (exited) check("poller: the door exits cleanly", door.child.exitCode === 0);
  } catch (error) {
    fail += 1;
    console.log(`FAIL poller: the harness completed (${String(error)})`);
  } finally {
    await stopChild(door?.child);
    await stopChild(server);
    rmSync(work, { recursive: true, force: true });
    finish("channel", pass, fail, COUNTS);
  }

  assert.equal(fail, 0);
});
