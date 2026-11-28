# model-refresh

Keeps pi's `opencode-go` catalog complete. The extension adds the models OpenCode advertises on its own `/models` endpoint that neither pi's baked catalog nor pi's persisted pi.dev catalog carries yet, and it preserves the pi.dev catalog rather than replacing it. What changed in the extension over time is recorded in [CHANGELOG.md](CHANGELOG.md).

## Why the union exists

Pi composes a provider's model list from three layers: the built-in provider, `models.json`, and an extension registration. The layer order is not the problem. The problem is the shape of the legacy registration form.

When an extension registers through `ProviderConfig` and returns a list from `refreshModels`, that list becomes the provider's entire catalog. Pi's own source is `composeModelProvider` and `applyExtension` in `dist/core/provider-composer.js`: `applyExtension` returns `config.models.map(...)` whenever the registration carries a `models` list, and the composed `refreshModels` sets `refreshedExtensionModels` to whatever the extension returned.

The previous revision of this extension returned pi's baked catalog on every path. Because a returned list replaces the catalog, that deleted the pi.dev overlay on every start. The measured effect, with the same agent directory and the same credentials:

| Run | `opencode-go` models served | `space-bunny-free` present |
|---|---|---|
| extension registered | 30 | no |
| extension disabled (`-ne`) | 33 | yes |
| in process, before registration | 33 | yes |
| in process, after registration | 30 | no |

30 is the size of pi's baked `opencode-go` catalog. 33 is that catalog plus the three models the persisted pi.dev entry adds: `gpt-6-luna`, `longcat-2.5-preview-free`, and `space-bunny-free`.

Because the model vanished from the catalog, pi resolved `--model space-bunny-free` through its unknown-model fallback. That fallback clones a different model and overwrites only the id and the name, so a subagent asking for `space-bunny-free` on `opencode-go` silently ran as `kimi-k2.6`. Measured differences between the requested model and the model actually served:

| Field | `space-bunny-free` | What the fallback served |
|---|---|---|
| context window | 1048576 | 262144 |
| max output tokens | 524288 | 65536 |
| cost per Mtok | 0 (free) | 0.95 in, 4 out |
| thinking levels | off null, low through max, xhigh included | high and max only |

With `--thinking xhigh` the level was clamped to `high` and the run was billed at the fallback model's rate. With the extension disabled the same command kept `xhigh` and cost nothing.

The union in `catalog.ts` is the fix. It takes the three sources and returns one list, in the order pi itself would apply them, and no single source can remove what another supplied.

## The update and catalog state machine

The refresh path is three roles, not one: a **producer** that consults the declared sources and raises events, a **component** that holds the catalog state and applies them, and an **output** that turns state changes into what the user sees. Keeping the roles separate makes "nothing happened" and "something happened but was not applied" different observations, which is what the reporting defect turned on.

The vocabulary is the statechart one. A **state** is a named condition the component holds while no event is applied. An **event** is an input that can fire a transition. A **transition** is an edge from a source state to a target state. A **guard** is the condition on a transition that decides whether it may fire. An **effect** is what a transition does besides change the state. An **internal transition** fires without leaving its source state. An **ignored event** is an event no transition accepts where it arrives. A guard is not a gate: a guard decides one transition, while a gate is a pass-or-fail check over the test suite.

```text
                          SESSION START   or   /model
                                   |
                                   v
   ===========================================================================
   SYSTEM 1 - THE PRODUCER (THE FETCH DEVICE)                     (effectful)
   ===========================================================================

     the provider's declared sources, consulted in order:

       baked       -> the seed, never an event
       cache       -> received | absent      (read in the offline phase)
       endpoint    -> received | failed | absent
                      on received: write the cache wholesale (X15)
       models.dev  -> received | failed | absent
       store       -> received(payload, lastModified = REMOTE PUBLISH time)
                      | failed | absent

       event :=  absent               (not consulted; an ignored event)
               | failed(reason)       (consulted, no answer)
               | received(payload)    (consulted, answered)

                      (provider-generic: source kind + payload + provenance,
                       no provider-specific fields)
                                   |
                                   v
   ===========================================================================
   SYSTEM 2 - THE COMPONENT (THE CATALOG STATE)                      (pure)
   ===========================================================================

     states:  S0  seeded    the baked seed, no source event applied (initial)
              S1  serving   the served catalog, built so far

     fold one declared source at a time, in order:

        S0,S1 -- X1  received(store payload)
        |            [isStoreNewerThanBaked false]
        |            / none                                     (internal)
        |
        S0   -- X2  received(store payload) [isStoreNewerThanBaked true]
        |            / union, first-wins per field                -->  S1
        |
        S0,S1 -- X3 received(id-source payload: endpoint | pi.dev | cache)
        |            / union, first-wins per field; a new id appended  -->  S1
        |
        S1   -- X4  received(models.dev payload)
        |            / fill only the fields the served entry leaves undefined
        |                                                       (internal)
        |
        S1   -- X5  received(override payload)
        |            / fold in reverse declaration order, served order preserved
        |                                                       (internal)
        |
        S0,S1 -- X6  failed(reason)
        |            / none; the source contributes nothing     (internal)
        |
        S0,S1 -- X7  absent
                   / none                                       (ignored event)

        X2 guard: the store's REMOTE PUBLISH time is later than the installed
                  build's baked generatedAt                    <-- THE GATE
                                   |
                                   v
                        S_final = the served catalog
                                   |
   ===========================================================================
   SYSTEM 3 - THE OUTPUT (THE ACTION EMITTER)                        (pure)
   ===========================================================================

     event := (S_before, S_after, outcome)
        |
        +-- X8  unchanged and no failure  -----------> nothing
        |
        +-- X9  changed                    ----------> "updated catalog: +n / -n, m revised"
        |                              (+n/-n = id adds/removes by entry state,
        |                               m = same-id field revisions)
        |
        +-- X10 failed(reason)             ----------> "<source> failed: <reason>"
                                   |
                                   v
                    UI present?  -- yes --> ctx.ui.notify(line)
                                   |          startup refresh: held to session_start
                                   |          later refresh: emitted on completion
                                   |
                                   +-- no  --> console line (print/json/rpc modes)
```

