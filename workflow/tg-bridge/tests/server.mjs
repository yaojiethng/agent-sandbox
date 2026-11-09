// Fake Telegram Bot API. usage: node server.mjs <port> <scenario.json> <out.jsonl>
// scenario: { "batches": [ [update, ...], ... ] } -- one batch per getUpdates.
// With "holdPolls": true a long poll stays open until the client disconnects,
// and "holdMarker" records that the poll is held. Every sendMessage body is
// appended to <out.jsonl>.
import { appendFileSync, readFileSync } from "node:fs";
import { createServer } from "node:http";

const port = Number(process.argv[2]);
const scenario = JSON.parse(readFileSync(process.argv[3], "utf8"));
const out = process.argv[4];
const batches = [...scenario.batches];
const holdPolls = scenario.holdPolls === true;

const send = (res, payload) => {
  const body = JSON.stringify(payload);
  res.writeHead(200, { "content-type": "application/json", "content-length": Buffer.byteLength(body) });
  res.end(body);
};

createServer((req, res) => {
  let raw = "";
  req.on("data", (chunk) => (raw += chunk));
  req.on("end", async () => {
    const method = req.url.split("/").pop();
    const body = raw === "" ? {} : JSON.parse(raw);
    if (method === "getMe") return send(res, { ok: true, result: { username: "harness_bot" } });
    if (method === "sendMessage") {
      appendFileSync(out, `${JSON.stringify(body)}\n`);
      return send(res, { ok: true, result: { message_id: 1 } });
    }
    if (method === "getUpdates") {
      // The door's first-run backlog drop asks with timeout 0; it must not eat
      // a batch meant for the poll loop.
      if (body.timeout === 0) return send(res, { ok: true, result: [] });
      if (holdPolls) {
        if (typeof scenario.holdMarker === "string") {
          appendFileSync(scenario.holdMarker, "held\n");
        }
        await new Promise((resolve) => {
          res.on("close", resolve);
          req.on("aborted", resolve);
        });
        return;
      }
      const batch = batches.shift() ?? [];
      if (batch.length === 0) await new Promise((resolve) => setTimeout(resolve, 300));
      return send(res, { ok: true, result: batch });
    }
    send(res, { ok: false, description: `unknown method ${method}` });
  });
}).listen(port, "127.0.0.1", () => console.error(`fake telegram on ${port}`));
