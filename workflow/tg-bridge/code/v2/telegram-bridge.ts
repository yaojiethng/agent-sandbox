// workflow/tg-bridge/code/telegram-bridge.ts
//
// The door: a Telegram chat in front of one long-running pi session in RPC
// mode. The durable resources live in a Scope; the poller, the request watcher
// and the reload marker are fibers; the request directory is the agent's only
// lifecycle channel.

import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  watch,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { Deferred, Effect } from "effect";

import {
  type AgentHandle,
  type Binding,
  type DoorConfig,
  type SessionEntry,
  api,
  acquireLock,
  codeRevision,
  createAgent,
  loadConfig,
  loads,
  writeImpl,
  logLine,
  oneLine,
  projectRevision,
  readJson,
  refreshLock,
  sendReply,
  writeJson,
} from "./door.ts";
import { IDENTITY } from "./identity.mjs";
import {
  type AuditLine,
  type Request,
  decodeRequest,
  encodeAuditLine,
} from "./records.ts";

interface BridgeState {
  binding: Binding | null;
  sessions: Record<string, SessionEntry>;
  agent: AgentHandle | null;
  assistantText: string;
  turnStartedAt: number;
  lastStep: string;
  stepCount: number;
}

interface DoorContext {
  readonly cfg: DoorConfig;
  readonly state: BridgeState;
  readonly stop: Deferred.Deferred<void>;
  readonly log: (...args: unknown[]) => void;
  reloadRequested: boolean;
}

interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id?: number;
    from?: { id?: number };
    chat?: { id?: number };
    text?: string;
  };
}

const sleep = (ms: number, signal?: AbortSignal): Promise<void> =>
  new Promise((resolve) => {
    if (signal?.aborted === true) {
      resolve();
      return;
    }
    let timer: NodeJS.Timeout;
    const done = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done, { once: true });
  });

const elapsed = (ctx: DoorContext): number =>
  ctx.state.turnStartedAt === 0 ? 0 : Math.round((Date.now() - ctx.state.turnStartedAt) / 1000);

function step(ctx: DoorContext, label: string): void {
  ctx.state.lastStep = label;
  ctx.state.stepCount += 1;
  ctx.log(`[${elapsed(ctx)}s] ${label}`);
}

function sessionName(ctx: DoorContext): string {
  const id = ctx.state.agent?.sessionId ?? ctx.cfg.sessionId;
  const entry = Object.entries(ctx.state.sessions).find(([, value]) => value.id === id);
  return entry === undefined ? "" : entry[0];
}

function statusReport(ctx: DoorContext, title: string, extra: string[] = []): string {
  const agent = ctx.state.agent;
  const name = sessionName(ctx);
  return [
    title,
    "",
    `branch   ${projectRevision(ctx.cfg.projectDir)}`,
    `session  ${name === "" ? (agent?.sessionId ?? ctx.cfg.sessionId) : `${name} (${agent?.sessionId ?? ""})`}`,
    `agent    ${agent === null || agent.pid === null ? "starting" : `running (pid ${agent.pid})`}`,
    `door     pid ${process.pid} on ${ctx.cfg.host}, loaded ${ctx.cfg.loadedRevision}`,
    `impl     ${IDENTITY.impl}`,
    ...extra,
    `project  ${ctx.cfg.projectDir}`,
  ].join("\n");
}

function reply(ctx: DoorContext, text: string): void {
  const chatId = ctx.state.binding?.lastChatId;
  if (chatId === undefined) {
    ctx.log("reply not sent: no bound chat");
    return;
  }
  void sendReply(ctx.cfg, chatId, text, ctx.log);
}

function rememberSession(ctx: DoorContext, name: string, id: string, file: string): void {
  for (const [key, value] of Object.entries(ctx.state.sessions)) {
    if (value.id === id) delete ctx.state.sessions[key];
  }
  ctx.state.sessions[name] = { id, file };
  writeJson(ctx.cfg.sessionsFile, ctx.state.sessions);
}

function bindChat(ctx: DoorContext, name: string): void {
  if (ctx.state.binding === null) return;
  ctx.state.binding.chatSessions = {
    ...(ctx.state.binding.chatSessions ?? {}),
    [String(ctx.state.binding.lastChatId)]: name,
  };
  writeJson(ctx.cfg.bindingFile, ctx.state.binding);
}