The three lifecycle transitions sit outside the source fold and carry ids of their own. `X11` is the pre-session refresh: pi calls `refreshModels` once per provider before the session and before any UI exists (A14). `X12` is the failing-source narrowing: the live phase fails and the offline union stands rather than an empty catalog, which is X6's effect at the gather layer. `X13` is the pre-UI report hold: a report recorded before a UI exists is held and rendered at `session_start` (A13).

**The cache device.** The extension keeps its own cache file, so endpoint-sourced ids survive an offline start, before pi's network refresh, which no extension can reorder. A missing or empty cache triggers the cache-miss fetch described in `## When the live fetch runs`; a populated one is served without a request. The cache is an event-emitting device with two calls, not a submachine. It holds no state a caller can observe except what the next call returns, so the model records the calls and their outcomes and no cache state.

- `seedRead()` runs in the offline phase, before any network source. It emits `received(cache payload)` when the file holds entries and `absent` when it is missing or malformed. A read error is `absent`, never a throw.
- `writeBack(entries)` runs after the endpoint has answered. It rewrites the file wholesale and emits `ok`, or `write-failed(reason)` when the file cannot be written.

The read is an ordinary id-source event, so it folds through the same transition as the endpoint and pi.dev (`X3`); its only distinction is that it is consulted first. The write-back is one effect on the endpoint's successful consultation (`X15`), and a failed write joins the failure event (`X6`). The cache contributes ids, never fields: it is a non-override id source, declared after `baked` so a baked entry keeps every field it states, and before the metadata pass so an id the cache alone carries still receives its metadata fill. The write-back replaces the declared endpoint's record wholesale with the entries the served catalog holds for the ids that endpoint's valid response carried, and stores nothing else, so the file never claims an id the endpoint did not return; the entries are the enriched ones, so an offline start serves a usable entry rather than a bare id. The file is `{ version, writtenAt, endpoints }`, where each entry in `endpoints` maps an endpoint URL to its `{ retrievedAt, entries }` record: `writtenAt` is the one write date, `retrievedAt` is one per endpoint, and `entries` holds that endpoint's entries. The declared endpoint must appear as a key in `endpoints` for the file to be read, so re-pointing the declaration discards the old cache rather than serving another endpoint's entries under the new name. The dates are bookkeeping: they drive no transition, and there is no TTL, so the cache is last-known-good until the next successful fetch. A wholesale rewrite is what lets a model the endpoint dropped disappear, which the union's remove-nothing property would otherwise keep forever.

**The cache device's internal machine.** This is a separate machine, below the serving machine, and it models the cache's own state so the cache can be unit-tested on its own. The outer model still treats the device as two calls; this machine explains what each call returns.

```text
     states:  K0 empty    no file, or an empty one (initial)
              K1 loaded   the file holds entries the device can serve
              K2 invalid  the file exists but cannot be used: it does not
                          parse, its version is unknown, or its `endpoints`
                          map does not name the declared endpoint

        any   -- Z1 seedRead [absent or empty] / emit absent          --> K0
        any   -- Z2 seedRead [content]        / emit received(cache) --> K1
        any   -- Z3 seedRead [malformed]      / emit absent          --> K2
        any   -- Z4 writeBack [write ok]      / emit ok              --> K1
        any   -- Z5 writeBack [write fails]   / emit write-failed(reason)
                                                          (internal; the state
                                                           is unchanged)
```

The read is a total function of the file, so each `seedRead` transition is guarded by the file's condition and the source state does not matter. `K0` and `K2` both emit `absent`; they are distinct because the reason differs, and a test can tell a missing file from a corrupt one. The write is atomic - a temporary file then a rename - so a failed write leaves the old content and the state unchanged, and a successful write always lands in `K1`.

**The event is provider-generic.** It carries a source kind, a payload and provenance; no field is specific to `opencode-go`. The order sources are consulted in is the declaration's, not a constant here.

**The gate is a guard.** `isStoreNewerThanBaked` is the guard on X2 and nothing else. Its timestamp is the publish time pi.dev serves in `Last-Modified`, compared against the installed build's baked `generatedAt`, so it opens and closes on two clocks neither party controls jointly. It mirrors pi's own gate in `dist/core/remote-catalog-provider.js`, and the `agrees with pi` case holds that agreement.

**The announcement is a function of the served catalog's before/after state, never of the guard.** A refresh that changes the catalog announces while the guard is closed; a guard that moves without a catalog change announces nothing. Emitting the line from a source-count report instead is the defect this section exists to make unrepresentable.

