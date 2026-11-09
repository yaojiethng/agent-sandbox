#!/usr/bin/env node
// workflow/tg-bridge/code/telegram-bridge.mjs
//
// Telegram <-> a pi session running in RPC mode.
//
// There is no terminal anywhere in this path. The bridge starts
// `pi --mode rpc --session-id <id>`, sends each Telegram message as a `prompt`
// command, and turns the session's `message_update` text deltas into one
// Telegram message per completed assistant message. A `prompt` response is an
// acknowledgement -- accepted, queued or handled -- so a message that did not
// reach the agent is visible as a failed command rather than as silence.
//
// The session id is configured, never inferred. Every container of this project
// shares one session directory, so choosing a transcript by recency delivered
// one conversation's text into another conversation's chat. This bridge never
// reads a transcript at all.
//
// Binding: the first message carrying the pairing code binds the *user* id, not
// the chat, so switching chats keeps the binding and replies follow the chat
// the operator last used.
//
// One poller: a bot token must have exactly one getUpdates caller. The bridge
// holds a lock in the shared state directory and waits rather than competing,
// because two pollers silently split updates between them.
//
// One reader: the bridge forwards chat text and interprets none of it. Commands
// are the agent's -- `/tg-bridge` and its siblings are prompt templates that pi
// resolves -- and a lifecycle change reaches the door as a request file in
// `requests/`. The door drains that directory, applies each request at an
// `agent_settled` boundary, and owns every session and routing write.
//
// A restart is visible: a run marker in the state directory tells a start from
// a restart, and a restart is announced to the bound chat with the branch, the
// session, the agent's pid and the project.

import { execFileSync, spawn } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  watch,
  writeFileSync,
} from "node:fs";
import { hostname } from "node:os";
import { join } from "node:path";

import { IDENTITY } from "./identity.mjs";

const STATE_DIR = process.env.TELEGRAM_STATE_DIR ?? "/home/agentuser/.pi/telegram";
const SESSION_ID = process.env.TELEGRAM_SESSION_ID ?? "telegram";
const PROJECT_DIR = process.env.TELEGRAM_PROJECT_DIR ?? "/home/agentuser/sandbox";
// The bridge keeps its conversations in its own directory. Every container of
// this project shares the agent session directory, so a bridge that used it
// would resume whichever conversation another container last touched. Inside
// the mounted state directory the conversations survive a container, and a
// later migration into the agent's own set is a file move.
const SESSION_DIR = process.env.TELEGRAM_SESSION_DIR ?? "";
const PI_BIN = process.env.TELEGRAM_PI_BIN ?? "pi";

// A dispatch from this chat is a run the chat owns: its record and pulse live
// under the state directory, so a restarted door can read them instead of
// rediscovering the work.
process.env.DISPATCH_STATE_DIR ??= join(STATE_DIR, "dispatch");

const TOKEN = process.env.TELEGRAM_BOT_TOKEN ?? "";
const PAIRING_CODE = (process.env.TELEGRAM_PAIR_CODE ?? "").trim();

const BINDING_FILE = join(STATE_DIR, "binding.json");
const RUN_FILE = join(STATE_DIR, "run.json");
const LOCK_FILE = join(STATE_DIR, "bridge.lock");
const RELOAD_FILE = join(STATE_DIR, "reload");
const IMPL_FILE = join(STATE_DIR, "impl");
const OFFSET_FILE = join(STATE_DIR, "offset.json");
const LOG_FILE = join(STATE_DIR, "bridge.log");
const INBOX_DIR = join(STATE_DIR, "inbox");
// The conversation this bridge continues. session.json wins over the
// environment so an operator can point the bridge at another conversation and
// reload, without recreating the container.
const SESSION_FILE = join(STATE_DIR, "session.json");
// The durable request channel. The agent publishes one file per request; the
// door drains the directory and owns every state change.
const REQUESTS_DIR = join(STATE_DIR, "requests");
const SESSIONS_FILE = join(STATE_DIR, "sessions.json");
const CONTROL_LOG = join(STATE_DIR, "control.jsonl");
const HOST = hostname();
const STARTED_AT = new Date().toISOString();

