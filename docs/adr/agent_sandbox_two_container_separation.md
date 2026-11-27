# Two-Container Separation

**Current:** 2026-11-27

*Decision settled when the MCP-server investigation resolved (promoted to M2.1); recorded here 2026-09-01 -- the original settlement date is unrecoverable from the squashed git history.*

## 2026-11-27 -- The seam is by declaration: the agent carries the harness, the sandbox the project

**Decision:** The agent container carries agent-sandbox and its dependencies. The sandbox container carries the mounted project, its dev dependencies, the toolbox and the services. The sides are categorized by who declares a thing, not where it runs, so the same tool may appear on both sides at different versions. The seam has two parts: the shared project mount for data, and a surface for commands. The interface - the client, the protocol and the policy - is agent-owned; the sandbox exposes a generic surface, and the exact way in is a requirement for implementation. The interface does not ship with the project's sandbox. Helpers for seed, diff and autosave are one-shot harness operations, not a third side.

**Rationale:** The prior contents were inverted: the project's dependencies and services landed in the reasoning half, and the capability layer carried only the volume and autosave. The independent-variation rationale survives: the agent varies by operator and runtime, the sandbox by project. Categorizing by declaration keeps the sides clean, and splitting the seam into the mount and the surface keeps harness code out of the project's container.

**Rejected alternatives:**

- *Fuse the long-lived containers.* Rejected on intent: the project environment would share the agent's image, and the independent variation the split exists for would be lost.
- *Make the capability layer a peer service host.* Rejected on execution: Docker-in-Docker is unavailable, the agent has no Docker socket, and reaching it would need the same surface anyway.
- *Keep the current contents.* Rejected on execution: the inversion remains, and the capability layer's only realized benefit is autosave.

**Edge cases / drivers:** The surface mechanism is not settled, and the toolbox, the toolchain placement, the `.pi` home split and the helper shape are requirements for implementation. The project's devcontainer is the candidate declaration. A service without a watcher needs a declared trigger. The agent must not receive the Docker socket. The interface is the only harness code that may run in the sandbox, and the plan names it as such.

## 2026-09-01 -- Reasoning and capability layers are separate containers

**Decision:** The harness separates into two containers with different responsibilities and different reasons to vary. The **capability layer** is always present as a container: it owns the sandbox, controls what working content the agent can reach, and is isolated per project. The **reasoning layer** runs the model, manages conversation, injects context, and presents the operator interface; it is isolated from the host but not per-project, and is swappable without changing how project content is accessed. The MCP server is an optional capability-layer interface, giving three configurations (sandbox only; sandbox + MCP, no direct mount; sandbox + MCP + direct mount); hooks and audit trails attach to the MCP server when present and have no attachment point in the sandbox-only configuration.

**Rationale:** The two layers have different isolation requirements and vary for different reasons: the capability layer varies by project type -- its tool surface and sandbox contents are determined by what the project requires -- while the reasoning layer varies by operator preference -- model, interface, cost, deployment context. The separation was surfaced by the MCP-server investigation (`20260312-study-settled-mcp_server.md`, Conclusion): the original harness conflated the two concerns in one container, so adding a new reasoning layer required understanding the snapshot pipeline, mount shape, and diff pipeline -- all capability-layer concerns -- coupled at the Dockerfile, entrypoint, scripts, and documentation level. Conceptual model: [two_layer_model.md](../reference/two_layer_model.md).

**Rejected alternatives:**

- *Fused single-container harness (status quo ante)* -- one container held the
  agent runtime, project snapshot, diff pipeline, and mount shape; the concerns were coupled everywhere, and every provider addition paid the capability layer's comprehension cost. See historical entry.
- *Full MCP inversion (server as the only stable component, agent harness a
  pure variable)* -- considered in the investigation; the adopted direction keeps the harness provisioning both containers, with MCP as an optional capability-layer interface rather than a replacement architecture.

**Edge cases / drivers:** Parallel sessions of one project each need their own isolated capability layer (see [sandbox_delivery_model.md](sandbox_delivery_model.md) for the delivery model and [session_identifier.md](session_identifier.md) for the identity factor that distinguishes them). Audit-trail and hook workflows require the MCP configuration -- the sandbox-only configuration cannot carry them.
Provider onboarding must not require capability-layer knowledge.

## 2026-09-01 -- M1-era (pre-M2): fused single-container harness

**Decision:** One container per project held everything: the agent runtime (OpenCode), the project snapshot in `sandbox/`, the diff pipeline, and the mount shape. The agent had direct filesystem access to working content on a copy; the host protected itself by not mounting `PROJECT_ROOT` directly.

**Reason superseded by 2026-09-01 (settled M2.1):** The investigation into MCP-server capability delivery showed the container conflated two concerns with different isolation requirements and different reasons to vary. Every new reasoning layer had to absorb capability-layer complexity; the boundary between "what the project needs" and "what the operator prefers" had no place to live. The two-container split gives each concern its own container, its own variation axis, and its own interface.