**The before state is the last served catalog.** The first refresh of a session has none, so its before state is the offline union - the catalog the extension serves with no live source. The metadata pass enriches a baked entry on every build, so a before state of raw baked data would read that constant enrichment as a revision on every start and announce a change that did not happen.

**An event the component declines is not a failure.** X1 and X2 are both ordinary transitions, and the guard alone decides between them. Only a `failed` event announces as a failure, because a payload that was received and then declined is a guard decision, and a source that never answered is not.

**`catalog-change` is the full entry-state delta.** `+n` and `-n` count ids added and removed, and same-id field revisions are reported separately, because the defect this extension was built to repair - `space-bunny-free` served with `kimi-k2.6`'s context window, output limit and pricing - is a same-id revision with no id change at all.

**Nothing here is displayed permanently.** The reconciliation is relevant at catalog-update time, so the emitter is a one-shot `notify` and there is no persistent footer row. In `print`, `json` and `rpc` mode the console is the sink.

## When the live fetch runs

Pi never calls a provider's `refreshModels` with `allowNetwork: true` outside `pi update --models`, and that command builds its own model runtime without loading extensions. `ModelRuntime.create` in `dist/core/model-runtime.js` computes `refreshFromNetwork = this.modelNetworkEnabled && options.allowModelNetwork === true`, and no call site in `dist/` passes `allowModelNetwork: true`; the two `allowNetwork: true` refresh sites in the bundle are `pi update --models` (`refreshModelCatalogs2`) and the llama.cpp `/llama` refresh.

The extension therefore runs its live phase on two paths: when pi permits the network, and on a cache miss when pi is not offline. The second path is what keeps a fresh agent home correct. A normal print-mode start passes `allowNetwork: false`, so before the cache-miss rule an endpoint-only id stayed out of the catalog and `pi -p --provider opencode-go --model <id>` resolved pi's custom-model fallback, while a later RPC or `pi update --models` refresh wrote the cache and made `--list-models` show the id. Pi resolves `enabledModels` and `--models` once, before the session, against that first catalog, so the same absence also put the id outside the scope and out of `Ctrl+P` cycling; the cache-miss fetch puts it in the catalog in time for that resolution. A later in-session refresh updates the catalog but does not re-resolve the scope, so a model the cache lacked at startup joins the scope at the next start. The cache-miss fetch is bounded by the same timeout and falls back to the offline union on failure; `PI_OFFLINE=1`, which `--offline` sets, suppresses it. A populated cache is last-known-good and is not refreshed on a normal start.

The live phase remains the sole source for a model OpenCode ships before pi.dev catalogues it, and it is written so that not running it narrows the result instead of damaging it: a failed or absent live source yields `undefined`, which is not the same as an empty list, because an empty list is indistinguishable from a successful answer advertising nothing.

## Thinking levels

Three separate mechanisms decide what a thinking level does. Two are in pi-ai's `dist/models.js`, where pi decides which levels a model advertises and how a requested level is clamped: `getSupportedThinkingLevels` and `clampThinkingLevel`. The third is per transport, in `dist/api/openai-completions.js`, `dist/api/anthropic-messages.js` and `dist/api/openai-responses.js`, where the map becomes a request field. All three are reproduced offline by `wire.test.ts` and by the W1 invariant case.

An absent `thinkingLevelMap` key counts as supported, with one exception: `xhigh` and `max` are advertised only when the map names them, because `getSupportedThinkingLevels` in `pi-ai/dist/models.js` tests those two for `mapped !== undefined` and every other level only for `mapped !== null`. Only an explicit `null` marks a level unsupported. A model whose provider advertises no "off" effort must therefore carry `off: null`, or pi offers a disabled level it cannot deliver.

An unsupported level is clamped to the nearest supported one rather than dropped, and the search runs upward before it runs downward. A `null` off mapping therefore does not send nothing: it raises the requested level to the next one the model does advertise, which switches thinking on. Measured with a null off mapping and a requested off: the default format sent `reasoning_effort: "minimal"`, and the deepseek format sent `thinking: {type: "enabled"}` with `reasoning_effort: "low"`. The same shape appears live: `space-bunny-free --thinking off` on both products ran at `low` with reasoning tokens counted. The downward half of the search matters the same way: a ladder that advertises `max` without `xhigh` answers a request for `xhigh` with `max`, which is why the fallback range this extension uses stops at `high`.

`compat.thinkingFormat: "deepseek"` sends `thinking: {type: ...}` for the enabled state and `thinking: {type: "disabled"}` for the disabled one, putting the level itself in `reasoning_effort`. The default format sends only `reasoning_effort`, and the disabled case sends the map's off value. `compat.supportsReasoningEffort: false` discards `reasoning_effort` at every level while leaving the deepseek toggle in place, so a map that still names high and max advertises two levels the provider never receives.

Which of these bite depends on the model's baked entry, and the two products differ:

| Model | Product | Defect present |
|---|---|---|
| `deepseek-v4-flash`, `-v4-flash-vision-exp`, `-v4-pro`, `-v4.1-flash` | opencode-go | deepseek toggle at the disabled level, and no off key in the map |
| `kimi-k2.6` | opencode-go and opencode | deepseek toggle at off, and `supportsReasoningEffort: false` discarding every mapped level |
| `deepseek-v4-flash`, `-v4-pro`, `-v4.1-flash` | opencode | no deepseek toggle in the baked entry; `off: null` instead, so the disabled level is unavailable rather than ignored |
| `grok-build-0.1` | opencode | none: `supportsReasoningEffort: false` with no level above off is inert |