// The base is overridable so the bridge can be exercised against a local fake
// Telegram; the default is the real API.
const API_BASE = `${process.env.TELEGRAM_API_BASE ?? "https://api.telegram.org"}/bot${TOKEN}`;
const API_TIMEOUT_MS = 45000;
const POLL_TIMEOUT_S = 25;
// A killed bridge leaves its lock behind. The window is short so the next
// bridge takes over quickly; a clean stop removes the lock outright.
const LOCK_STALE_MS = 15000;
const LOCK_REFRESH_MS = 3000;
const MAX_MESSAGE_CHARS = 4000;
const PI_RESTART_MS = 1000;

let logWriteFailed = false;

function log(...args) {
  const line = `telegram-bridge: ${args.join(" ")}`;
  console.error(line);
  try {
    mkdirSync(STATE_DIR, { recursive: true });
    if (existsSync(LOG_FILE) && statSync(LOG_FILE).size > 256 * 1024) {
      writeFileSync(LOG_FILE, "");
    }
    appendFileSync(LOG_FILE, `${new Date().toISOString()} ${line}\n`);
  } catch (error) {
    // A log that cannot be written must not take the bridge with it, but the
    // operator has to learn it once: a bridge whose log is missing looks like a
    // bridge that never started.
    if (!logWriteFailed) {
      logWriteFailed = true;
      console.error(`telegram-bridge: cannot write ${LOG_FILE} (${error.code}); logging to the container only`);
    }
  }
}

// A code must exist at every start. An absent TELEGRAM_PAIR_CODE used to mean
// "refuse every message", which leaves a working bot that can never be bound.
// Without one, each start mints a fresh code: the container's log is the only
// place it is printed, so it is a secret only to someone who cannot read that.
const PAIRING_CODE_AT_START =
  PAIRING_CODE !== "" ? PAIRING_CODE : String(Math.floor(100000 + Math.random() * 900000));

const readJson = (path, fallback) => {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fallback;
  }
};

const writeJson = (path, value) => {
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
};

// ---------------------------------------------------------------- Telegram

