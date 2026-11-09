// workflow/tg-bridge/code/records.ts
//
// The durable records the door, the client and the harness all read and write.
// One Schema definition per record means a shape change is visible in one place
// and a malformed record is a typed parse failure rather than a silent cast.

import * as Schema from "effect/Schema";

export const RequestOp = Schema.Literal(
  "status",
  "session",
  "new",
  "name",
  "compact",
  "reload",
  "impl",
);
export type RequestOp = Schema.Schema.Type<typeof RequestOp>;

export const RequestArgs = Schema.Record({ key: Schema.String, value: Schema.Unknown });
export type RequestArgs = Schema.Schema.Type<typeof RequestArgs>;

// A lock written by a current door carries the holder's full identity.
export const BridgeLockRecord = Schema.Struct({
  pid: Schema.Number,
  host: Schema.String,
  session: Schema.String,
  revision: Schema.String,
  startedAt: Schema.String,
});
export type BridgeLockRecord = Schema.Schema.Type<typeof BridgeLockRecord>;

// Older doors wrote only the pid, as a JSON number and sometimes as a decimal
// string. The decoder accepts either and normalises it to a pid-only record; a
// writer always emits the full record.
const PidOnly = Schema.Struct({ pid: Schema.Number });
const LegacyPid = Schema.Union(Schema.Number, Schema.NumberFromString);
const LegacyBridgeLock = Schema.Union(
  Schema.transform(LegacyPid, PidOnly, {
    strict: true,
    decode: (pid) => ({ pid }),
    encode: (record) => record.pid,
  }),
  PidOnly,
);

const BridgeLockValue = Schema.Union(BridgeLockRecord, LegacyBridgeLock);

// The lock lives in a file. Reading its text and reading an already parsed
// value are both supported, because the door reads the file and the harness
// inspects the value.
export const BridgeLock = Schema.Union(BridgeLockValue, Schema.parseJson(BridgeLockValue));
export type BridgeLock = Schema.Schema.Type<typeof BridgeLock>;

export const RunRecord = Schema.Struct({
  startedAt: Schema.String,
  pid: Schema.Number,
  host: Schema.String,
  session: Schema.String,
  revision: Schema.String,
  impl: Schema.optional(Schema.Literal("v1", "v2")),
  supervisorPid: Schema.Number,
});
export type RunRecord = Schema.Schema.Type<typeof RunRecord>;

export const Request = Schema.Struct({
  id: Schema.String,
  op: RequestOp,
  args: RequestArgs,
  at: Schema.String,
  by: Schema.String,
  host: Schema.String,
  session: Schema.String,
  revision: Schema.String,
});
export type Request = Schema.Schema.Type<typeof Request>;

export const AuditDoor = Schema.Struct({
  pid: Schema.Number,
  host: Schema.String,
  revision: Schema.String,
  tree: Schema.String,
});
export type AuditDoor = Schema.Schema.Type<typeof AuditDoor>;

export const AuditLine = Schema.Struct({
  at: Schema.String,
  id: Schema.NullOr(Schema.String),
  op: RequestOp,
  args: RequestArgs,
  by: Schema.String,
  host: Schema.String,
  session: Schema.String,
  revision: Schema.String,
  door: AuditDoor,
  outcome: Schema.Literal("done", "retry"),
});
export type AuditLine = Schema.Schema.Type<typeof AuditLine>;

export const decodeBridgeLock = Schema.decodeUnknownSync(BridgeLock);
export const decodeRunRecord = Schema.decodeUnknownSync(RunRecord);
export const decodeRequest = Schema.decodeUnknownSync(Request);
export const decodeAuditLine = Schema.decodeUnknownSync(AuditLine);

// The text form of the lock is a file; a legacy file is a bare pid, which is
// valid JSON, and a current file is the full record.
export const decodeBridgeLockText = decodeBridgeLock;

export const encodeBridgeLock = Schema.encodeSync(BridgeLock);
export const encodeRunRecord = Schema.encodeSync(RunRecord);
export const encodeRequest = Schema.encodeSync(Request);
export const encodeAuditLine = Schema.encodeSync(AuditLine);