`liveOnlyModelConfig` therefore omits `supportsReasoningEffort` entirely, which lets pi auto-detect it from the endpoint, and marks every level the provider does not advertise as `null`.

### Where this defect lives, and how to re-validate it

**Point-in-time finding, pi 1.0.0, 2026-10-03.** The defect sits at two levels at once, and neither is the family. pi's baked catalog carries `compat` and `thinkingLevelMap` per model entry, and the same model shape is duplicated under `opencode-go` and under `deepseek`; there is no provider-level compat block to fix. What differs between those two providers is the gateway, and the gateway is a property of the provider. `opencode-go` needs the disabled state as `reasoning_effort: "none"`, the default format's off value. The `deepseek` provider's own API needs the `deepseek` toggle. So the broken data is per model, the requirement that makes it broken is per provider, and the correction is a per-model override under the provider whose gateway needs it.

Two shapes break the disabled state on `opencode-go`, both in the baked map:

| Baked entry | pi builds, at `off` | Why it is wrong |
|---|---|---|
| no `off` key (`deepseek-v4-flash`, `-v4-flash-vision-exp`, `-v4-pro`) | `thinking: {type: "disabled"}` | an absent key counts as supported, so `off` survives and the deepseek toggle carries a disable signal this gateway ignores |
| `off: null` (`deepseek-v4.1-flash`) | `thinking: {type: "enabled"}` and `reasoning_effort: "low"` | `null` marks the level unsupported, so `off` clamps upward to `low` and turns thinking on |

The correction in force is the `opencode-go` `modelOverrides` block in `models.json`: it sets `compat.thinkingFormat: "openai"` and an explicit `off: "none"`, so pi sends `reasoning_effort: "none"`. `models.json` applies after any extension list, so it stays the top layer.

**To re-validate against a new pi**, build the payload locally; no network and no key are required. Drive the completions adapter with a stub `fetch` that refuses, and read the payload through `onPayload` at `reasoning: "off"`:

```js
const fields = ["thinking", "reasoning_effort", "reasoning", "enable_thinking"];
// A corrected model carries reasoning_effort: "none" and no thinking: {type: "enabled"}.
```

A fresh contributor validates in three steps: list the `opencode-go` ids whose baked `compat.thinkingFormat` is `deepseek`; build each at `off` and record which field carries the disable signal; then confirm each is covered by a `models.json` override that yields `reasoning_effort: "none"`. A model that yields `thinking: {type: "enabled"}` at `off` is a live defect, and the same probe says whether a new pi fixed the baked entry and the override can be dropped.

### `minimax-m2.7`: pinned to pi's baked value, untested

**Point-in-time note, 2026-10-03.** pi bakes `minimax-m2.7` over `openai-completions`, and models.dev names `@ai-sdk/anthropic` for it, so the transport derivation would move it to `anthropic-messages`. The difference could not be tested: the workspace's Go monthly quota is exhausted, every Go model answers `429 GoUsageLimitError` on both surfaces before the request body is read, and the free tier does not carry this model. Both surfaces route it, so neither is ruled out.

`transports` therefore pins the id to pi's baked value, `openai-completions`. Remove the pin once the quota resets and the surfaces can be compared: send one request to `/inference/go/v1/chat/completions` and one to `/inference/go/v1/messages`, each with the `x-opencode-session` header, and keep the surface that answers.

## Verified assumptions

Every row was checked on the date given. Each names the method that produced it and the code that would falsify it, so a reader can tell when a row has gone stale. The operator's expectation is that some of these stop being true when pi fixes the underlying behaviour; the point of the table is to make that visible rather than silent. The rows were last walked against pi 1.3.0 on 2026-10-15; a row that moved is marked `MOVED` with its original claim struck through.