async function api(method, body = {}, timeoutMs = API_TIMEOUT_MS) {
  const response = await fetch(`${API_BASE}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const payload = await response.json().catch(() => ({}));
  if (!payload.ok) {
    throw new Error(`${method}: ${payload.description ?? response.status}`);
  }
  return payload.result;
}

// Telegram renders HTML with a small tag set, and rejects a message whose tags
// do not parse. MarkdownV2 is stricter still: one unescaped character fails the
// whole message. So the reply is converted to HTML, and a part Telegram refuses
// is resent as plain text rather than lost.
const escapeHtml = (text) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// A GFM table has no Telegram equivalent in either parse mode, so it becomes
// monospaced text with its columns padded to line up. Drawn as a block, it
// survives as a table; left alone, it reads as a wall of pipes.
function renderTable(rows) {
  const cells = (line) =>
    line
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cell.trim());

  const body = rows.map(cells);
  const widths = [];
  for (const row of body) {
    row.forEach((cell, index) => {
      widths[index] = Math.max(widths[index] ?? 0, cell.length);
    });
  }
  return body
    .map((row) =>
      row
        .map((cell, index) => cell.padEnd(widths[index]))
        .join(" │ ")
        .trimEnd(),
    )
    .join("\n");
}

const isDivider = (line) =>
  /^\|?[\s:-]*-[\s|:-]*\|?$/.test(line ?? "") && /^[\s|:-]+$/.test(line ?? "");

function toTelegramHtml(markdown) {
  const blocks = [];
  const hold = (html) => {
    blocks.push(html);
    return `\u0000${blocks.length - 1}\u0000`;
  };

  // Fenced code first: its content must not be reformatted, and a table drawn
  // inside one is already monospaced.
  let text = markdown.replace(/```[a-zA-Z0-9+#-]*\n?([\s\S]*?)```/g, (_match, code) =>
    hold(`<pre>${escapeHtml(code.replace(/\n$/, ""))}</pre>`),
  );

  // Then tables, matched a line at a time so the divider row anchors them.
  const lines = text.split("\n");
  const out = [];
  for (let index = 0; index < lines.length; index += 1) {
    const header = lines[index];
    if (header.includes("|") && isDivider(lines[index + 1])) {
      const rows = [header];
      let next = index + 2;
      while (next < lines.length && lines[next].includes("|") && lines[next].trim() !== "") {
        rows.push(lines[next]);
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
  text = text.replace(/\u0000(\d+)\u0000/g, (_match, index) => blocks[Number(index)]);
  return text;
}

function chunk(text) {
  const chunks = [];
  let rest = text;
  while (rest.length > MAX_MESSAGE_CHARS) {
    let cut = rest.lastIndexOf("\n", MAX_MESSAGE_CHARS);
    if (cut < MAX_MESSAGE_CHARS / 2) cut = MAX_MESSAGE_CHARS;
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut).replace(/^\n/, "");
  }
  if (rest.trim() !== "") chunks.push(rest);
  return chunks;
}

let binding = readJson(BINDING_FILE, null);
let sessions = readJson(SESSIONS_FILE, {});

const oneLine = (value, max = 90) => String(value).replace(/\s+/g, " ").trim().slice(0, max);

// The name of the session the agent is in, when the registry knows one. The
// registry is the door's mapping from a name to a session, so a switch can name
// its destination.
function sessionName() {
  const entry = Object.entries(sessions).find(([, value]) => value.id === agentSession);
  return entry === undefined ? "" : entry[0];
}

// The branch and commit the session is working on, read once per report. A
// project that is not a git tree is a fact to state, not an error to raise.
function projectRevision() {
  try {
    const read = (args) =>
      execFileSync("git", ["-C", PROJECT_DIR, ...args], { encoding: "utf8", timeout: 2000 }).trim();
    return `${read(["rev-parse", "--abbrev-ref", "HEAD"])} @ ${read(["rev-parse", "--short", "HEAD"])}`;
  } catch {
    return "unknown (git could not read the project)";
  }
}

// The revision this process loaded, not the one on disk. A hot edit moves the
// tree while the running code stays put, and that gap is what a compatibility
// record has to show.
function codeRevision() {
  try {
    const read = (args) =>
      execFileSync("git", ["-C", PROJECT_DIR, ...args], { encoding: "utf8", timeout: 2000 }).trim();
    return `${read(["rev-parse", "--abbrev-ref", "HEAD"])}@${read(["rev-parse", "--short", "HEAD"])}`;
  } catch {
    return "unknown";
  }
}

const loadedRevision = codeRevision();

// The holder's identity, written into the lock and refreshed with it, so a
// waiter can name a live holder instead of guessing from a bare pid.
function lockRecord() {
  return `${JSON.stringify({
    pid: process.pid,
    host: HOST,
    session: SESSION_ID,
    revision: loadedRevision,
    startedAt: STARTED_AT,
  })}\n`;
}

function readLock() {
  try {
    const raw = readFileSync(LOCK_FILE, "utf8").trim();
    if (raw === "") return null;
    if (!raw.startsWith("{")) return { pid: raw };
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// Published by rename, so a waiter reading while the holder refreshes sees the
// old complete record or the new one, never a truncated one.
function writeLock() {
  const temporary = `${LOCK_FILE}.${process.pid}.tmp`;
  writeFileSync(temporary, lockRecord());
  renameSync(temporary, LOCK_FILE);
}

// `node --check` parses without executing, so a candidate is refused before it
// can replace a working process.
function loads(path) {
  if (!existsSync(path)) return true;
  try {
    execFileSync(process.execPath, ["--check", path], { stdio: ["ignore", "ignore", "pipe"] });
    return true;
  } catch (error) {
    log(`reload candidate ${path} does not load: ${oneLine(error.stderr ?? error.message)}`);
    return false;
  }
}

// One report serves the bind reply, the reconnect notice and `status`, so the
// three cannot drift apart.
function statusReport(title, extra = []) {
  const name = sessionName();
  return [
    title,
    "",
    `branch   ${projectRevision()}`,
    `session  ${name === "" ? agentSession : `${name} (${agentSession})`}`,
    `agent    ${agentPid === 0 ? "starting" : `running (pid ${agentPid})`}`,
    `door     pid ${process.pid} on ${HOST}, loaded ${loadedRevision}`,
    `impl     ${IDENTITY.impl}`,
    ...extra,
    `project  ${PROJECT_DIR}`,
  ].join("\n");
}

// Generation and delivery are separate events: a reply can be produced and never
// arrive, which is the failure a single "reply" line would hide.
async function reply(text) {
  const chatId = binding?.lastChatId;
  if (chatId === undefined) {
    log("reply not sent: no bound chat");
    return;
  }
  const parts = chunk(text);
  let sent = 0;
  let plain = false;
  for (const part of parts) {
    // A part is converted on its own, because a chunk boundary can split a
    // block; a part that Telegram refuses is not lost, it is sent as text.
    try {
      await api("sendMessage", {
        chat_id: chatId,
        text: plain ? part : toTelegramHtml(part),
        ...(plain ? {} : { parse_mode: "HTML" }),
        disable_web_page_preview: true,
      });
    } catch (error) {
      if (plain) {
        log(`reply delivery failed on part ${sent + 1}/${parts.length}: ${oneLine(error.message)}`);
        return;
      }
      log(`markup rejected on part ${sent + 1}/${parts.length} (${oneLine(error.message)}); sending plain for the rest`);
      plain = true;
      try {
        await api("sendMessage", { chat_id: chatId, text: part, disable_web_page_preview: true });
      } catch (retry) {
        log(`reply delivery failed on part ${sent + 1}/${parts.length}: ${oneLine(retry.message)}`);
        return;
      }
    }
    sent += 1;
  }
  log(`[${elapsed()}s] reply delivered to chat ${chatId} (${parts.length} message(s), ${text.length} chars)`);
}

// ---------------------------------------------------------------- the agent

let agent = null;
let busy = false;
let assistantText = "";
let agentSession = SESSION_ID;
let agentPid = 0;
let turnStartedAt = 0;
let lastStep = "starting";
let stepCount = 0;

const elapsed = () => (turnStartedAt === 0 ? 0 : Math.round((Date.now() - turnStartedAt) / 1000));

function step(label) {
  lastStep = label;
  stepCount += 1;
  log(`[${elapsed()}s] ${label}`);
}

const pendingCommands = new Map();
let commandSeq = 0;

function failPending(reason) {
  for (const entry of pendingCommands.values()) entry.reject(new Error(reason));
  pendingCommands.clear();
}

// One control command in flight per call, correlated by id. The response is the
// verdict the request handler needs; a prompt carries its id but not this map.
function sendCommand(command, timeoutMs = 5000) {
  if (agent === null) return Promise.reject(new Error("the agent is not running"));
  const id = `ctl-${++commandSeq}`;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pendingCommands.delete(id);
      reject(new Error(`${command.type} timed out`));
    }, timeoutMs);
    timer.unref();
    pendingCommands.set(id, {
      resolve: (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      reject: (error) => {
        clearTimeout(timer);
        reject(error);
      },
    });
    agent.stdin.write(`${JSON.stringify({ ...command, id })}\n`);
  });
}

function startAgent() {
  const sessionId = readJson(SESSION_FILE, null)?.id ?? SESSION_ID;
  agentSession = sessionId;
  const args = ["--mode", "rpc", "--session-id", sessionId];
  if (SESSION_DIR !== "") args.push("--session-dir", SESSION_DIR);
  const child = spawn(PI_BIN, args, {
    cwd: PROJECT_DIR,
    stdio: ["pipe", "pipe", "pipe"],
  });
  agent = child;
  agentPid = child.pid ?? 0;
  log(`agent started (session ${sessionId}, pid ${child.pid})`);

  // Records are separated by LF only. A readline-style splitter would also cut
  // on U+2028 and U+2029, which are legal inside JSON strings.
  let buffer = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (data) => {
    buffer += data;
    let newline = buffer.indexOf("\n");
    while (newline !== -1) {
      const line = buffer.slice(0, newline).replace(/\r$/, "");
      buffer = buffer.slice(newline + 1);
      if (line.trim() !== "") onRecord(line);
      newline = buffer.indexOf("\n");
    }
  });

  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (data) => {
    for (const line of String(data).split("\n")) {
      if (line.trim() !== "") log(`agent: ${oneLine(line, 160)}`);
    }
  });

  const restart = (why) => {
    if (agent !== child) return;
    agent = null;
    busy = false;
    failPending("the agent exited before answering");
    log(`${why}; restarting the agent`);
    setTimeout(startAgent, PI_RESTART_MS);
  };
  child.on("exit", (code, signal) => restart(`agent exited (${signal ?? code})`));
  child.on("error", (error) => restart(`agent failed to start: ${error.message}`));
}

