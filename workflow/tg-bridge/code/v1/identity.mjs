// The v1 component's identity. Hardcoded: the implementation states what it is,
// and the supervisor reads this file rather than inferring it from the
// environment or the folder name. Never env-derived.
export const IDENTITY = Object.freeze({ impl: "v1", entry: "telegram-bridge.mjs" });
