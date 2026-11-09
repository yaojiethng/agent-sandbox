# Pi Provider Onboard Reference

Provider-specific quirks and conventions discovered during integration. Add entries as they surface; periodic cleanup/refactoring expected once enough patterns emerge.

## Directory Convention

**`AGENT_HOME` is the dot-directory in the agent's root:**

- `AGENT_HOME=/home/agentuser/.pi`
- Pi nests all working config in an **`agent/` subdirectory** underneath it
- All provider-specialized code references paths as **absolute paths generated relative from `$AGENT_HOME`**

| Reference | Path | Where defined |
|---|---|---|
| Config dir (Pi convention) | `$AGENT_HOME/agent/` | `providers/pi/preflight.sh` |
| Template (baked into image) | `/opt/workflow/agent/config/agent/` | Build context (repository root) + Dockerfile COPY |
| Bind mounts (host -> container) | `$SANDBOX_DIR/.pi/agent/{prompts,sessions,skills}` | `providers/pi/docker-compose.pi.yml` |

Pi-specific volumes live in the Pi compose overlay (`docker-compose.pi.yml`), not the generic `docker-compose.yml`. This keeps provider isolation clean: the generic compose has only sandbox-level mounts (snapshot, changes, input, output); each provider overlays its own config mounts.

## Ephemeral vs Mounted

Only **`prompts/`**, **`sessions/`**, and **`skills/`** are RW bind-mounted from the host. Everything else is ephemeral (seeded from the image template at startup)  --  including `settings.json`, `auth.json`, `models.json`, and `AGENTS.md`.

This avoids `utime()`/`EPERM` on cross-filesystem mounts (macOS virtiofs, Windows 9p) where Pi's `proper-lockfile` would fail silently, falling back to default settings.

### Root cause: Docker auto-provisioned mount points

When a bind mount target path doesn't exist in the image, the Docker Daemon (running as **root**) creates it at container start. These auto-created directories are owned by `root:root`. When the entrypoint runs as `agentuser` (uid 1001), any `mkdir` or `cp` into those paths fails with "Permission denied".

### Why `rsync -av` and `cp -a` don't work

Standard copy commands in "archive" mode try to preserve file metadata: ownership (UID/GID) and timestamps (mtime/atime). On cross-filesystem mounts (macOS virtiofs, Linux bind mounts), a non-privileged user cannot set these attributes even on files they own  --  resulting in `Operation not permitted`.

### Solution: pre-emptive path claiming + metadata-agnostic copy

**A. Image-level ownership.** The Dockerfile `mkdir -p`s every bind mount target (`prompts/`, `sessions/`, `skills/`, `bin/`) before the `USER` switch. Since the paths already exist, Docker doesn't auto-create them as root at runtime. A follow-up `chown -R agentuser:agentuser` on the entire `.pi/` tree ensures everything is writable by the non-root user.

```dockerfile
RUN useradd -m -u 1001 -s /bin/bash agentuser
RUN mkdir -p /home/agentuser/.pi/agent/prompts \
             /home/agentuser/.pi/agent/sessions \
             /home/agentuser/.pi/agent/skills \
             /home/agentuser/.pi/agent/bin
RUN chown -R agentuser:agentuser /home/agentuser/.pi
USER agentuser
```

**B. Metadata-agnostic provisioning.** `_provision_agent_home` uses `cp -RT --no-preserve=all` to copy the template into `$AGENT_HOME`. `--no-preserve=all` skips ownership AND timestamps  --  files are created as "new" files owned by agentuser, avoiding EPERM on any metadata operations. The `-T` flag treats the destination as the target directory (not a subdir inside it), which prevents double-nesting when the target already exists.

```bash
# In provider-entrypoint.sh:
cp -RT --no-preserve=all "$PROVISION_TEMPLATE/" "$AGENT_HOME/"
```

**Key principle:** In a non-root Docker environment, the image must be "volume-ready" before the container starts  --  the image skeleton claims the paths with correct ownership, and the volumes flesh them out without breaking permissions.

## Binary Downloads

Pi auto-downloads `fd` and `rg` (ripgrep) to `$AGENT_HOME/agent/bin/`.

**Problem (historical):** When `bin/` was on a bind-mounted filesystem, Pi's `mv` from `/tmp/` (container overlayfs) to `bin/` (host fs) crossed filesystem boundaries and failed. Adding a tmpfs made `bin/` a separate in-memory filesystem, but it was still cross-device from `/tmp/` (overlayfs)  --  and on some Docker configurations the tmpfs was mounted `noexec`, silently breaking the `@` file reference popup.