// ---------------------------------------------------------------- stopping

let shuttingDown = false;

// The agent is this process's child; killing it here and waiting for the exit
// keeps one agent per session when the bridge is replaced.
function stopAgent() {
  const child = agent;
  agent = null;
  busy = false;
  if (child === null || child.exitCode !== null || child.signalCode !== null) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      try {
        child.kill("SIGKILL");
      } catch {
        // Already gone.
      }
    }, 2000);
    child.once("exit", done);
    try {
      child.kill("SIGTERM");
    } catch {
      done();
    }
  });
}

async function shutdown(why) {
  if (shuttingDown) return;
  shuttingDown = true;
  log(`${why}: stopping the agent and releasing the lock`);
  await stopAgent();
  if (holdsLock) {
    try {
      rmSync(LOCK_FILE, { force: true });
    } catch {
      // The lock is a courtesy; a missing file is the desired end state.
    }
  }
  log(`${why}: bridge exiting`);
  process.exit(0);
}

// ---------------------------------------------------------------- channel

// The registry maps a name the operator chose to a session the agent created.
// It is the door's mapping, so a request can name its destination.
function rememberSession(name, state) {
  for (const [key, value] of Object.entries(sessions)) {
    if (value.id === state.sessionId) delete sessions[key];
  }
  sessions[name] = { id: state.sessionId, file: state.sessionFile };
  writeJson(SESSIONS_FILE, sessions);
}

