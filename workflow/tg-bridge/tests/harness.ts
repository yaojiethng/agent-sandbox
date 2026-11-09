// workflow/tg-bridge/tests/harness.ts
//
// Shared plumbing for the node --test harnesses: a free port, the fake Telegram
// server, the door process, and the small waits and file readers the assertions
// need.

import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { hostname } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(HERE, "..", "..", "..");
export const CODE = join(ROOT, "workflow/tg-bridge/code");
export const V2 = join(CODE, "v2");

export function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      const port = typeof address === "object" && address !== null ? address.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

export async function waitFor(
  predicate: () => boolean,
  timeoutMs = 10000,
  intervalMs = 50,
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  return predicate();
}

export function waitForExit(child: ChildProcess, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) {
      resolve(true);
      return;
    }
    const timer = setTimeout(() => resolve(false), timeoutMs);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve(true);
    });
  });
}

export function readLines(path: string): string[] {
  try {
    return readFileSync(path, "utf8")
      .split("\n")
      .filter((line) => line.trim() !== "");
  } catch {
    return [];
  }
}

export function readJson<T>(path: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return fallback;
  }
}

export function writeJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

let requestSeq = 0;

// Publish a request the way tg-control does: a temporary file renamed into
// place, so the door never reads a partial record.
export function writeRequest(
  stateDir: string,
  op: string,
  args: Record<string, unknown> = {},
  by = "tg-control",
): string {
  const id = `${Date.now()}-${++requestSeq}-${Math.random().toString(16).slice(2, 8)}`;
  const directory = join(stateDir, "requests");
  mkdirSync(directory, { recursive: true });
  const request = {
    id,
    op,
    args,
    at: new Date().toISOString(),
    by,
    host: hostname(),
    session: "harness",
    revision: "harness",
  };
  const temporary = join(directory, `.${id}.tmp`);
  writeFileSync(temporary, `${JSON.stringify(request)}\n`);
  renameSync(temporary, join(directory, `${id}.json`));
  return id;
}

export function procAlive(pid: number): boolean {
  return pid > 0 && existsSync(`/proc/${pid}`);
}

export interface RunningDoor {
  readonly child: ChildProcess;
  output(): string;
}

export interface DoorOptions {
  readonly stateDir: string;
  readonly port: number;
  readonly projectDir?: string;
  readonly piBin?: string;
  readonly sessionId?: string;
  readonly token?: string;
  readonly env?: Record<string, string>;
}

export function startDoor(options: DoorOptions): RunningDoor {
  let output = "";
  const child = spawn(process.execPath, [join(V2, "telegram-bridge.ts")], {
    env: {
      ...process.env,
      TELEGRAM_BOT_TOKEN: options.token ?? "fake",
      TELEGRAM_API_BASE: `http://127.0.0.1:${options.port}`,
      TELEGRAM_STATE_DIR: options.stateDir,
      TELEGRAM_SESSION_ID: options.sessionId ?? "harness",
      TELEGRAM_PROJECT_DIR: options.projectDir ?? ROOT,
      TELEGRAM_PI_BIN: options.piBin ?? join(HERE, "pi-rpc.sh"),
      ...(options.env ?? {}),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout?.setEncoding("utf8");
  child.stderr?.setEncoding("utf8");
  child.stdout?.on("data", (data: string) => {
    output += data;
  });
  child.stderr?.on("data", (data: string) => {
    output += data;
  });
  return {
    child,
    output: () => output,
  };
}

export function startServer(
  port: number,
  scenarioPath: string,
  sendsPath: string,
): ChildProcess {
  return spawn(process.execPath, [join(HERE, "server.mjs"), String(port), scenarioPath, sendsPath], {
    stdio: "ignore",
  });
}

export async function stopChild(child: ChildProcess | undefined): Promise<void> {
  if (child === undefined) return;
  if (child.exitCode !== null || child.signalCode !== null) return;
  child.kill("SIGTERM");
  await waitForExit(child, 3000);
  if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
}

export function finish(name: string, pass: number, fail: number, countsPath: string): void {
  if (countsPath !== "") writeFileSync(countsPath, `${pass} ${fail}\n`);
  console.log(`${name}: pass=${pass} fail=${fail}`);
}