async function useSession(ctx: DoorContext, name: string): Promise<void> {
  const agent = ctx.state.agent;
  const entry = ctx.state.sessions[name];
  if (entry === undefined) {
    const known = Object.keys(ctx.state.sessions).join(", ") || "none";
    reply(ctx, `No session named ${name}. Known: ${known}.`);
    return;
  }
  if (agent === null) throw new Error("the agent is not running");
  if (entry.id === agent.sessionId) {
    bindChat(ctx, name);
    reply(ctx, `Already on ${name}.`);
    return;
  }
  const result = await agent.sendCommand({ type: "switch_session", sessionPath: entry.file });
  if (result.cancelled === true) {
    reply(ctx, `The agent refused the switch to ${name}.`);
    return;
  }
  agent.sessionId = entry.id;
  writeJson(ctx.cfg.sessionFile, { id: entry.id, name });
  bindChat(ctx, name);
  reply(ctx, statusReport(ctx, `Switched to ${name}.`));
}

async function startSession(ctx: DoorContext, name: string): Promise<void> {
  if (ctx.state.sessions[name] !== undefined) return useSession(ctx, name);
  const agent = ctx.state.agent;
  if (agent === null) throw new Error("the agent is not running");
  await agent.sendCommand({ type: "new_session" });
  const state = await agent.sendCommand({ type: "get_state" });
  await agent.sendCommand({ type: "set_session_name", name });
  agent.sessionId = String(state.sessionId ?? "");
  rememberSession(ctx, name, agent.sessionId, String(state.sessionFile ?? ""));
  writeJson(ctx.cfg.sessionFile, { id: agent.sessionId, name });
  bindChat(ctx, name);
  reply(ctx, statusReport(ctx, `Started ${name}.`));
}

async function renameSession(ctx: DoorContext, name: string): Promise<void> {
  const agent = ctx.state.agent;
  if (agent === null) throw new Error("the agent is not running");
  const state = await agent.sendCommand({ type: "get_state" });
  await agent.sendCommand({ type: "set_session_name", name });
  rememberSession(ctx, name, agent.sessionId, String(state.sessionFile ?? ""));
  writeJson(ctx.cfg.sessionFile, { id: agent.sessionId, name });
  reply(ctx, statusReport(ctx, `Named this session ${name}.`));
}

function requestReload(ctx: DoorContext, why: string): boolean {
  const candidate = join(ctx.cfg.projectDir, "workflow/tg-bridge/code/v2/telegram-bridge.ts");
  if (!loads(candidate, (line) => ctx.log(line))) {
    ctx.log("reload refused: the bridge file on disk does not load; this process keeps running");
    return false;
  }
  ctx.log(`${why}: stopping the agent and releasing the lock`);
  return true;
}

async function applyRequest(ctx: DoorContext, request: Request): Promise<"done" | "retry"> {
  const { op } = request;
  const args = request.args ?? {};
  if ((op === "session" || op === "new" || op === "name") && !args.name) {
    reply(ctx, `[bridge] ${op} needs a name.`);
    return "done";
  }
  try {
    switch (op) {
      case "status":
        reply(ctx, statusReport(ctx, "Status."));
        return "done";
      case "session":
        await useSession(ctx, String(args.name));
        return "done";
      case "new":
        await startSession(ctx, String(args.name));
        return "done";
      case "name":
        await renameSession(ctx, String(args.name));
        return "done";
      case "compact":
        if (ctx.state.agent === null) throw new Error("the agent is not running");
        await ctx.state.agent.sendCommand(
          {
            type: "compact",
            ...(args.instructions ? { customInstructions: args.instructions } : {}),
          },
          180000,
        );
        reply(ctx, "Compaction finished.");
        return "done";
      case "impl": {
        const target = String(args.impl ?? "");
        if (target !== "v1" && target !== "v2") {
          reply(ctx, "[bridge] impl needs v1 or v2.");
          return "done";
        }
        writeImpl(ctx.cfg.stateDir, target);
        reply(ctx, `Next start runs ${target}.`);
        ctx.reloadRequested = true;
        return "done";
      }
      case "reload":
        if (requestReload(ctx, "requested reload")) ctx.reloadRequested = true;
        return "done";
      default:
        reply(ctx, `[bridge] unknown request: ${String(op)}`);
        return "done";
    }
  } catch (error) {
    ctx.log(`request ${request.id} (${op}) failed: ${oneLine((error as Error).message)}`);
    if (ctx.state.agent === null) return "retry";
    reply(ctx, `[bridge] ${op} failed: ${oneLine((error as Error).message)}`);
    return "done";
  }
}