function bindChat(name) {
  if (binding === null) return;
  binding.chatSessions = { ...(binding.chatSessions ?? {}), [String(binding.lastChatId)]: name };
  writeJson(BINDING_FILE, binding);
}

async function useSession(name) {
  const entry = sessions[name];
  if (entry === undefined) {
    const known = Object.keys(sessions).join(", ") || "none";
    void reply(`No session named ${name}. Known: ${known}.`);
    return;
  }
  if (entry.id === agentSession) {
    bindChat(name);
    void reply(`Already on ${name}.`);
    return;
  }
  const result = await sendCommand({ type: "switch_session", sessionPath: entry.file });
  if (result.cancelled === true) {
    void reply(`The agent refused the switch to ${name}.`);
    return;
  }
  agentSession = entry.id;
  writeJson(SESSION_FILE, { id: entry.id, name });
  bindChat(name);
  void reply(statusReport(`Switched to ${name}.`));
}

async function startSession(name) {
  if (sessions[name] !== undefined) return useSession(name);
  await sendCommand({ type: "new_session" });
  const state = await sendCommand({ type: "get_state" });
  await sendCommand({ type: "set_session_name", name });
  agentSession = state.sessionId;
  rememberSession(name, state);
  writeJson(SESSION_FILE, { id: state.sessionId, name });
  bindChat(name);
  void reply(statusReport(`Started ${name}.`));
}

async function renameSession(name) {
  const state = await sendCommand({ type: "get_state" });
  await sendCommand({ type: "set_session_name", name });
  rememberSession(name, state);
  writeJson(SESSION_FILE, { id: state.sessionId, name });
  void reply(statusReport(`Named this session ${name}.`));
}

// The switch the supervisor reads on its next start. Written before the exit so
// a door that dies on the way out still leaves the choice behind.
function requestImpl(target) {
  const temporary = join(STATE_DIR, `.impl.${process.pid}.tmp`);
  writeFileSync(temporary, `${target}\n`);
  renameSync(temporary, IMPL_FILE);
}

// A request is applied only at a boundary the door owns: the agent is running
// and idle. The file is the durable record until it is applied.
async function applyRequest(request) {
  const { op, args = {} } = request;
  if ((op === "session" || op === "new" || op === "name") && !args.name) {
    void reply(`[bridge] ${op} needs a name.`);
    return "done";
  }
  try {
    switch (op) {
      case "status":
        void reply(statusReport("Status."));
        return "done";
      case "session":
        await useSession(args.name);
        return "done";
      case "new":
        await startSession(args.name);
        return "done";
      case "name":
        await renameSession(args.name);
        return "done";
      case "compact":
        await sendCommand(
          { type: "compact", ...(args.instructions ? { customInstructions: args.instructions } : {}) },
          180000,
        );
        void reply("Compaction finished.");
        return "done";
      case "impl": {
        const target = String(args.impl ?? "");
        if (target !== "v1" && target !== "v2") {
          void reply("[bridge] impl needs v1 or v2.");
          return "done";
        }
        requestImpl(target);
        await reply(`Next start runs ${target}.`);
        void shutdown("impl switch");
        return "done";
      }
      case "reload":
        void shutdown("requested reload");
        return "done";
      default:
        void reply(`[bridge] unknown request: ${op}`);
        return "done";
    }
  } catch (error) {
    log(`request ${request.id ?? "?"} (${op}) failed: ${oneLine(error.message)}`);
    if (agent === null) return "retry";
    void reply(`[bridge] ${op} failed: ${oneLine(error.message)}`);
    return "done";
  }
}