| # | Assumption | Verified | Method | Falsified by |
|---|---|---|---|---|
| A1 | A legacy `ProviderConfig` whose `refreshModels` returns a list replaces the provider's whole catalog | 2026-10-15 | `applyExtension` in pi's `dist/core/provider-composer.js` still maps `config.models` and drops the base catalog, and a returned `refreshModels` list is routed through the same replacement; the legacy `ProviderConfig` form still has no merge path. Re-walked against 1.3.0, plus the in-process measurement above and `composition.test.ts` | `applyExtension` gaining a merge path, or pi adding a non-replacing registration form |
| A2 | A model missing from the catalog resolves to a clone of `defaultModelPerProvider[provider]` with only id and name replaced | 2026-10-15 | `buildFallbackModel` in pi's `model-resolver.js` (1.3.0 line 208) still clones `defaultModelPerProvider[provider]` and replaces only `id` and `name`; the table still exports 41 providers. Re-walked against 1.3.0. The earlier cost observation has moved: `defaultModelPerProvider["opencode-go"]` is now `kimi-k3`, not `kimi-k2.6`, so the fallback's concrete output changed while the rule did not | the fallback builder, or the table `defaultModelPerProvider` |
| A3 | ~~No pi call site passes `allowModelNetwork: true`, so an extension's `refreshModels` never sees `allowNetwork: true`~~ **FALSIFIED 2026-10-02.** The extension's own startup output carried `[model-refresh] live model list: 43 models from https://opencode.ai/zen/go/v1/models`, which is only reachable when `context.allowNetwork` is true. The call site has not been located, so the row is retired rather than rewritten; what is now established is that a network refresh reaches the extension on a normal start, which is the opposite of what the row asserted | 2026-09-30 | every `ModelRuntime.create` call site in `dist/`, and the two `allowNetwork: !0` sites in the bundle; no `[model-refresh] live model list` line ever appears at startup | **already false.** Superseded by A13 |
| A4 | An absent map key is supported; only `null` is unsupported, except that `xhigh` and `max` need an explicit mapping | 2026-10-15 | `getSupportedThinkingLevels` in `pi-ai/dist/models.js` is unchanged in rule on 1.3.0; the level map handed to pi's request builder is read back off the built payload by `thinking.test.ts` and `wire.test.ts` | the level-selection code in pi's bundle |
| A5 | An unsupported level is clamped to the nearest supported one, searching upward first and then downward | 2026-10-15 | `clampThinkingLevel` in `pi-ai/dist/models.js:692` is unchanged in rule on 1.3.0; the built payload for a null off mapping carries `reasoning_effort: "minimal"`, and the live probe still shows `off` becoming `low` | the same level-selection code |
| A6 | `supportsReasoningEffort: false` drops `reasoning_effort` at every level but keeps the deepseek toggle | 2026-10-15 | the built payload for a baked compat block on 1.3.0 carries `thinking: {type: "enabled"}` and no effort; re-probed across every `thinkingFormat`, `reasoning_effort` is absent at every level while the format's own toggle survives | the request builder in `pi-ai/dist/api/openai-completions.js` |
| A7 | ~~`reasoning_effort: "none"` is accepted by some models and rejected by others, on both products, for a request format that emits an effort at all~~ **MOVED 2026-10-15.** The per-model split still holds, but its named evidence is stale: `space-bunny-free` has left the baked `opencode-go` catalog and the Zen free tier now answers 403 (A8), so the 400/400 observation no longer reproduces. Re-probed on 1.3.0 with the candidate's own CLI against models still in the catalog: `cat-jam-free` rejects `none` with 400 `invalid_request_error` and `step-5-preview-free` requires reasoning, while `longcat-2.5-preview-free` accepts it, so acceptance is still a per-model gateway property | 2026-10-15 | live probes; `knowledge_opencode_gateway_matrix.sh` | the gateway, or the probe test turning red |
| A8 | ~~The Zen free tier answers 403 to any client that is not the OpenCode client, so a Zen free model cannot be probed from pi~~ **MOVED 2026-10-03; MOVED BACK 2026-10-15.** The gateway re-tightened the client check: on `opencode.ai/inference/v1` every header variant - `x-opencode-client: pi`, `opencode`, and none - answers 403 `FreeTierError`, and a bogus key returns the same 403 rather than 401. pi still sends `x-opencode-client: pi` (`provider-attribution.js`) | 2026-10-15 | live probe against `opencode.ai/inference/v1` with `OPENCODE_API_KEY`; `/v1/models` still returns 200; pi's header read from `provider-attribution.js` | the gateway lifting the check again |
| A9 | ~~The persisted pi.dev entry is newer than the baked data, so the store gate opens~~ **MOVED 2026-10-03, RE-MEASURED 2026-10-04 and 2026-10-15.** The gate compares two clocks neither party controls jointly: `remoteModels` admits the persisted catalog only while its `lastModified` - the `Last-Modified` header pi.dev serves - is later than the installed build's baked `generatedAt`. It opens and closes as either side moves, so it is not a property of a pi version | 2026-10-15 | the 1.3.0 baked manifest `generatedAt` is `2026-10-15T19:00:55.287Z`, so the build clock moved with the release; 1.3.0 adds a 4h `checkedAt` skip on the network request but restores the persisted overlay before that check, so admission is unchanged | pi.dev republishing its catalog after the installed build reopens the gate, and a build newer than pi.dev's last publish closes it; the trigger is either party's clock, not a pi release |
| A10 | ~~`space-bunny-free` is absent from pi's baked `opencode-go` catalog and present in the persisted pi.dev entry~~ **MOVED 2026-10-03; MOVED 2026-10-15.** The baked `opencode-go` catalog no longer carries `space-bunny-free`: 1.3.0 ships 29 `opencode-go` chat ids whose only bunny is `space-bunny`, while `space-bunny-free` now sits in the baked `opencode` (non-Go) catalog. The original first half is true again, and the 2026-10-03 inference that the store copy was redundant no longer follows | 2026-10-15 | the 1.3.0 bundle's `opencode_go_default` (29 chat ids, no `space-bunny-free`) and `opencode_default` (carries it); confirmed with the candidate's `--list-models bunny` | a pi release that restores `space-bunny-free` to the baked `opencode-go` catalog |
| A11 | pi's `mergeModels` overlays by whole-entry replacement | 2026-10-15 | `mergeModels` in `dist/core/remote-catalog-provider.js:19` still keys on `type` + id and stores the whole entry, so a dynamic entry wholly replaces a baseline entry, and `withRemoteCatalog` still routes through it. Re-walked against 1.3.0. Caveat: the row's second half is stale in the tree - `mergeCatalogs` no longer exists and the extension implements `unionFirstWins` with field-level first-wins (`catalog.ts`) | a pi release changing the merge, the gate or the provider filter, which the `agrees with pi` case turns red |
| A12 | `mergeModels` is unreachable from an extension on 0.87.1, 0.99.2, 1.0.0 and 1.3.0, so the copy is forced | 2026-10-15 | in 1.3.0 the function is still a module-local in `dist/core/remote-catalog-provider.js` with no `export`, the package entry names 157 exports with no `mergeModels`, and `package.json` publishes only `.` and `./rpc-entry`, neither reaching that module | a pi release that exports `mergeModels` from a published subpath or from a package entry |
| A13 | A TUI session reaches an extension's `session_start` handler with a usable `ctx.ui`, and `ctx.mode` reads `tui` there | 2026-10-15 | `ExtensionContext` in 1.3.0 still carries `ui`, `mode` and `hasUI` (`types.d.ts:213`), and `interactive-mode.js` still starts the UI before binding extensions, so `session_start` runs with `mode: "tui"` | pi dropping `ui` from `ExtensionContext`, or `session_start` firing before the interactive TUI mounts |
| A14 | `refreshModels` runs before any extension UI exists, so its output cannot be rendered as it happens | 2026-10-15 | on 1.3.0 `createAgentSessionServices` still awaits a refresh before the runtime returns, and `main.js` builds `InteractiveMode` only after that, so the startup refresh completes before the first component that owns a UI | pi awaiting a provider refresh after the TUI mounts, which would make the working message observable on the first refresh and retire this row |

