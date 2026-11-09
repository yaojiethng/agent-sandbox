// Fake RPC agent. It answers the control commands the door sends and records
// every command to HARNESS_PI_LOG so a test can assert the pipe, not the effect.
import { createInterface } from "node:readline";
import { appendFileSync } from "node:fs";

const log = process.env.HARNESS_PI_LOG;
const record = (line) => {
  if (log) appendFileSync(log, `${line}\n`);
};
let state = { sessionId: "harness", sessionFile: "/tmp/harness-session.jsonl" };
const send = (value) => process.stdout.write(`${JSON.stringify(value)}\n`);

createInterface({ input: process.stdin }).on("line", (line) => {
  record(line);
  const command = JSON.parse(line);
  const ok = (data = {}) => send({ type: "response", id: command.id, command: command.type, success: true, data });
  switch (command.type) {
    case "get_state":
      return ok(state);
    case "new_session":
      state = { sessionId: `s${Date.now()}`, sessionFile: `/tmp/s${Date.now()}.jsonl` };
      return ok({ cancelled: false });
    case "switch_session":
      state = { sessionId: "switched", sessionFile: command.sessionPath };
      return ok({ cancelled: false });
    case "set_session_name":
      return ok();
    case "compact":
      return ok({ estimatedTokensAfter: 1 });
    case "prompt":
      ok({ disposition: "started" });
      setTimeout(() => send({ type: "agent_settled" }), 100);
      return;
    default:
      return ok();
  }
});
setInterval(() => {}, 1000);
