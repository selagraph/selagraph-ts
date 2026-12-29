import assert from "node:assert/strict";
import test from "node:test";

import { load } from "../src/index.mjs";

const engine = await load();

test("the version is the engine version", () => {
  assert.match(engine.version(), /^\d+\.\d+\.\d+$/);
});

test("a valid document reads", () => {
  const result = engine.parse("~~ Scope\ntype: iso-standard.section.scope\n");
  assert.equal(result.ok, true);
});

test("a parse returns the diagnostics of R3", () => {
  const result = engine.parse("{\ntype: note\n");
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics[0].code, "SG-Lex-002");
});

test("parseJson returns the graph", () => {
  const result = engine.parseJson("~~ Scope\ntype: iso-standard.section.scope\n");
  assert.equal(result.ok, true);
  assert.equal(result.graph.content[0].type, "iso-standard.section.scope");
});

test("check accepts a well-formed document", () => {
  const result = engine.check("~~ Scope\ntype: iso-standard.section.scope\n");
  assert.deepEqual(result, { ok: true, diagnostics: [] });
});

test("evaluate returns the evaluated graph", () => {
  const result = engine.evaluate(
    "~~ Scope\ntype: iso-standard.section.scope\n\nThere are { count(sections) } sections.\n",
  );
  assert.equal(result.ok, true);
  assert.match(JSON.stringify(result.graph), /There are 1 sections\./);
});

test("project returns the json output", () => {
  const result = engine.project("~~ Scope\ntype: iso-standard.section.scope\n", "json");
  assert.equal(result.ok, true);
  assert.match(result.output, /iso-standard\.section\.scope/);
});

test("fmt returns the canonical text", () => {
  const result = engine.fmt("~~ Scope\ntype:   iso-standard.section.scope\n");
  assert.equal(result.ok, true);
  assert.equal(typeof result.text, "string");
  assert.match(result.text, /~~ Scope/);
});

test(
  "test runs the conformance suite when SELAGRAPH_SUITE is set",
  { skip: !process.env.SELAGRAPH_SUITE },
  () => {
    const result = engine.test(process.env.SELAGRAPH_SUITE);
    assert.equal(result.ok, true);
    assert.equal(result.failed, 0);
    assert.ok(result.passed > 0);
  },
);