function auditRequest(ctx: DoorContext, request: Request, outcome: "done" | "retry"): void {
  try {
    if (existsSync(ctx.cfg.controlLog) && statSync(ctx.cfg.controlLog).size > 256 * 1024) {
      writeFileSync(ctx.cfg.controlLog, "");
    }
    const line: AuditLine = {
      at: new Date().toISOString(),
      id: request.id ?? null,
      op: request.op,
      args: request.args ?? {},
      by: request.by ?? "unknown",
      host: request.host ?? "unknown",
      session: request.session ?? "unknown",
      revision: request.revision ?? "unknown",
      door: {
        pid: process.pid,
        host: ctx.cfg.host,
        revision: ctx.cfg.loadedRevision,
        tree: codeRevision(ctx.cfg.projectDir),
      },
      outcome,
    };
    appendFileSync(ctx.cfg.controlLog, `${JSON.stringify(encodeAuditLine(line))}\n`);
  } catch (error) {
    ctx.log(`control audit failed: ${oneLine((error as Error).message)}`);
  }
}

let draining = false;
let drainAgain = false;

async function drainRequests(ctx: DoorContext): Promise<void> {
  if (draining) {
    drainAgain = true;
    return;
  }
  const agent = ctx.state.agent;
  if (agent === null || agent.busy || !agent.running()) return;
  draining = true;
  try {
    const names = readdirSync(ctx.cfg.requestsDir)
      .filter((name) => name.endsWith(".json"))
      .sort();
    for (const name of names) {
      if (ctx.state.agent === null || ctx.state.agent.busy) break;
      const path = join(ctx.cfg.requestsDir, name);
      let request: Request;
      try {
        request = decodeRequest(JSON.parse(readFileSync(path, "utf8")));
      } catch {
        ctx.log(`discarding unreadable request ${name}`);
        rmSync(path, { force: true });
        continue;
      }
      ctx.log(`applying request ${request.id ?? name} (${request.op})`);
      const outcome = await applyRequest(ctx, request);
      auditRequest(ctx, request, outcome);
      if (outcome === "retry") break;
      rmSync(path, { force: true });
      if (ctx.reloadRequested) {
        ctx.reloadRequested = false;
        Effect.runSync(Deferred.succeed(ctx.stop, undefined));
        break;
      }
    }
  } catch (error) {
    ctx.log(`request drain failed: ${oneLine((error as Error).message)}`);
  } finally {
    draining = false;
  }
  if (drainAgain) {
    drainAgain = false;
    void drainRequests(ctx);
  }
}

function onRecord(ctx: DoorContext, record: Record<string, unknown>): void {
  switch (record.type) {
    case "turn_start":
      ctx.state.turnStartedAt = Date.now();
      step(ctx, "turn started");
      return;
    case "tool_execution_start":
      step(
        ctx,
        `tool ${String(record.toolName)}: ${oneLine(JSON.stringify(record.args ?? {}))}`,
      );
      return;
    case "tool_execution_end": {
      const result = record.result as { content?: { type?: string; text?: string }[] } | undefined;
      const output = (result?.content ?? []).find((block) => block.type === "text")?.text;
      const status = record.isError === true ? "failed" : "ok";
      step(
        ctx,
        `tool ${String(record.toolName)} ${status} in ${Math.round(Number(record.durationMs ?? 0) / 1000)}s` +
          (output === undefined ? "" : `: ${oneLine(output, 60)}`),
      );
      return;
    }
    case "turn_end":
      step(ctx, `turn ended (${(record.toolResults as unknown[] | undefined)?.length ?? 0} tool result(s))`);
      ctx.state.turnStartedAt = 0;
      ctx.state.stepCount = 0;
      return;
    case "error": {
      const error = record.error as { message?: string } | undefined;
      step(ctx, `error: ${oneLine(error?.message ?? record.reason ?? "unknown error")}`);
      return;
    }
    case "message_update": {
      const event = record.assistantMessageEvent as { type?: string; delta?: string } | undefined;
      if (event?.type === "text_delta" && typeof event.delta === "string") {
        ctx.state.assistantText += event.delta;
      }
      return;
    }
    case "message_end": {
      const text = ctx.state.assistantText.trim();
      ctx.state.assistantText = "";
      if (text === "") return;
      ctx.log(
        `[${elapsed(ctx)}s] reply generated (${text.length} chars, ${ctx.state.stepCount} step(s)): ${oneLine(text, 80)}`,
      );
      reply(ctx, text);
      return;
    }
    case "agent_settled":
      void drainRequests(ctx);
      return;
    default:
      return;
  }
}