// One line per applied request, so a reader can reconstruct who asked for what,
// from which revision, and what the door was running when it applied it.
function auditRequest(request, outcome) {
  try {
    if (existsSync(CONTROL_LOG) && statSync(CONTROL_LOG).size > 256 * 1024) {
      writeFileSync(CONTROL_LOG, "");
    }
    appendFileSync(
      CONTROL_LOG,
      `${JSON.stringify({
        at: new Date().toISOString(),
        id: request.id ?? null,
        op: request.op,
        args: request.args ?? {},
        by: request.by ?? "unknown",
        host: request.host ?? "unknown",
        session: request.session ?? "unknown",
        revision: request.revision ?? "unknown",
        door: { pid: process.pid, host: HOST, revision: loadedRevision, tree: codeRevision() },
        outcome,
      })}\n`,
    );
  } catch (error) {
    log(`control audit failed: ${oneLine(error.message)}`);
  }
}

let draining = false;
let drainAgain = false;

async function drainRequests() {
  if (draining) {
    drainAgain = true;
    return;
  }
  if (busy || agent === null) return;
  draining = true;
  try {
    const names = readdirSync(REQUESTS_DIR)
      .filter((name) => name.endsWith(".json"))
      .sort();
    for (const name of names) {
      if (busy || agent === null) break;
      const path = join(REQUESTS_DIR, name);
      const request = readJson(path, null);
      if (request === null || typeof request.op !== "string") {
        log(`discarding unreadable request ${name}`);
        rmSync(path, { force: true });
        continue;
      }
      log(`applying request ${request.id ?? name} (${request.op})`);
      const outcome = await applyRequest(request);
      auditRequest(request, outcome);
      if (outcome === "retry") break;
      rmSync(path, { force: true });
    }
  } catch (error) {
    log(`request drain failed: ${oneLine(error.message)}`);
  } finally {
    draining = false;
  }
  if (drainAgain) {
    drainAgain = false;
    void drainRequests();
  }
}

function onRecord(line) {
  let record;
  try {
    record = JSON.parse(line);
  } catch {
    return log(`unparsed agent record: ${oneLine(line, 120)}`);
  }

  switch (record.type) {
    case "turn_start":
      turnStartedAt = Date.now();
      return step("turn started");
    case "tool_execution_start":
      return step(`tool ${record.toolName}: ${oneLine(JSON.stringify(record.args ?? {}))}`);
    case "tool_execution_end": {
      const output = (record.result?.content ?? []).find((block) => block.type === "text")?.text;
      const status = record.isError === true ? "failed" : "ok";
      return step(
        `tool ${record.toolName} ${status} in ${Math.round((record.durationMs ?? 0) / 1000)}s` +
          (output === undefined ? "" : `: ${oneLine(output, 60)}`),
      );
    }
    case "turn_end": {
      step(`turn ended (${(record.toolResults ?? []).length} tool result(s))`);
      turnStartedAt = 0;
      stepCount = 0;
      return;
    }
    case "error": {
      const message = record.error?.message ?? record.reason ?? "unknown error";
      return step(`error: ${oneLine(message)}`);
    }
    case "message_update": {
      const event = record.assistantMessageEvent;
      if (event?.type === "text_delta") assistantText += event.delta;
      return;
    }
    case "message_end": {
      const text = assistantText.trim();
      assistantText = "";
      if (text === "") return;
      log(`[${elapsed()}s] reply generated (${text.length} chars, ${stepCount} step(s)): ${oneLine(text, 80)}`);
      return void reply(text);
    }
    case "agent_settled":
      busy = false;
      void drainRequests();
      return;
    case "response": {
      const pending = pendingCommands.get(record.id);
      if (pending !== undefined) {
        pendingCommands.delete(record.id);
        if (record.success === false) pending.reject(new Error(record.error ?? "command rejected"));
        else pending.resolve(record.data ?? {});
        return;
      }
      if (record.success === false) {
        busy = false;
        log(`command rejected: ${oneLine(record.error ?? "unknown error")}`);
        void reply(`[bridge] the agent rejected that: ${record.error ?? "unknown error"}`);
      }
      return;
    }
    default:
      return;
  }
}