**Current solution:** `bin/` is a regular directory created in the Dockerfile before the `USER` switch  --  same overlayfs as `/tmp/`. `mv` uses native `rename()` (no cross-device fallback). `fd-find` and `ripgrep` are installed via `apt` in `base.dockerfile`, so Pi's `getToolPath` picks them up from system PATH without needing auto-downloads at all.

The tmpfs was removed for simplicity. If future tools add binaries that need a separate writable space, a tmpfs with explicit `uid`/`gid`/`mode` can be added back in `docker-compose.pi.yml`:

```yaml
- type: tmpfs
  target: /home/agentuser/.pi/agent/bin
  tmpfs:
    mode: 0755
    uid: 1001
    gid: 1001
```

## Serve mode: the Telegram bridge

Pi has no web UI, so serve mode is not a server. It is the mode in which the session outlives the terminal, and Telegram is the door:

- The container's main process is a supervisor that runs one door implementation -- `code/v1/telegram-bridge.mjs` by default, or `code/v2/telegram-bridge.ts` -- and restarts it with backoff; the session ends on `make stop`. `/tg-bridge impl v2` records the choice in `<state>/impl` and restarts into it.
- The bridge runs `pi --mode rpc --session-id <TELEGRAM_SESSION_ID>` and drives it with commands. There is no terminal anywhere in the path, so there is nothing to attach to and no pty between the bridge and the agent.
- `make start SERVE=1` starts it; `touch .pi/telegram/reload` (or `/tg-bridge reload` from the chat) restarts the door from the sandbox tree.

The container's log is the reading door -- `docker logs -f` on the session container -- and it carries the pairing code on a line of its own at every start with no binding. `TELEGRAM_PAIR_CODE` fixes the code; without it each start mints a new one.

The bridge keeps its conversations in `.pi/telegram/sessions`. Every container of a project mounts one agent session directory, and a resume by project there picks up whichever conversation another container last touched.

**Binding is to the user, not the chat.** A Telegram account has one id across every chat it speaks in, so switching chat keeps working and replies follow the chat the operator last used. Pairing is a code printed at startup and sent to the bot once; `TELEGRAM_PAIR_CODE` fixes it, and the binding persists in `.pi/telegram/binding.json`.

**Commands are the agent's.** The bridge parses no chat text. `/tg-bridge` is prompt template that pi resolves, and the agent runs `workflow/tg-bridge/code/tg-control.mjs` to publish one request into `.pi/telegram/requests`. The bridge drains that directory and owns the session, the routing table and the RPC pipe; the operations are `status`, `session <n>`, `new <n>`, `name <n>`, `compact` and `reload`. A request written while the bridge is down is applied by its start scan, and every operation is name-keyed and idempotent, so a replay is safe. Names belong to sessions, not to Telegram chats: a private chat has no settable title, and the session's name travels with the conversation.

The same report -- branch, session, agent pid, project -- is sent to the bound chat whenever the bridge restarts, so a reload or a recreated container announces itself instead of going quiet.

**One poller.** A bot token has one `getUpdates` caller, so the bridge holds a lock in `.pi/telegram/bridge.lock`. A second session's bridge waits for the holder and takes the lock once it is stale. `agent-runtime/pi/setup.sh` creates the state directory and never tests the lock, because a host-side check can only see the file: it cannot tell a live bridge from one whose container was stopped.

**Reloading without a rebuild.** The bridge runs from the sandbox tree, falling back to the baked copy, and the supervisor restarts it on any exit. So a change takes effect with `touch .pi/telegram/reload` -- no rebuild, no `make stop`. The reload parses the candidate first and refuses one that does not load, then stops the agent and releases the poller lock before exiting, so the next bridge starts at once and no two agents share one session.

The bot token is `TELEGRAM_BOT_TOKEN` in the host `.env`. It is never in the sandbox volume, so the container can neither read nor write it. An absent or rejected token leaves the container idle with Telegram off, logged once, and kept alive by the supervisor.

## auth.json  --  Ephemeral by Design

`auth.json` stores env var **references** (e.g. `DEEPSEEK_API_KEY`), not actual secret values. Real API keys are injected as container environment variables. Keeping `auth.json` ephemeral prevents write-back of env var values to the host  -- a **security feature**, not an implementation gap.

Adding a new provider key requires a chore commit to update the template `auth.json` in `providers/pi/config/agent/auth.json`.
