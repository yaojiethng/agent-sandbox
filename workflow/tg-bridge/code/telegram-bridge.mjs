#!/usr/bin/env node
// workflow/tg-bridge/code/telegram-bridge.mjs
//
// Compatibility entry. The pre-split supervisor resolves this path, and the
// baked image of that supervisor still does, so it stays for one release.
// The implementation lives in v1/; the current supervisor resolves that path
// directly.

import "./v1/telegram-bridge.mjs";
