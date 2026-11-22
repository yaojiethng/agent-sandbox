---
description: "Set up herdr on the host and run one agent-sandbox session from a pane."
reader: [operator]
---

# herdr Setup

This is the host-side setup for reaching one agent-sandbox session from a phone and a desktop. herdr runs the terminal server and the panes. agent-sandbox runs the detached agent session. The pane runs a client that attaches to the session.

The setup helper is [`scripts/setup_herdr.sh`](../../scripts/setup_herdr.sh). The pane command is [`scripts/herdr_pane.sh`](../../scripts/herdr_pane.sh), installed as `agent-sandbox-herdr`.

## What This Sets Up

| Piece | Runs on | Owns |
|---|---|---|
| herdr | Host | The terminal server, panes, phone and desktop clients |
| agent-sandbox CLI | Host | Session start, attach and stop |
| `agent-sandbox-herdr` | herdr pane | Attach to a running session, or start headless and attach |
| lifecycle worker | Host, outside the pane | Wait for the agent container, tear down, record the stop |

Do not run `agent-sandbox start --headless` in the pane by hand. The wrapper does that only when no session is running, then attaches. A second pane run reconnects.

## 1. Install herdr

Use the herdr install you already trust. If you build it from source, keep the checkout and let the setup helper install it:

<!-- snippet: illustrative -->
```sh
export HERDR_SRC="$HOME/src/herdr"
```

The helper's `--install` path runs `cargo install --locked --path "$HERDR_SRC"`. If you install herdr another way, skip `--install` and make sure `herdr` is on `PATH`.

Check it:

<!-- snippet: illustrative -->
```sh
herdr --version
```

## 2. Install the agent-sandbox CLI

From the agent-sandbox repository:

<!-- snippet: illustrative -->
```sh
make install
```

Check it:

<!-- snippet: illustrative -->
```sh
command -v agent-sandbox
```

## 3. Onboard the sandbox

If the project is not onboarded yet, run this once from the agent-sandbox repository:

<!-- snippet: illustrative -->
```sh
agent-sandbox onboard \
  --name=<project> \
  --project=<project-path> \
  --sandbox=<sandbox-path>
```

Build the images and run a dry-run before the first herdr session.

<!-- snippet: illustrative -->
```sh
make -C <sandbox-path> build
make -C <sandbox-path> dry-run PROVIDER=pi
```

## 4. Install the pane wrapper

Run the helper from the agent-sandbox repository, or call it by path.

<!-- snippet: illustrative -->
```sh
cd <agent-sandbox-repo>
./scripts/setup_herdr.sh \
  --sandbox=<sandbox-path> \
  --provider=pi
```

The helper checks `docker`, `agent-sandbox` and `herdr`. It links `scripts/herdr_pane.sh` to `$HOME/.local/bin/agent-sandbox-herdr` by default. If `$HOME/.local/bin` is not on `PATH`, add it to your shell startup file.

Check it:

<!-- snippet: illustrative -->
```sh
agent-sandbox-herdr --help
```

## 5. Start herdr

Start the herdr server on the host with the command your install uses. For a normal local install that is:

<!-- snippet: illustrative -->
```sh
herdr
```

Keep the host running. The phone and the desktop connect to this same herdr server. Do not start a second server for the second device.

## 6. Open the pane

In herdr, create a pane in the sandbox directory. Run:

<!-- snippet: illustrative -->
```sh
cd <sandbox-path>
agent-sandbox-herdr --provider=pi
```

The first run starts a headless session, waits for the agent container, and attaches. Later runs see the running session and attach to it. The lifecycle worker is detached with `setsid --fork`, so it stays outside the pane's process session.

## 7. Connect the second device

Connect the phone or the desktop to the same herdr server. Open the pane again or run the same command in a new pane. The session is already running, so the wrapper attaches.

## Detach, Reattach, Stop

- **Detach** with Docker's detach keys, `Ctrl-P Ctrl-Q`. The agent keeps running.
- **Reattach** with `agent-sandbox-herdr --provider=pi` in the pane. The provider is ignored when a session is already running.
- **Stop** with `make -C <sandbox-path> stop`. The lifecycle worker records `last_stopped` and the session export runs as the container exits.
- **Check the session** with `agent-sandbox attach --check --sandbox=<sandbox-path>`. It prints the running session id, exits 1 when none is running, and exits 2 when more than one is running.

## What the Setup Does Not Do

- It does not modify herdr's `config.toml`.
- It does not start the herdr server.
- It does not patch herdr's shutdown grace. The worker uses `setsid --fork` so herdr cannot take teardown with it.
- It does not add a Makefile target. Make targets are the operator's, so the command is the CLI and the wrapper.

## Troubleshooting

### `agent-sandbox-herdr: command not found`

Add the install directory to `PATH`. The default is `$HOME/.local/bin`.

<!-- snippet: illustrative -->
```sh
export PATH="$HOME/.local/bin:$PATH"
```

### `herdr is not on PATH`

Install herdr, or run the helper with `--install --herdr-src=<checkout>`.

### `no session is running and no provider was given`

Run the pane command with a provider:

<!-- snippet: illustrative -->
```sh
agent-sandbox-herdr --provider=pi
```

### `more than one session is running`

Attach explicitly:

<!-- snippet: illustrative -->
```sh
agent-sandbox attach --session-id=<id> --sandbox=<sandbox-path>
```

### The agent exits when the pane closes

The pane is running `agent-sandbox start --headless` directly, or the helper is an old copy. Run `agent-sandbox-herdr` instead. The worker must be detached with `setsid --fork`, and the attach client must use `docker attach --sig-proxy=false`.

### The phone cannot reach the server

The phone and the desktop must connect to the same herdr server. Check that the host firewall or tunnel exposes that server, and that both devices use the same host and port. agent-sandbox does not manage that transport.
