// workflow/tg-bridge/code/door.ts
//
// The durable primitives the door is built from: the configuration, the records,
// the lock and the RPC agent. Each long-lived resource is acquired inside an
// Effect Scope, so its release runs once and in reverse order even when the
// door is stopping.
//
// The lock is the invariant the live incident taught: only the holder refreshes
// it and only the holder removes it. Holding is a boolean set after the write,
// never before it.

import { execFileSync, spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { hostname } from "node:os";
import { join } from "node:path";
import { Effect, Ref, type Scope } from "effect";

import { loads as parseCheck } from "../load-check.mjs";
import { decodeBridgeLock } from "./records.ts";

export interface DoorConfig {
  readonly stateDir: string;
  readonly sessionId: string;
  readonly projectDir: string;
  readonly sessionDir: string;
  readonly piBin: string;
  readonly token: string;
  readonly pairCode: string;
  readonly pairingCodeAtStart: string;
  readonly apiBase: string;
  readonly bindingFile: string;
  readonly runFile: string;
  readonly lockFile: string;
  readonly reloadFile: string;
  readonly offsetFile: string;
  readonly logFile: string;
  readonly inboxDir: string;
  readonly sessionFile: string;
  readonly requestsDir: string;
  readonly sessionsFile: string;
  readonly controlLog: string;
  readonly host: string;
  readonly startedAt: string;
  readonly loadedRevision: string;
  readonly apiTimeoutMs: number;
  readonly pollTimeoutS: number;
  readonly lockStaleMs: number;
  readonly lockRefreshMs: number;
  readonly maxMessageChars: number;
  readonly piRestartMs: number;
}

export interface Binding {
  userId: number;
  lastChatId: number;
  chatSessions?: Record<string, string>;
}

export interface SessionEntry {
  id: string;
  file: string;
}

export function projectRevision(projectDir: string): string {
  try {
    const read = (args: string[]): string =>
      execFileSync("git", ["-C", projectDir, ...args], { encoding: "utf8", timeout: 2000 }).trim();
    return `${read(["rev-parse", "--abbrev-ref", "HEAD"])} @ ${read(["rev-parse", "--short", "HEAD"])}`;
  } catch {
    return "unknown (git could not read the project)";
  }
}

export function codeRevision(projectDir: string): string {
  try {
    const read = (args: string[]): string =>
      execFileSync("git", ["-C", projectDir, ...args], { encoding: "utf8", timeout: 2000 }).trim();
    return `${read(["rev-parse", "--abbrev-ref", "HEAD"])}@${read(["rev-parse", "--short", "HEAD"])}`;
  } catch {
    return "unknown";
  }
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): DoorConfig {
  const stateDir = env.TELEGRAM_STATE_DIR ?? "/home/agentuser/.pi/telegram";
  const sessionId = env.TELEGRAM_SESSION_ID ?? "telegram";
  const projectDir = env.TELEGRAM_PROJECT_DIR ?? "/home/agentuser/sandbox";
  const sessionDir = env.TELEGRAM_SESSION_DIR ?? "";
  const piBin = env.TELEGRAM_PI_BIN ?? "pi";
  const token = env.TELEGRAM_BOT_TOKEN ?? "";
  const pairCode = (env.TELEGRAM_PAIR_CODE ?? "").trim();
  const apiBase = env.TELEGRAM_API_BASE ?? "https://api.telegram.org";
  // A dispatch from this chat is a run the chat owns: its record and pulse live
  // under the state directory, so the dispatcher and a restarted door agree.
  // Mutating `env` is the point when `env` is the process environment.
  env.DISPATCH_STATE_DIR ??= join(stateDir, "dispatch");
  const pairingCodeAtStart =
    pairCode !== "" ? pairCode : String(Math.floor(100000 + Math.random() * 900000));

  return {
    stateDir,
    sessionId,
    projectDir,
    sessionDir,
    piBin,
    token,
    pairCode,
    pairingCodeAtStart,
    apiBase: `${apiBase}/bot${token}`,
    bindingFile: join(stateDir, "binding.json"),
    runFile: join(stateDir, "run.json"),
    lockFile: join(stateDir, "bridge.lock"),
    reloadFile: join(stateDir, "reload"),
    offsetFile: join(stateDir, "offset.json"),
    logFile: join(stateDir, "bridge.log"),
    inboxDir: join(stateDir, "inbox"),
    sessionFile: join(stateDir, "session.json"),
    requestsDir: join(stateDir, "requests"),
    sessionsFile: join(stateDir, "sessions.json"),
    controlLog: join(stateDir, "control.jsonl"),
    host: hostname(),
    startedAt: new Date().toISOString(),
    loadedRevision: codeRevision(projectDir),
    apiTimeoutMs: 45000,
    pollTimeoutS: 25,
    lockStaleMs: 15000,
    lockRefreshMs: 3000,
    maxMessageChars: 4096,
    piRestartMs: 1000,
  };
}

let logWriteFailed = false;

export function logLine(cfg: DoorConfig, ...args: unknown[]): void {
  const line = `telegram-bridge: ${args.map((arg) => String(arg)).join(" ")}`;
  console.error(line);
  try {
    mkdirSync(cfg.stateDir, { recursive: true });
    if (existsSync(cfg.logFile) && statSync(cfg.logFile).size > 256 * 1024) {
      writeFileSync(cfg.logFile, "");
    }
    appendFileSync(cfg.logFile, `${new Date().toISOString()} ${line}\n`);
  } catch (error) {
    if (!logWriteFailed) {
      logWriteFailed = true;
      console.error(
        `telegram-bridge: cannot write ${cfg.logFile} (${(error as { code?: string }).code}); logging to the container only`,
      );
    }
  }
}

export function oneLine(value: unknown, max = 90): string {
  return String(value).replace(/\s+/g, " ").trim().slice(0, max);
}

export function readJson<T>(path: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return fallback;
  }
}