## Where the output goes

The extension writes nothing to the console in TUI mode. The TUI owns the terminal, and a line written behind its back lands inside the rendered frame; the operator reported exactly that, with every line after the extension's own output drawn against the wrong frame.

`refreshModels` records what the served catalog gained, lost and revised as data (`CatalogReport`), and `report.ts` renders the delta into pi's UI with one `ctx.ui.notify` per notice. A catalog change renders `updated catalog: +n / -n, m revised`, where `+n` and `-n` count keys added and removed and `m` counts keys present on both sides whose fields changed. A source that failed renders its own warning. A run that changed nothing and failed nothing renders nothing: the message is a function of the catalog transition, so silence is the correct rendering of a transition that did not move.

The report is the served catalog's before/after state, not a source count, because a raw source count describes a different state from the catalog the admission gate produces. The first refresh of a session diffs against the offline union, the catalog the extension serves with no live source, so it carries the live contribution; a later refresh diffs against the union the last refresh returned.

The rendering happens on `session_start`, because that is the first event carrying a UI, and a refresh after that point renders on completion. The "Refreshing model catalogs..." working message is pi's own picker status rather than an extension surface, so it cannot appear for the startup refresh, which completes before the TUI mounts (A14).

The same `notify` surface announces a saved default the model scope discarded; the rule is in `## The default model and the scope order`.

In `print`, `json` and `rpc` mode there is no frame to corrupt, so the console stays the sink there. `ctx.mode` is the discriminator, not a guess.

## The default model and the scope order

`enabledModels` in `settings.json` is a list of glob patterns, and `resolveModelScopeFromModels` walks it in order, appending matches and deduplicating as it goes. The order decides the first resolved match, the first model the cycle key moves to, and which fallback a missing key reaches. The order is load-bearing, and neither pi's settings schema nor `/scoped-models` says so.

pi 1.3.0's CLI selects a saved `defaultProvider`/`defaultModel` first when that model resolves inside the scope and its provider has configured auth (`buildSessionOptions`). `findInitialModel` consults the scope before the saved default only on the path where the CLI passes no model; there it returns `scopedModels[0]` and sets `fallbackMessage: undefined`. The shipped `settings.json` therefore leads with an ordered fallback chain rather than the saved default: `opencode-go/deepseek-v4.1-flash`, `openrouter/~deepseek/deepseek-flash-latest`, `openrouter/deepseek/deepseek-v4-flash`, then the `opencode-go/*`, `deepseek/*`, `openrouter/z-ai/*` and `openrouter/qwen/*` families. With the DeepSeek key present the saved default is in scope and wins; without it the first authenticated fallback wins. `failover/*` is absent because the extension is inert unless `MODEL_FAILOVER_ENABLED` is set. `tests/knowledge/knowledge_pi_model_selection.sh` drives pi's RPC `get_state` across four auth configurations and asserts the selected model, with no prompt and no model call.

The extension does not correct the selection. It supplies the catalog the resolver reads, and at `session_start` it announces a saved default the scope discarded. The saved pair is read through `pi.getSettings()`, the `ExtensionAPI` accessor; pi's event context carries no settings accessor, so the caller reads the settings once and passes them into the pure guard. The guard is the resolver's own step-3 test: the announcement fires only when `defaultProvider` and `defaultModel` are set, `ctx.scopedModels` is non-empty, `ctx.modelRegistry.find(defaultProvider, defaultModel)` returns a model whose provider has configured auth, and `ctx.model` is not that model. The notice names both models: `saved default <provider>/<id> is outside the model scope; started on <provider>/<id>`. It does not call `ctx.setModel`, because that would put pi's resolution ladder inside an extension and would disturb a resumed session's model, a `--model` override and the cycle key alike. An empty scope discards nothing, because the resolver consults the default there; a default that is absent or unauthenticated is one pi would not have honoured either, so the extension stays silent rather than reporting a discard that did not happen.

