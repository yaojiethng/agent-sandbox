// workflow/tg-bridge/tests/load-check.test.ts
//
// The supervisor's load guard: a candidate that parses and whose imports
// resolve is accepted; one that does not parse, or names a package that is not
// installed, is refused. The second case is what lets serve mode fall back to
// the baked door when a tree copy has no node_modules.

import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { ROOT, finish } from "./harness.ts";
import { loads } from "../code/load-check.mjs";

const COUNTS = process.env.LOAD_CHECK_COUNTS ?? "";

test("load check", () => {
  const work = mkdtempSync(join(tmpdir(), "tg-bridge-load-check-"));
  const logs: string[] = [];
  let pass = 0;
  let fail = 0;
  const check = (name: string, condition: boolean): void => {
    if (condition) {
      pass += 1;
      console.log(`ok   ${name}`);
    } else {
      fail += 1;
      console.log(`FAIL ${name}`);
    }
  };

  try {
    const dir = join(work, "code/v2");
    mkdirSync(dir, { recursive: true });

    const good = join(dir, "good.ts");
    writeFileSync(good, 'import { readFileSync } from "node:fs";\nreadFileSync;\n');
    check("a file whose imports resolve loads", loads(good, (message) => logs.push(message)));

    const unparseable = join(dir, "bad.ts");
    writeFileSync(unparseable, "this is not typescript\n");
    check("an unparseable file does not load", !loads(unparseable, (message) => logs.push(message)));

    const missing = join(dir, "missing.ts");
    writeFileSync(missing, 'import "a-package-that-is-not-installed";\n');
    check("a missing package does not load", !loads(missing, (message) => logs.push(message)));
    check(
      "the log names the missing package",
      logs.at(-1)?.includes("a-package-that-is-not-installed") ?? false,
    );

    check(
      "the v2 door loads from the repository",
      loads(join(ROOT, "workflow/tg-bridge/code/v2/telegram-bridge.ts"), (message) => logs.push(message)),
    );
  } catch (error) {
    fail += 1;
    console.log(`FAIL load check: the harness completed (${String(error)})`);
  } finally {
    rmSync(work, { recursive: true, force: true });
    finish("load-check", pass, fail, COUNTS);
  }

  assert.equal(fail, 0);
});