let commandId = 0;

function prompt(text) {
  if (agent === null) {
    void reply("[bridge] the agent is restarting; that message was not delivered");
    return;
  }
  const command = { id: `tg-${++commandId}`, type: "prompt", message: text };
  // Steering a running conversation appends after its current tool calls
  // instead of being refused.
  if (busy) command.streamingBehavior = "steer";
  busy = true;
  agent.stdin.write(`${JSON.stringify(command)}\n`);
}

// ---------------------------------------------------------------- lifecycle

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A live holder refreshes this file every few seconds; a dead one stops. The
// wait is indefinite because one bot token has one poller, but it is reported
// at the holder's identity and throttled, so a second session is legible
// instead of a two-second log flood.
let holdsLock = false;

async function holdLock() {
  const since = Date.now();
  let holder = "";
  let reportedAt = 0;
  for (;;) {
    try {
      const age = Date.now() - statSync(LOCK_FILE).mtimeMs;
      if (age < LOCK_STALE_MS) {
        const record = readLock() ?? {};
        const identity = [
          record.pid ? `pid ${record.pid}` : "unknown pid",
          record.host ? `on ${record.host}` : "",
          record.session ? `session ${record.session}` : "",
          record.revision ? `revision ${record.revision}` : "",
        ]
          .filter((part) => part !== "")
          .join(", ");
        const now = Date.now();
        if (identity !== holder || now - reportedAt >= 30000) {
          holder = identity;
          reportedAt = now;
          const waited = Math.round((now - since) / 1000);
          log(
            `another bridge holds the lock (${identity}; refreshed ${Math.round(age / 1000)}s ago, waited ${waited}s); ` +
              "stop that session, or wait for it to exit",
          );
        }
        await sleep(2000);
        continue;
      }
    } catch {
      // No lock yet: this one takes it.
    }
    writeLock();
    holdsLock = true;
    return;
  }
}

// A turn can run for minutes with no output. A heartbeat turns silence into a
// statement that the turn is still going, which is what a spinner would say.
setInterval(() => {
  if (!busy || turnStartedAt === 0) return;
  log(`[${elapsed()}s] still working; last step: ${lastStep}`);
}, 15000).unref();

// The desk door. A message written into the inbox is sent to the agent within a
// second, so an operator with no terminal and no Telegram can still talk to it:
// `make say TEXT="..."` writes one file.
setInterval(() => {
  let files;
  try {
    files = readdirSync(INBOX_DIR).filter((name) => name.endsWith(".json")).sort();
  } catch {
    return;
  }
  for (const name of files) {
    const path = join(INBOX_DIR, name);
    const message = readJson(path, null);
    rmSync(path, { force: true });
    if (typeof message?.text !== "string" || message.text.trim() === "") continue;
    log(`desk: ${message.text.slice(0, 80)}`);
    prompt(message.text);
  }
}, 1000).unref();

// A reload must work even when the bridge is wedged inside a request, so the
// marker is polled by a timer rather than by the Telegram loop. The file that
// would replace this process is parsed first: an edit that does not load is
// refused here, where the running bridge can still keep serving, instead of at
// the supervisor, where the only recovery left is the baked copy.
setInterval(() => {
  if (!existsSync(RELOAD_FILE)) return;
  rmSync(RELOAD_FILE, { force: true });
  const candidate = join(PROJECT_DIR, "workflow/tg-bridge/code/v1/telegram-bridge.mjs");
  if (!loads(candidate)) {
    log("reload refused: the bridge file on disk does not load; this process keeps running");
    return;
  }
  void shutdown("reload");
}, 1000).unref();

// Only the holder refreshes. A waiting bridge that refreshed here would keep
// its own staleness window closed and never take the lock.
setInterval(() => {
  if (!holdsLock) return;
  try {
    writeLock();
  } catch {
    // The lock is a courtesy; failing to refresh it is not fatal.
  }
}, LOCK_REFRESH_MS).unref();