## Wanted from pi

Two surfaces would let this extension put its state where the operator looks, and neither is reachable from an extension today. Both are pi feature requests, recorded here so they are not re-derived.

- **A provider-supplied refresh status line.** `ModelSelectorComponent` renders `Refreshing model catalogs...`, `Model catalogs refreshed.` and `Could not refresh model catalogs: <error>` from private literals. `RefreshModelsContext` carries `credential`, `stored`, `publish`, `allowNetwork`, `force` and `signal` with no status channel, and `ModelsRefreshResult` carries only `aborted` and `errors`, so a provider can influence that line only by throwing, which would turn a reconciliation detail into a refresh failure.
- **A per-model display badge.** A picker row renders the model `id`, a `[provider]` badge and an optional `default` badge. A model's `name` appears only in the `Model name:` detail line, and neither `Model` nor `ProviderModelConfig` carries a badge, tag or suffix field, so a provider cannot mark one of its own models in the list. Decorating the `name` reaches the detail line only, and decorating the `id` changes identity, which search, resolution, scoping, `enabledModels` and `defaultModelPerProvider` all match on.

## Open, not established

Three probes need a key or a quota the workspace does not have. Each is a deferred knowledge test: it is resolved by the next reader who can run it, and none of them blocks a decision here.

- **`kimi-k2.6` is unreachable with this key on both products**, answering 403 `Model access is disabled`. Its defect class therefore rests on the built payload for its exact baked compat block, not on a live response. The same limit applies to every other model the account cannot reach, which is most of the Zen catalog: only `space-bunny-free` was reachable there.
- **A7's `glm-5.3-flash` case is quota-blocked.** A7 claims some models accept `reasoning_effort: "none"` and others reject it; `space-bunny-free` returns 400 on both products and `longcat-2.5-preview-free` accepts it on `opencode-go`, so the split is real but its second data point is unmeasured. A format that emits no effort at all, such as the deepseek toggle, is outside A7's domain rather than a gap in it.
- **`qwen3.6-plus` needs a live probe against both adapters.** If a future pi release drops it from `opencode-go` and no fresher persisted entry supplies it, the extension would serve it on `openai-completions` against the adapter the other product uses, and nothing in the suite notices. The probe is one request to each surface; see `## Invariants`.

## Tests

`tests/extensions/pi/model-refresh/` holds the suite. The node tests need no network, no API key, and no model runtime: they take an injected fetcher, and where a request shape matters they read pi's built payload through the `onPayload` hook and hand the request to a `fetch` stub that refuses.

Two of the files are knowledge tests under the Test Placement rule, because the seam is external. `wire.test.ts` probes pi-ai's request builder, a library this repository does not maintain. `knowledge/knowledge_opencode_gateway_matrix.sh` probes the gateway, and needs a key and spends requests. `knowledge/knowledge_model_refresh_real_load.sh` loads the extension in a real pi session under a pseudo-terminal, because the unit suite's hand-built contexts can encode the extension's assumption about pi instead of pi's API.

| File | Covers |
|---|---|
| `catalog.test.ts` | the union: store gating, merge order, per-source failure, duplicates |
| `thinking.test.ts` | level-map derivation, null versus absent, unsendable levels |
| `gather.test.ts` | the fetch paths: the offline phase never calls the fetcher, a failed source narrows |
| `composition.test.ts` | the defect itself, driven through pi's composer, with the old registration as the control |
| `load.test.ts` | the module graph, the registration shape under jiti, and the `session_start` routing per run mode |
| `report.test.ts` | the delta line, the silence on no change, the failure lines, the pre-UI hold, and the assertion that the reporter writes nothing to the terminal |
| `default-model.test.ts` | the saved-default announcement guard: the four silent cases and the one that speaks |
| `wire.test.ts` | knowledge: the built request payload per thinking level and compat block |
| `fixtures.ts` | the shared model, store and models.dev builders the invariant cases draw on |
| `invariants.ts` | the invariant catalog: one named statement per invariant, the state/transition/guard classification, the transition table, the totality check, and the per-source and per-level cases derived rather than listed |
| `invariants.test.ts` | one case per catalog entry, over the real product surface, plus the machine-run totality check, printing the invariant report |
| `mutation/catalog.ts` | one row per deliberate break of the extension, each naming the invariant it attacks |
| `mutation/runner.ts` | the replay engine: a temp mirror per row, one child process, the six verdicts |
| `mutation.test.ts` | the gate: a control row, an attribution check, and a `proven` verdict per row |
| `knowledge/knowledge_opencode_gateway_matrix.sh` | knowledge, live: per-model acceptance of the disabled effort; needs a key |
| `knowledge/knowledge_model_refresh_real_load.sh` | knowledge, live: the extension loads and its TUI branch runs in a real pi session; needs a key |

## Invariants

`invariants.ts` names what must hold, and `invariants.test.ts` holds each one with a case; the report prints one line per case and a red line reads as an invariant id. `mutation/catalog.ts` then asks the other question, whether a green suite is evidence: each row is a defect the design rejects, and the gate fails unless the suite turns red against it. The gate is what turned up the two survivors a green suite once hid, a served entry with a zero context window and an empty baked catalog that dropped the persisted store.

