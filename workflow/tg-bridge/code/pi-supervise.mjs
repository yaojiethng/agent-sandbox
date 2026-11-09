#!/usr/bin/env node
// workflow/tg-bridge/code/pi-supervise.mjs
//
// The container's main process in serve mode: run the bridge, restart it when
// it exits, and never exit itself.
//
// It is spawned as an argv array from the compose command, so no shell parses
// it -- there is no variable expansion and no quoting to get wrong. It holds no
// pty and no session state: the bridge owns the agent, and the agent owns the
// conversation through its session id, so any exit here costs one restart.
//
// The bridge and its agent are one process group. When the bridge goes, the
// group goes: a restart must not leave the old agent polling a session the new
// bridge is about to open. The tree copy wins over the baked one, and a copy
// that does not parse is skipped rather than run, so a broken edit falls back
// to the last good bridge instead of crash-looping.

import { execFileSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";

const CANDIDATES = [
  "/home/agentuser/sandbox/workflow/tg-bridge/code/telegram-bridge.mjs",
  "/opt/sandbox/bin/telegram-bridge.mjs",
];

const MIN_DELAY_MS = 1000;
const MAX_DELAY_MS = 30000;
const HEALTHY_MS = 60000;

let delay = MIN_DELAY_MS;
let current;

function log(message) {
  console.error(`pi-supervise: ${message}`);
}

// A bridge that cannot be parsed cannot be run. `node --check` parses without
// executing, so the check costs milliseconds and never starts a session.
function loads(path) {
  try {
    execFileSync(process.execPath, ["--check", path], { stdio: ["ignore", "ignore", "pipe"] });
    return true;
  } catch (error) {
    const detail =
      String(error.stderr ?? error.message)
        .split("\n")
        .map((line) => line.trim())
        .find((line) => line !== "" && /Error/.test(line)) ?? "does not parse";
    log(`${path} does not load (${detail}); skipping it`);
    return false;
  }
}

// Re-resolved on every start, so a fixed tree file is picked up by the next
// restart without touching the image.
function chooseBridge() {
  for (const path of CANDIDATES) {
    if (existsSync(path) && loads(path)) return path;
  }
  return undefined;
}

// The child is a process-group leader, so its pid is the group id. The bridge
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

function run() {
  const bridge = chooseBridge();
  if (bridge === undefined) {
    log("no bridge file found; retrying");
    setTimeout(run, MAX_DELAY_MS);
    return;
  }

  const startedAt = Date.now();
  const child = spawn(process.execPath, [bridge], { stdio: "inherit", detached: true });
  current = child;
  log(`bridge started (${bridge}, pid ${child.pid})`);

  child.on("exit", (code, signal) => {
    current = undefined;
    // Reap before restarting: the agent is in this group, and a new bridge
    // opening the same session must not race the one that is going away.
    stopGroup(child.pid);
    const lived = Date.now() - startedAt;
    // A bridge that ran long enough to do work earns a fast restart; one that
    // died immediately is backing off so a bad token or syntax error cannot
    // fill the log a thousand times a minute.
    delay = lived > HEALTHY_MS ? MIN_DELAY_MS : Math.min(delay * 2, MAX_DELAY_MS);
    log(`bridge exited (${signal ?? code}) after ${Math.round(lived / 1000)}s; restarting in ${delay}ms`);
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