// The bridge drives the agent; it does not own it. Killing a terminal is not
// this process's business, and neither is killing the agent.
// A clean stop is the bridge's job, not the supervisor's alone: the agent is
// this process's child, and the lock records this process. Exiting first would
// leave both behind, so the supervisor would reap a group the bridge still
// claims and the next bridge would wait out a stale lock.
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => void shutdown(signal));
}

async function main() {
  log("starting");

  if (TOKEN === "") {
    log("TELEGRAM_BOT_TOKEN is not set; Telegram is off");
    return;
  }

  const me = await api("getMe").catch((error) => {
    log(`getMe: ${error.message}; Telegram is off`);
    return null;
  });
  if (me === null) return;
  log(`bot @${me.username} up`);

  await holdLock();
  // A marker that outlives the process is what separates a restart from a first
  // start, so the bound chat hears about a restart without being told to ask.
  const previousRun = readJson(RUN_FILE, null);
  const runRecord = {
    startedAt: STARTED_AT,
    pid: process.pid,
    host: HOST,
    session: SESSION_ID,
    revision: loadedRevision,
    impl: IDENTITY.impl,
    supervisorPid: process.ppid,
  };
  writeJson(RUN_FILE, runRecord);
  startAgent();
  mkdirSync(REQUESTS_DIR, { recursive: true });
  watch(REQUESTS_DIR, () => void drainRequests());
  void drainRequests();

  if (binding === null) {
    // Printed on its own line, and logged, because this is the one string the
    // operator has to carry from the container's output to the phone.
    console.log(`PAIRING CODE: ${PAIRING_CODE_AT_START}`);
    log("not bound; send the pairing code from the phone to bind this user");
  } else {
    log(`bound to user ${binding.userId}; replies follow chat ${binding.lastChatId}`);
    if (previousRun !== null) {
      log(`restarted since ${previousRun.startedAt}; reporting the running system to the chat`);
      const changed = previousRun.revision !== loadedRevision || previousRun.host !== HOST;
      const restart = changed
        ? `restart  ${previousRun.revision ?? "unknown"} on ${previousRun.host ?? "unknown"} -> ${loadedRevision} on ${HOST}`
        : "";
      void reply(
        statusReport(
          "Reconnected. The bridge restarted; this chat is live again.",
          restart === "" ? [] : [restart],
        ),
      );
    }
  }

  // A first run drops the backlog: the queue predates the session it would drive.
  const stored = readJson(OFFSET_FILE, null);
  let offset = stored?.offset;
  if (offset === undefined) {
    const pending = await api("getUpdates", { timeout: 0, offset: 0 }).catch(() => []);
    offset = (pending.at(-1)?.update_id ?? -1) + 1;
    writeJson(OFFSET_FILE, { offset });
    log(`dropped ${pending.length} queued update(s) from before this bridge`);
  }

  for (;;) {
    let updates;
    try {
      updates = await api(
        "getUpdates",
        { offset, timeout: POLL_TIMEOUT_S, allowed_updates: ["message"] },
        API_TIMEOUT_MS,
      );
    } catch (error) {
      log(`getUpdates: ${error.message}; retrying`);
      await sleep(3000);
      continue;
    }

    for (const update of updates) {
      offset = update.update_id + 1;
      const message = update.message;
      const text = message?.text?.trim();
      if (!message || !text) continue;

      const userId = message.from?.id;
      if (binding !== null && userId !== binding.userId) {
        log(`ignored a message from user ${userId}`);
        continue;
      }
      if (binding === null) {
        if (text !== PAIRING_CODE_AT_START) {
          log(`ignored an unpaired message from user ${userId}`);
          continue;
        }
        binding = { userId, lastChatId: message.chat.id };
        writeJson(BINDING_FILE, binding);
        log(`bound to user ${userId}; replies follow chat ${message.chat.id}`);
        void reply(
          `${statusReport("Bound. This chat drives the session.")}\n\n` +
            "Send a message and the agent answers here. `/tg-bridge status` reports this card; `/tg-bridge name <n>` names the session.",
        );
        continue;
      }

      binding.lastChatId = message.chat.id;
      writeJson(BINDING_FILE, binding);

      prompt(text);
      log(`accepted message from chat ${message.chat.id} (${text.length} chars)`);
    }

    writeJson(OFFSET_FILE, { offset });
  }
}

await main();