export function writeJson(path: string, value: unknown): void {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

// The switch the supervisor reads on its next start.
export function writeImpl(stateDir: string, target: "v1" | "v2"): void {
  const path = join(stateDir, "impl");
  const temporary = `${path}.tmp`;
  writeFileSync(temporary, `${target}\n`);
  renameSync(temporary, path);
}

interface LockIdentity {
  pid?: number;
  host?: string;
  session?: string;
  revision?: string;
  startedAt?: string;
}

function readLockRecord(cfg: DoorConfig): LockIdentity | null {
  try {
    const raw = readFileSync(cfg.lockFile, "utf8").trim();
    if (raw === "") return null;
    return decodeBridgeLock(raw) as unknown as LockIdentity;
  } catch {
    return null;
  }
}

function lockHolder(record: LockIdentity | null): string {
  if (record === null) return "an unreadable record";
  return [
    record.pid ? `pid ${record.pid}` : "unknown pid",
    record.host ? `on ${record.host}` : "",
    record.session ? `session ${record.session}` : "",
    record.revision ? `revision ${record.revision}` : "",
    record.startedAt ? `started ${record.startedAt}` : "",
  ]
    .filter((part) => part !== "")
    .join(", ");
}

// The file, not the handle's flag, decides whether this process still holds the
// lock. A second door, or an operator, can replace the file while we run.
function isOwnLockRecord(cfg: DoorConfig, record: LockIdentity): boolean {
  return record.pid === process.pid && record.startedAt === cfg.startedAt;
}

function lockRecord(cfg: DoorConfig): string {
  return `${JSON.stringify({
    pid: process.pid,
    host: cfg.host,
    session: cfg.sessionId,
    revision: cfg.loadedRevision,
    startedAt: cfg.startedAt,
  })}\n`;
}

export function writeLock(cfg: DoorConfig): void {
  mkdirSync(cfg.stateDir, { recursive: true });
  const temporary = `${cfg.lockFile}.${process.pid}.tmp`;
  writeFileSync(temporary, lockRecord(cfg));
  renameSync(temporary, cfg.lockFile);
}

export interface LockHandle {
  readonly holds: boolean;
}

interface LockObservation {
  readonly ageMs: number;
  readonly identity: string;
}

function observeLock(cfg: DoorConfig): LockObservation | null {
  let ageMs: number;
  try {
    ageMs = Date.now() - statSync(cfg.lockFile).mtimeMs;
  } catch {
    return null;
  }
  return { ageMs, identity: lockHolder(readLockRecord(cfg)) };
}

// Wait for a stale holder, report a live one at most every 30 s, then publish
// this process's record by rename. The release removes the lock only when this
// acquisition actually wrote it, so a waiting door never deletes the holder's
// record on exit.
export const acquireLock = (
  cfg: DoorConfig,
): Effect.Effect<LockHandle, never, Scope.Scope> =>
  Effect.acquireRelease(
    Effect.gen(function* () {
      const since = Date.now();
      let holder = "";
      let reportedAt = 0;
      for (;;) {
        const observed = observeLock(cfg);
        if (observed !== null && observed.ageMs < cfg.lockStaleMs) {
          const now = Date.now();
          if (observed.identity !== holder || now - reportedAt >= 30000) {
            holder = observed.identity;
            reportedAt = now;
            const waited = Math.round((now - since) / 1000);
            logLine(
              cfg,
              `another bridge holds the lock (${observed.identity}; refreshed ${Math.round(observed.ageMs / 1000)}s ago, waited ${waited}s); ` +
                "stop that session, or wait for it to exit",
            );
          }
          yield* Effect.sleep("2 seconds");
          continue;
        }
        writeLock(cfg);
        return { holds: true } satisfies LockHandle;
      }
    }),
    (handle) =>
      Effect.sync(() => {
        if (!handle.holds) return;
        const record = readLockRecord(cfg);
        if (record === null) return;
        if (!isOwnLockRecord(cfg, record)) {
          logLine(cfg, `not removing the lock: it names ${lockHolder(record)}, not this door`);
          return;
        }
        try {
          rmSync(cfg.lockFile, { force: true });
        } catch {
          // A missing lock is the desired end state.
        }
      }),
  );

// A live holder refreshes; a waiter must never run this, because refreshing the
// file it waits for keeps its own staleness window closed forever.
export const refreshLock = (cfg: DoorConfig, handle: LockHandle): Effect.Effect<void> =>
  Effect.gen(function* () {
    for (;;) {
      yield* Effect.sleep(`${cfg.lockRefreshMs} millis`);
      if (!handle.holds) return;
      const record = readLockRecord(cfg);
      if (record === null) {
        logLine(cfg, "the lock file is gone; stopping the refresh");
        return;
      }
      if (!isOwnLockRecord(cfg, record)) {
        logLine(
          cfg,
          `the lock now names ${lockHolder(record)}; stopping the refresh and leaving it in place`,
        );
        return;
      }
      try {
        writeLock(cfg);
      } catch {
        // The lock is a courtesy; failing to refresh it is not fatal.
      }
    }
  });

export interface AgentCallbacks {
  readonly onRecord: (record: Record<string, unknown>) => void;
  readonly onUnavailable: () => void;
  readonly log: (line: string) => void;
}

export interface AgentHandle {
  readonly pid: number | null;
  sessionId: string;
  readonly busy: boolean;
  running(): boolean;
  sendCommand(
    command: Record<string, unknown>,
    timeoutMs?: number,
  ): Promise<Record<string, unknown>>;
  prompt(text: string): void;
  stop(): Promise<void>;
}

interface PendingCommand {
  resolve: (value: Record<string, unknown>) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
}

export function createAgent(cfg: DoorConfig, callbacks: AgentCallbacks): AgentHandle {
  let child: ChildProcessWithoutNullStreams | null = null;
  const agentPid = Ref.unsafeMake<number | null>(null);
  const setAgentPid = (value: number | null): void => {
    Effect.runSync(Ref.set(agentPid, value));
  };
  let sessionId = readJson<{ id?: string }>(cfg.sessionFile, {}).id ?? cfg.sessionId;
  let busy = false;
  let stopping = false;
  let restartTimer: NodeJS.Timeout | null = null;
  let commandSeq = 0;
  const pending = new Map<string, PendingCommand>();

  const failPending = (reason: string): void => {
    for (const entry of pending.values()) {
      clearTimeout(entry.timer);
      entry.reject(new Error(reason));
    }
    pending.clear();
  };

  const restart = (why: string): void => {
    if (stopping) return;
    child = null;
    setAgentPid(null);
    busy = false;
    failPending("the agent exited before answering");
    callbacks.log(`${why}; restarting the agent`);
    restartTimer = setTimeout(startAgent, cfg.piRestartMs);
    restartTimer.unref();
  };

  const startAgent = (): void => {
    restartTimer = null;
    const args = ["--mode", "rpc", "--session-id", sessionId];
    if (cfg.sessionDir !== "") args.push("--session-dir", cfg.sessionDir);
    const spawned = spawn(cfg.piBin, args, {
      cwd: cfg.projectDir,
      stdio: ["pipe", "pipe", "pipe"],
    });
    child = spawned;
    setAgentPid(spawned.pid ?? null);
    callbacks.log(`agent started (session ${sessionId}, pid ${spawned.pid})`);

    // Records are separated by LF only; a readline splitter would also cut on
    // U+2028 and U+2029, which are legal inside JSON strings.
    let buffer = "";
    spawned.stdout.setEncoding("utf8");
    spawned.stdout.on("data", (data: string) => {
      buffer += data;
      let newline = buffer.indexOf("\n");
      while (newline !== -1) {
        const line = buffer.slice(0, newline).replace(/\r$/, "");
        buffer = buffer.slice(newline + 1);
        if (line.trim() !== "") onRecord(line);
        newline = buffer.indexOf("\n");
      }
    });

    spawned.stderr.setEncoding("utf8");
    spawned.stderr.on("data", (data: string) => {
      for (const line of String(data).split("\n")) {
        if (line.trim() !== "") callbacks.log(`agent: ${oneLine(line, 160)}`);
      }
    });

    spawned.on("exit", (code, signal) => restart(`agent exited (${signal ?? code})`));
    spawned.on("error", (error) => restart(`agent failed to start: ${error.message}`));
  };

  const onRecord = (line: string): void => {
    let record: Record<string, unknown>;
    try {
      record = JSON.parse(line) as Record<string, unknown>;
    } catch {
      callbacks.log(`unparsed agent record: ${oneLine(line, 120)}`);
      return;
    }
    if (record.type === "agent_settled") busy = false;
    if (record.type === "response") {
      const id = typeof record.id === "string" ? record.id : "";
      const entry = pending.get(id);
      if (entry !== undefined) {
        pending.delete(id);
        clearTimeout(entry.timer);
        if (record.success === false) {
          entry.reject(new Error(typeof record.error === "string" ? record.error : "command rejected"));
        } else {
          entry.resolve((record.data ?? {}) as Record<string, unknown>);
        }
        return;
      }
    }
    callbacks.onRecord(record);
  };

  const sendCommand = (
    command: Record<string, unknown>,
    timeoutMs = 5000,
  ): Promise<Record<string, unknown>> => {
    if (child === null) return Promise.reject(new Error("the agent is not running"));
    const id = `ctl-${++commandSeq}`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`${String(command.type)} timed out`));
      }, timeoutMs);
      timer.unref();
      pending.set(id, { resolve, reject, timer });
      child?.stdin.write(`${JSON.stringify({ ...command, id })}\n`);
    });
  };

  startAgent();

  return {
    get pid() {
      return Effect.runSync(Ref.get(agentPid));
    },
    get sessionId() {
      return sessionId;
    },
    set sessionId(value: string) {
      sessionId = value;
    },
    get busy() {
      return busy;
    },
    running() {
      return child !== null;
    },
    sendCommand,
    prompt(text: string): void {
      if (child === null) {
        callbacks.onUnavailable();
        return;
      }
      const command: Record<string, unknown> = {
        id: `tg-${++commandSeq}`,
        type: "prompt",
        message: text,
      };
      if (busy) command.streamingBehavior = "steer";
      busy = true;
      child.stdin.write(`${JSON.stringify(command)}\n`);
    },
    async stop(): Promise<void> {
      stopping = true;
      if (restartTimer !== null) {
        clearTimeout(restartTimer);
        restartTimer = null;
      }
      const current = child;
      child = null;
      setAgentPid(null);
      busy = false;
      failPending("the agent stopped");
      if (current === null || current.exitCode !== null || current.signalCode !== null) return;
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          try {
            current.kill("SIGKILL");
          } catch {
            // Already gone.
          }
        }, 2000);
        current.once("exit", () => {
          clearTimeout(timer);
          resolve();
        });
        try {
          current.kill("SIGTERM");
        } catch {
          clearTimeout(timer);
          resolve();
        }
      });
    },
  };
}

