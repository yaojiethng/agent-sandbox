#!/usr/bin/env node
// workflow/tg-bridge/code/tg-control.mjs
//
// The agent's side of the door's control channel. It publishes one request file
// and returns; the door is the parent and owns the session, the routing and the
// RPC pipe. The request is durable: one written while the door is down is
// applied by its start scan, and a name-keyed operation is safe to replay.

import { execFileSync } from "node:child_process";
import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import { join } from "node:path";

const STATE_DIR = process.env.TELEGRAM_STATE_DIR ?? "/home/agentuser/.pi/telegram";
const PROJECT_DIR = process.env.TELEGRAM_PROJECT_DIR ?? "/home/agentuser/sandbox";
const SESSION_ID = process.env.TELEGRAM_SESSION_ID ?? "telegram";
const REQUESTS_DIR = join(STATE_DIR, "requests");
const OPS = ["status", "name", "session", "new", "compact", "reload", "impl"];

const [op, ...rest] = process.argv.slice(2);
if (!OPS.includes(op)) {
  console.error(`usage: tg-control <${OPS.join("|")}> [text]`);
  process.exit(2);
}

const text = rest.join(" ").trim();
const args = {};
if (op === "name" || op === "session" || op === "new") args.name = text;
if (op === "compact" && text !== "") args.instructions = text;
if (op === "impl") args.impl = text;

const id = `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
const directory = REQUESTS_DIR;
mkdirSync(directory, { recursive: true });
// The requester's identity travels with the request: who asked, from which
// session, and which revision it was running when it asked.
function revision() {
  try {
    const read = (args) =>
      execFileSync("git", ["-C", PROJECT_DIR, ...args], { encoding: "utf8", timeout: 2000 }).trim();
    return `${read(["rev-parse", "--abbrev-ref", "HEAD"])}@${read(["rev-parse", "--short", "HEAD"])}`;
  } catch {
    return "unknown";
  }
}
const request = {
  id,
  op,
  args,
  at: new Date().toISOString(),
  by: "tg-control",
  host: hostname(),
  session: SESSION_ID,
  revision: revision(),
};
// Publish atomically: the door never sees a half-written record.
const temporary = join(directory, `.${id}.tmp`);
writeFileSync(temporary, `${JSON.stringify(request)}\n`);
renameSync(temporary, join(directory, `${id}.json`));
console.log(`requested ${op}${text === "" ? "" : ` ${text}`} (${id})`);
