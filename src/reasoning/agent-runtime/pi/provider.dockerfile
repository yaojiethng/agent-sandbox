# providers/pi/provider.dockerfile
# Provider layer for Pi. Inherits the shared agent-runtime tier from agent-runtimes.
# Tagged: pi-agent-<project>

ARG BASE_IMAGE=agent-runtimes
FROM ${BASE_IMAGE}

ARG HOST_UID=1000
ARG HOST_GID=1000

# Build context is the repo root; COPY paths are repo-relative.
COPY src/libs/                                          /opt/sandbox/lib/
COPY src/reasoning/entrypoint.sh                        /opt/sandbox/bin/provider-entrypoint.sh
COPY src/reasoning/agent-runtime/pi/preflight.sh            /opt/sandbox/bin/provider-preflight.sh
COPY workflow/tg-bridge/code/telegram-bridge.mjs        /opt/sandbox/bin/telegram-bridge.mjs
COPY workflow/tg-bridge/code/pi-supervise.mjs           /opt/sandbox/bin/pi-supervise.mjs
COPY workflow/tg-bridge/code/load-check.mjs             /opt/sandbox/bin/load-check.mjs
COPY workflow/tg-bridge/code/tg-control.mjs             /opt/sandbox/bin/tg-control.mjs
COPY workflow/tg-bridge/code/v1/telegram-bridge.mjs     /opt/sandbox/bin/v1/telegram-bridge.mjs
COPY workflow/tg-bridge/code/v1/identity.mjs            /opt/sandbox/bin/v1/identity.mjs
COPY workflow/tg-bridge/code/v2/telegram-bridge.ts      /opt/sandbox/bin/v2/telegram-bridge.ts
COPY workflow/tg-bridge/code/v2/identity.mjs            /opt/sandbox/bin/v2/identity.mjs
COPY workflow/tg-bridge/code/v2/door.ts                 /opt/sandbox/bin/v2/door.ts
COPY workflow/tg-bridge/code/v2/records.ts              /opt/sandbox/bin/v2/records.ts
COPY package.json                                       /opt/sandbox/bin/package.json
COPY package-lock.json                                  /opt/sandbox/bin/package-lock.json
RUN cd /opt/sandbox/bin && npm ci --omit=dev
COPY src/reasoning/agent/skills/                        /opt/workflow/agent/skills/
COPY src/reasoning/agent/prompts/                       /opt/workflow/agent/prompts/
COPY workflow/coding-agent/prompts/                     /opt/workflow/agent/modules/coding-agent/prompts/
COPY workflow/coding-agent/skills/                      /opt/workflow/agent/modules/coding-agent/skills/
COPY src/reasoning/agent-runtime/pi/config/                 /opt/workflow/agent/config/
COPY docs/reference/                                 /opt/sandbox/docs/reference/
RUN chmod +x /opt/sandbox/bin/provider-entrypoint.sh

# Create agentuser at the host's UID to avoid bind mount permission conflicts.
RUN if ! id -u ${HOST_UID} >/dev/null 2>&1; then \
      useradd -l -m -u ${HOST_UID} -s /bin/bash agentuser; \
    elif [ "$(id -nu ${HOST_UID})" != "agentuser" ]; then \
      existing_user="$(id -nu ${HOST_UID})"; \
      existing_group="$(id -ng ${HOST_UID})"; \
      usermod -l agentuser "$existing_user"; \
      groupmod -n agentuser "$existing_group" 2>/dev/null || true; \
      usermod -d /home/agentuser -m agentuser; \
    fi

# AGENT_HOME  --  most files are container-local. Only prompts/, sessions/,
# skills/ are bind-mounted from host per the selective mount layout.
ENV AGENT_HOME=/home/agentuser/.pi
ENV WORKSPACE_DIR=/home/agentuser/workspace
ENV PROVIDER_NAME=pi

# Create key directories before user switch so agentuser
# owns them. Docker bind mounts on macOS create parent dirs as root when they
# don't exist in the image, which would block the entrypoint's
# seeding step.
RUN mkdir -p $AGENT_HOME/agent/prompts \
             $AGENT_HOME/agent/sessions \
             $AGENT_HOME/agent/skills \
             $AGENT_HOME/agent/bin \
             $AGENT_HOME/telegram \
             $WORKSPACE_DIR/input \
             $WORKSPACE_DIR/output

RUN chown -R ${HOST_UID}:${HOST_GID} $AGENT_HOME
RUN chown -R ${HOST_UID}:${HOST_GID} /opt/workflow/agent
RUN chown -R ${HOST_UID}:${HOST_GID} $WORKSPACE_DIR

USER agentuser

ENV PROVIDER_NAME=pi
ENV AGENT_HOME=/home/agentuser/.pi


WORKDIR /home/agentuser/sandbox

HEALTHCHECK --interval=2s --timeout=5s --start-period=60s --retries=10 \
  CMD test -d /home/agentuser/sandbox/.git

# provider-entrypoint.sh seeds config into AGENT_HOME from the image template,
# then execs the agent command.
ENV PATH=/opt/sandbox/bin:$PATH

CMD ["pi"]
ENTRYPOINT ["/opt/sandbox/bin/provider-entrypoint.sh"]
