#!/usr/bin/env node
// workflow/tg-bridge/code/pi-supervise.mjs
//
// The container's main process in serve mode: choose one door implementation,
// run it, restart it when it exits, and never exit itself.
//
// It is spawned as an argv array from the compose command, so no shell parses
// it -- there is no variable expansion and no quoting to get wrong. It holds no
// pty and no session state: the door owns the agent, and the agent owns the
// conversation through its session id, so any exit here costs one restart.
//
// The door and its agent are one process group. When the door goes, the group
// goes: a restart must not leave the old agent polling a session the new door
// is about to open. The tree copy wins over the baked one, and a copy that does
// not load is skipped rather than run, so a broken edit or an uninstalled
// dependency falls back to the last good door instead of crash-looping.
//
// The implementation is v1 unless <state>/impl names one. The door writes that
// file on an `impl` request and exits, so the switch is the ordinary reload
// path and the supervisor resolves it on the next start. The chosen component's
// own identity file says what was actually started; the environment is not
// consulted for it.

import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { loads } from "./load-check.mjs";

const STATE_DIR = process.env.TELEGRAM_STATE_DIR ?? "/home/agentuser/.pi/telegram";
const ROOT = process.env.TG_BRIDGE_ROOT ?? "/home/agentuser/sandbox/workflow/tg-bridge";
const BAKED = process.env.TG_BRIDGE_BAKED ?? "/opt/sandbox/bin";
const ENTRIES = { v1: "telegram-bridge.mjs", v2: "telegram-bridge.ts" };

const MIN_DELAY_MS = 1000;
const MAX_DELAY_MS = 30000;
const HEALTHY_MS = 60000;

let delay = MIN_DELAY_MS;
let current;

function log(message) {
  console.error(`pi-supervise: ${message}`);
}

function validImpl(value) {
  return value === "v1" || value === "v2" ? value : undefined;
}

// The durable choice, read on every start so an `impl` request needs no
// supervisor restart. There is no environment input: a configuration value is
// not evidence of what runs, and the component states that itself.
function chosenImpl() {
  try {
    return validImpl(readFileSync(join(STATE_DIR, "impl"), "utf8").trim()) ?? "v1";
  } catch {
    return "v1";
  }
}

// The chosen implementation is tried first in the tree and then baked; the
// other implementation is the fallback, so a broken v2 edit still leaves a door
// that can reach the chat. Each candidate carries the identity file that sits
// beside its entry, and the identity -- not the folder name -- is what the
// supervisor reports.
function candidates(impl) {
  const order = impl === "v2" ? ["v2", "v1"] : ["v1", "v2"];
  const list = [];
  for (const one of order) {
    for (const base of [join(ROOT, "code", one), join(BAKED, one)]) {
      list.push({ expected: one, entry: join(base, ENTRIES[one]), identity: join(base, "identity.mjs") });
    }
  }
  // The pre-split image keeps its bridge here; the shim delegates to v1 and has
  // no identity of its own.
  list.push({ expected: undefined, entry: join(BAKED, "telegram-bridge.mjs"), identity: undefined });
  return list;
}

async function readIdentity(path) {
  if (path === undefined || !existsSync(path)) return undefined;
  try {
    const module = await import(pathToFileURL(path).href);
    const identity = module.IDENTITY;
    if (identity === null || typeof identity !== "object" || typeof identity.impl !== "string") {
      log(`${path} carries no identity; skipping it`);
      return undefined;
    }
    return identity;
  } catch (error) {
    const detail = String(error.message ?? error).split("\n")[0];
    log(`${path} does not load (${detail}); skipping it`);
    return undefined;
  }
}

// Re-resolved on every start, so a fixed tree file is picked up by the next
// restart without touching the image.
async function chooseBridge(impl) {
  for (const candidate of candidates(impl)) {
    if (!existsSync(candidate.entry) || !loads(candidate.entry, log)) continue;
    if (candidate.identity === undefined) return { path: candidate.entry, impl: "v1" };
    const identity = await readIdentity(candidate.identity);
    if (identity === undefined) continue;
    if (candidate.expected !== undefined && identity.impl !== candidate.expected) {
      log(`${candidate.identity} says ${identity.impl}, not ${candidate.expected}; skipping it`);
      continue;
    }
    return { path: candidate.entry, impl: identity.impl, identity };
  }
  return undefined;
}

// The child is a process-group leader, so its pid is the group id. The door
// removes its own agent on a clean exit; this is the guard for the exit that
// did not get the chance.
function stopGroup(pgid) {
  if (pgid === undefined) return;
  const signal = (name) => {
    try {
      process.kill(-pgid, name);
    } catch {
      // The group is already gone.
    }
  };
  signal("SIGTERM");
  setTimeout(() => signal("SIGKILL"), 2000).unref();
}

async function run() {
  const wanted = chosenImpl();
  const chosen = await chooseBridge(wanted);
  if (chosen === undefined) {
    log("no door file found; retrying");
    setTimeout(run, MAX_DELAY_MS);
    return;
  }

  const startedAt = Date.now();
  const child = spawn(process.execPath, [chosen.path], { stdio: "inherit", detached: true });
  current = child;
  log(`door started (${chosen.impl}, ${chosen.path}, pid ${child.pid})`);

  child.on("exit", (code, signal) => {
    current = undefined;
    // Reap before restarting: the agent is in this group, and a new door
    // opening the same session must not race the one that is going away.
    stopGroup(child.pid);
    const lived = Date.now() - startedAt;
    // A door that ran long enough to do work earns a fast restart; one that
    // died immediately is backing off so a bad token or syntax error cannot
    // fill the log a thousand times a minute.
    delay = lived > HEALTHY_MS ? MIN_DELAY_MS : Math.min(delay * 2, MAX_DELAY_MS);
    log(`door exited (${signal ?? code}) after ${Math.round(lived / 1000)}s; restarting in ${delay}ms`);
    setTimeout(run, delay);
  });
}

for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => {
    log(`${signal}: stopping`);
    stopGroup(current?.pid);
    process.exit(0);
  });
}

run();
