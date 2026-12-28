import assert from "node:assert/strict";
import test from "node:test";

import { load } from "../src/index.mjs";

const engine = await load();

test("the version is the engine version", () => {
  assert.match(engine.version(), /^\d+\.\d+\.\d+$/);
});

test("a parse returns the diagnostics of R3", () => {
  const result = engine.parse("~~ Scope\ntype: iso-standard.section.scope\n");
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics[0].code, "SG-Parser");
});