Every invariant is one of three classes, and the class states what the invariant constrains. A **state invariant** holds whenever the component is at rest. A **transition invariant** holds of one firing of a transition. A **guard invariant** holds of one guard. An invariant that fits none of the three is not an invariant, and is rewritten or dropped.

| Class | Invariants |
|---|---|
| state | M1, M3, M4, M5, M7, M8, L1, C1, C2, C4, T1, T2, T3 (both cases), N1, N2, R1 |
| transition | U1, U2, U3, U4, G2 (all three cases), M2, M6, L2, L3, L4, L5, T4, W1, D1 |
| guard | G1, G3, G4, C3 |

The cache device's invariants are a separate family, in `invariants.ts` alongside the catalog's. Its machine is in `## The update and catalog state machine`, with states `K0`-`K2` and transitions `Z1`-`Z5`.

| Id | Class | Holds |
|---|---|---|
| E1 | state | in `K0`, the device holds no content, and the next `seedRead` emits `absent` |
| E2 | state | in `K1`, the device holds servable entries, and the next `seedRead` emits `received(cache payload)` |
| E3 | state | in `K2`, the file is unusable, and the next `seedRead` emits `absent` without throwing |
| E4 | transition | a read that finds nothing usable emits `absent` and never throws |
| E5 | transition | a read that finds content emits `received(cache payload)` carrying exactly the stored entries |
| E6 | transition | a successful write lands in `K1`, so the next read returns exactly what was written |
| E7 | transition | a failed write emits `write-failed(reason)` and leaves the file and the state unchanged |
| E8 | transition | the write stores the answering endpoint's returned ids' entries, and nothing else |
| E9 | transition | the write runs only when the endpoint answered; a failed or absent endpoint writes nothing |
| E10 | transition | the cache is additive: a served key keeps its fields, and a cached id adds only a key no earlier source supplied |
| E11 | transition | the seed read runs before the endpoint is consulted |
| E12 | guard | the read's outcome is decided by the file's content, version and endpoint map, not the source state |
| E13 | guard | a file that does not parse, carries an unknown version, or lacks the declared endpoint key is `K2`, never content |
| E14 | transition | the read never gates on `writtenAt` or `retrievedAt` |

`invariants.ts` carries that classification as data, in `CLASSIFICATION`, and carries the machine itself in `STATES` and `TRANSITIONS`, one entry per named transition with its event, its source states and its guard. A machine-run totality check then asserts what the enumeration's completeness rests on: every catalog case is classified, no classification is stale, every state and transition the record names is held by a case or carries a reason, and every edge a case names exists. It also applies the sixth rule, that no state has two transitions on one event whose guards both hold, which for a shared event means the guards are distinct. A case may point outside the catalog machine, at the declaration parser (`DECL`), the built request payload (`WIRE`) or the suite's own bijection (`HARNESS`); those edges are named in `EXTERNAL_EDGES`.

Two properties of the gate matter when reading its verdicts. A mirror the suite cannot run green in would make every row `proven`, so a control row replays an unmutated mirror and must return `survived`. A row that passes because something other than its invariant failed proves nothing, so the gate requires a failing case to name the row's invariant, and rejects a row whose only failure is a crash.

Every invariant holds a row in that catalog except R1. R1 is the bijection between the catalog and the test file, so a mutation of it mutates the gate: the row would change the structure that decides the verdict rather than a product line the suite could catch. The exemption is recorded here rather than paid for with a row that would prove nothing.

The transport tables in `catalog.ts` decide only for an id pi does not carry; where pi carries the id, pi's entry wins through the union's first-wins fold. Invariant M8 tests the derivation rule itself with synthetic inputs: a declared entry wins over the metadata, the metadata's `@ai-sdk/openai` and `@ai-sdk/anthropic` labels name the responses and messages adapters, and an id no source classifies falls to the completions surface. The suite does not reconcile the tables against pi's live baked catalog, because such a reconciliation can fail on external data drift while the rule stays correct. Reconciling the tables by hand on 2026-09-30 removed four ids they claimed (`minimax-m2.7`, `qwen3.6-plus`, `qwen3.7-max`, `qwen3.7-plus`), which pi carries as `openai-completions`.

The tables leave one risk open, stated here because no case can watch it. Of the four removed ids, only `qwen3.6-plus` is carried by pi's `opencode` catalog at all, and it is carried there as `anthropic-messages`; `minimax-m2.7` is `openai-completions` on that product and `qwen3.7-max` and `qwen3.7-plus` appear on neither. So if a future pi release drops `qwen3.6-plus` from `opencode-go` and no fresher persisted entry supplies it, the extension would serve it on `openai-completions` against the adapter the other product uses. Nothing in the suite notices, because the live layer only builds an entry for an id the earlier sources do not have, and pi has the id. The fix is a live probe of that id against both adapters, which needs a key and is not yet done.

The folder is wired into `make test` through `tests/test_model_refresh.sh`, which runs the node suite in one process and guards the file list: a new node test file that the wrapper does not name fails the guard. The extension's knowledge script is syntax-checked by `scripts/check_test_smoke.sh`, which now reaches `tests/extensions/**/knowledge/` in addition to `tests/knowledge/` and `tests/integration/`.

## Local overrides

Nothing in this extension corrects a baked catalog's thinking behaviour, because a correction has to be per model and per product, and `none` is only safe where it has been measured. `models.json` `modelOverrides` is the layer for that, and it stays the top layer: pi applies it after this extension's list, so an override here still wins.