// ---------------------------------------------------------------- Telegram

export async function api(
  cfg: DoorConfig,
  method: string,
  body: Record<string, unknown> = {},
  timeoutMs = cfg.apiTimeoutMs,
  signal?: AbortSignal,
): Promise<unknown> {
  const response = await fetch(`${cfg.apiBase}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal:
      signal === undefined
        ? AbortSignal.timeout(timeoutMs)
        : AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]),
  });
  const payload = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    description?: string;
    result?: unknown;
  };
  if (!payload.ok) {
    throw new Error(`${method}: ${payload.description ?? response.status}`);
  }
  return payload.result;
}

const escapeHtml = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function renderTable(rows: string[]): string {
  const cells = (line: string): string[] =>
    line
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cell.trim());

  const body = rows.map(cells);
  const widths: number[] = [];
  for (const row of body) {
    row.forEach((cell, index) => {
      widths[index] = Math.max(widths[index] ?? 0, cell.length);
    });
  }
  return body
    .map((row) =>
      row
        .map((cell, index) => cell.padEnd(widths[index] ?? 0))
        .join(" │ ")
        .trimEnd(),
    )
    .join("\n");
}

const isDivider = (line: string | undefined): boolean =>
  /^\|?[\s:-]*-[\s|:-]*\|?$/.test(line ?? "") && /^[\s|:-]+$/.test(line ?? "");

export function toTelegramHtml(markdown: string): string {
  const blocks: string[] = [];
  const hold = (html: string): string => {
    blocks.push(html);
    return `\u0000${blocks.length - 1}\u0000`;
  };

  let text = markdown.replace(/```[a-zA-Z0-9+#-]*\n?([\s\S]*?)```/g, (_match, code: string) =>
    hold(`<pre>${escapeHtml(code.replace(/\n$/, ""))}</pre>`),
  );

  const lines = text.split("\n");
  const out: string[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const header = lines[index] ?? "";
    if (header.includes("|") && isDivider(lines[index + 1])) {
      const rows = [header];
      let next = index + 2;
      while (next < lines.length && (lines[next] ?? "").includes("|") && (lines[next] ?? "").trim() !== "") {
        rows.push(lines[next] ?? "");
        next += 1;
      }
      out.push(hold(`<pre>${escapeHtml(renderTable(rows))}</pre>`));
      index = next - 1;
      continue;
    }
    out.push(header);
  }
  text = out.join("\n");

  text = escapeHtml(text);
  text = text.replace(/`([^`\n]+)`/g, "<code>$1</code>");
  text = text.replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>");
  text = text.replace(/(^|[^*\w])\*([^*\n]+)\*/g, "$1<i>$2</i>");
  text = text.replace(/^#{1,6}\s+(.+)$/gm, "<b>$1</b>");
  text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');
  text = text.replace(/\u0000(\d+)\u0000/g, (_match, index: string) => blocks[Number(index)] ?? "");
  return text;
}

export function chunk(text: string, max = 4096): string[] {
  const chunks: string[] = [];
  let rest = text;
  while (rest.length > max) {
    let cut = rest.lastIndexOf("\n", max);
    if (cut < max / 2) cut = max;
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut).replace(/^\n/, "");
  }
  if (rest.trim() !== "") chunks.push(rest);
  return chunks;
}

export async function sendReply(
  cfg: DoorConfig,
  chatId: number,
  text: string,
  log: (line: string) => void,
): Promise<void> {
  const parts = chunk(text, cfg.maxMessageChars);
  let sent = 0;
  let plain = false;
  for (const part of parts) {
    try {
      await api(cfg, "sendMessage", {
        chat_id: chatId,
        text: plain ? part : toTelegramHtml(part),
        ...(plain ? {} : { parse_mode: "HTML" }),
        disable_web_page_preview: true,
      });
    } catch (error) {
      if (plain) {
        log(`reply delivery failed on part ${sent + 1}/${parts.length}: ${oneLine((error as Error).message)}`);
        return;
      }
      log(
        `markup rejected on part ${sent + 1}/${parts.length} (${oneLine((error as Error).message)}); sending plain for the rest`,
      );
      plain = true;
      try {
        await api(cfg, "sendMessage", {
          chat_id: chatId,
          text: part,
          disable_web_page_preview: true,
        });
      } catch (retry) {
        log(
          `reply delivery failed on part ${sent + 1}/${parts.length}: ${oneLine((retry as Error).message)}`,
        );
        return;
      }
    }
    sent += 1;
  }
  log(`reply delivered to chat ${chatId} (${parts.length} message(s), ${text.length} chars)`);
}

// The load guard parses a candidate and resolves its imports without executing
// it, so a candidate is refused before it can replace a working process.
export function loads(path: string, log: (line: string) => void): boolean {
  if (!existsSync(path)) return true;
  return parseCheck(path, (line) => log(`reload candidate ${line}`));
}
