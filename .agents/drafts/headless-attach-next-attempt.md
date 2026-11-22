# Continue W3 -- detached session lifecycle and terminal access

**Origin:** the prototype run on `feat/headless-attach`, 2026-11-22. This brief is a draft under `.agents/drafts/`, so no live dispatch path reaches it until the operator promotes it.

## Context

The first two commits on the branch deliver the detached path:

- `f52a5d19` `feat: decouple the agent session from its attach client`
- `f9c9d645` `refactor: retire serve as a lifecycle mode`

`agent-sandbox start --headless` starts the standard agent service with `docker compose up -d`, spawns `scripts/session_lifecycle_worker.sh` with `setsid --fork`, and returns. The worker waits on the agent container, tears the session down, and records `last_stopped`. `agent-sandbox attach` resolves the running container from the `.compose` registry and runs `docker attach --sig-proxy=false`.

The feature tests pass: `tests/test_run_agent.sh`, `tests/test_attach.sh`, `tests/test_start_agent.sh`, `tests/test_makefile_template.sh`, `tests/test_onboard.sh`, and `tests/test_trace_compose_gen.sh`. Lint is clean.

## Open work

1. **Stop delegation.** `scripts/stop.sh` still stops and removes containers and the network itself. The worker records the stop and its `compose down` is idempotent, so the observed behaviour is correct. The planned shape is for stop to stop only the agent container when a live worker owns the session, and leave teardown to that worker.

2. **Worker crash recovery.** If the worker dies after the container exits and before it writes `last_stopped`, the session log stays open and the pidfile may remain. Decide whether stop, the next start, or a reconcile pass repairs it. A stale pidfile is ignored by `kill -0`, but the session log is not.

3. **A different session on the same sandbox.** The live-worker guard covers one session id. A second headless start creates a new session id and can reset the volume while another session runs. Decide whether the guard belongs at the sandbox level.

4. **The real host test.** The tests use the docker stub. Run the path on the host with herdr: start headless, attach from a pane, kill the pane, reattach, stop, and confirm the container's exit-time session export. The main unmeasured risk is a TUI running with no attach client reading its TTY.

5. **Decision record.** The W3 row still carries the decision-record task open. Record that the access layer is a client and the worker owns teardown, with the `setsid --fork` boundary and the `--sig-proxy=false` rule.

6. **The full suite under parallel load.** `TEST_PARALLEL=8 bash scripts/run_tests.sh` showed 1599/1601 passing. `test_env_read_discipline.sh` needed its census updated for `scripts/attach.sh` and now passes alone. `test_lint_umbrella.sh` timed out at 20s under load and passes alone; this is the known per-file deadline row, not a new defect.

## Pitfalls from this attempt

- Do not remove test functions with a greedy comment-matching regex. `s/(?:^#.*\n)*^test_name\(\) \{.*?^\}\n//ms` ate from the file header through the function and destroyed most of `tests/test_run_agent.sh`. Restore from `HEAD` and remove one function with a bounded blank-line prefix instead.
- `docker attach` must keep `--sig-proxy=false`. Without it, a signal sent to the attach client is proxied into the agent container and can stop the session.
- The worker must start with `setsid --fork`, not `nohup`. Herdr finds victims by the pane child's process session id, so the worker has to leave that session.
- The parent `run_agent.sh` must disarm its own `TEARDOWN_NEEDED` trap after spawning the worker. Otherwise the parent tears the session down as it exits.
- `stop.sh` may remove the container before the worker's `docker wait` returns. The worker must tolerate a failed wait and still run teardown.

## Done when

The open work above is either implemented or filed as its own roadmap row, the host path is exercised once, and the full suite is green in the environment it runs in.