async function runPoller(ctx: DoorContext, signal: AbortSignal): Promise<void> {
  const { cfg } = ctx;
  const stored = readJson<{ offset?: number }>(cfg.offsetFile, {});
  let offset = stored.offset;
  if (offset === undefined) {
    const pending = (await api(cfg, "getUpdates", { timeout: 0, offset: 0 }, cfg.apiTimeoutMs, signal).catch(
      () => [],
    )) as TelegramUpdate[];
    if (signal.aborted) return;
    offset = (pending.at(-1)?.update_id ?? -1) + 1;
    writeJson(cfg.offsetFile, { offset });
    ctx.log(`dropped ${pending.length} queued update(s) from before this bridge`);
  }

  for (;;) {
    if (signal.aborted) return;
    let updates: TelegramUpdate[];
    try {
      updates = (await api(cfg, "getUpdates", {
        offset,
        timeout: cfg.pollTimeoutS,
        allowed_updates: ["message"],
      }, cfg.apiTimeoutMs, signal)) as TelegramUpdate[];
    } catch (error) {
      if (signal.aborted) return;
      ctx.log(`getUpdates: ${(error as Error).message}; retrying`);
      await sleep(3000, signal);
      continue;
    }
    if (signal.aborted) return;

    for (const update of updates) {
      offset = update.update_id + 1;
      const message = update.message;
      const text = message?.text?.trim();
      if (message === undefined || text === undefined || text === "") continue;
      const userId = message.from?.id;
      const chatId = message.chat?.id;
      if (userId === undefined || chatId === undefined) continue;

      if (ctx.state.binding !== null && userId !== ctx.state.binding.userId) {
        ctx.log(`ignored a message from user ${userId}`);
        continue;
      }
      if (ctx.state.binding === null) {
        if (text !== cfg.pairingCodeAtStart) {
          ctx.log(`ignored an unpaired message from user ${userId}`);
          continue;
        }
        ctx.state.binding = { userId, lastChatId: chatId };
        writeJson(cfg.bindingFile, ctx.state.binding);
        ctx.log(`bound to user ${userId}; replies follow chat ${chatId}`);
        reply(
          ctx,
          `${statusReport(ctx, "Bound. This chat drives the session.")}\n\n` +
            "Send a message and the agent answers here. `/tg-bridge status` reports this card; `/tg-bridge name <n>` names the session.",
        );
        continue;
      }

      ctx.state.binding.lastChatId = chatId;
      writeJson(cfg.bindingFile, ctx.state.binding);
      ctx.state.agent?.prompt(text);
      ctx.log(`accepted message from chat ${chatId} (${text.length} chars)`);
    }

    writeJson(cfg.offsetFile, { offset });
  }
}

function registerSignals(ctx: DoorContext): () => void {
  const handler = (): void => {
    Effect.runSync(Deferred.succeed(ctx.stop, undefined));
  };
  process.on("SIGTERM", handler);
  process.on("SIGINT", handler);
  return () => {
    process.off("SIGTERM", handler);
    process.off("SIGINT", handler);
  };
}

async function main(): Promise<void> {
  const cfg = loadConfig();
  const log = (...args: unknown[]): void => logLine(cfg, ...args);
  log("starting");

  if (cfg.token === "") {
    log("TELEGRAM_BOT_TOKEN is not set; Telegram is off");
    return;
  }

  const me = (await api(cfg, "getMe").catch((error: Error) => {
    log(`getMe: ${error.message}; Telegram is off`);
    return null;
  })) as { username?: string } | null;
  if (me === null) return;
  log(`bot @${me.username ?? "unknown"} up`);

  const state: BridgeState = {
    binding: readJson<Binding | null>(cfg.bindingFile, null),
    sessions: readJson<Record<string, SessionEntry>>(cfg.sessionsFile, {}),
    agent: null,
    assistantText: "",
    turnStartedAt: 0,
    lastStep: "starting",
    stepCount: 0,
  };
  const stop = Effect.runSync(Deferred.make<void>());
  const ctx: DoorContext = { cfg, state, stop, log, reloadRequested: false };

  const program = Effect.scoped(
    Effect.gen(function* () {
      const lock = yield* acquireLock(cfg);
      yield* Effect.forkScoped(refreshLock(cfg, lock));

      const agent = yield* Effect.acquireRelease(
        Effect.sync(() =>
          createAgent(cfg, {
            onRecord: (record) => onRecord(ctx, record),
            onUnavailable: () =>
              reply(ctx, "[bridge] the agent is restarting; that message was not delivered"),
            log: (line) => log(line),
          }),
        ),
        (handle) => Effect.promise(() => handle.stop()),
      );
      state.agent = agent;

      const previousRun = readJson<{ startedAt?: string; revision?: string; host?: string } | null>(
        cfg.runFile,
        null,
      );
      writeJson(cfg.runFile, {
        startedAt: cfg.startedAt,
        pid: process.pid,
        host: cfg.host,
        session: cfg.sessionId,
        revision: cfg.loadedRevision,
        impl: IDENTITY.impl,
        supervisorPid: process.ppid,
      });

      mkdirSync(cfg.requestsDir, { recursive: true });
      yield* Effect.acquireRelease(
        Effect.sync(() =>
          watch(cfg.requestsDir, () => {
            void drainRequests(ctx);
          }),
        ),
        (watcher) => Effect.sync(() => watcher.close()),
      );

      yield* Effect.acquireRelease(
        Effect.sync(() => registerSignals(ctx)),
        (dispose) => Effect.sync(() => dispose()),
      );

      if (state.binding === null) {
        console.log(`PAIRING CODE: ${cfg.pairingCodeAtStart}`);
        log("not bound; send the pairing code from the phone to bind this user");
      } else {
        log(`bound to user ${state.binding.userId}; replies follow chat ${state.binding.lastChatId}`);
        if (previousRun !== null) {
          log(`restarted since ${previousRun.startedAt ?? "unknown"}; reporting the running system to the chat`);
          const changed =
            previousRun.revision !== cfg.loadedRevision || previousRun.host !== cfg.host;
          const restart = changed
            ? `restart  ${previousRun.revision ?? "unknown"} on ${previousRun.host ?? "unknown"} -> ${cfg.loadedRevision} on ${cfg.host}`
            : "";
          reply(
            ctx,
            statusReport(
              ctx,
              "Reconnected. The bridge restarted; this chat is live again.",
              restart === "" ? [] : [restart],
            ),
          );
        }
      }

      yield* Effect.forkScoped(
        Effect.gen(function* () {
          while (true) {
            yield* Effect.sleep("1 second");
            if (!existsSync(cfg.reloadFile)) continue;
            rmSync(cfg.reloadFile, { force: true });
            if (!requestReload(ctx, "reload")) continue;
            yield* Deferred.succeed(stop, undefined);
            return;
          }
        }),
      );

      yield* Effect.forkScoped(
        Effect.gen(function* () {
          const controller = yield* Effect.acquireRelease(
            Effect.sync(() => new AbortController()),
            (active) => Effect.sync(() => active.abort()),
          );
          yield* Effect.tryPromise(() => runPoller(ctx, controller.signal));
        }),
      );

      void drainRequests(ctx);

      yield* Deferred.await(stop);
    }),
  );

  await Effect.runPromise(program);
}

try {
  await main();
  process.exit(0);
} catch (error) {
  console.error(`telegram-bridge: fatal: ${oneLine((error as Error).message)}`);
  process.exit(1);
}
