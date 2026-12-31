import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { TARGETS, loadEngine } from "../src/browser.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const packageJson = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const wasmBytes = readFileSync(join(root, "vendor", "selagraph.wasm"));

const engine = await loadEngine(wasmBytes);

const MODEL =
  'lml "1.0"\n\nprofile m {\n  projection card { target: "html" }\n  projection data { target: "json" }\n}\n\n' +
  "models M {\n  class Sample {\n    attribute mass, String { cardinality 1 }\n" +
  '    attribute note, String { default: "none" }\n  }\n}\n';
const MODEL_SOURCE =
  'use m from "models/m.selm"\n\n~~ Scope\n\ntype: m.sample\nmass: 2.5 µg\n';

function suiteFiles(directory, base = directory, files = {}) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === ".git") continue;
    const full = join(directory, entry.name);
    if (entry.isDirectory()) {
      suiteFiles(full, base, files);
    } else if (entry.isFile()) {
      files[relative(base, full).split(sep).join("/")] = readFileSync(full, "utf8");
    }
  }
  return files;
}

test("loadEngine instantiates the raw wasm from bytes, a module, a Response and a URL", async () => {
  const sources = [
    ["bytes", wasmBytes],
    ["module", new WebAssembly.Module(wasmBytes)],
    ["response", new Response(wasmBytes, { headers: { "content-type": "application/wasm" } })],
    [
      "url",
      new URL("data:application/wasm;base64," + Buffer.from(wasmBytes).toString("base64")),
    ],
  ];
  for (const [label, source] of sources) {
    const loaded = await loadEngine(source);
    assert.equal(loaded.version(), packageJson.selagraphEngineVersion, label);
    assert.deepEqual(loaded.parse("~~ Scope\ntype: iso-standard.section.scope\n"), { ok: true });
  }
});

test("the browser entry exposes the engine version and TARGETS", () => {
  assert.equal(engine.version(), packageJson.selagraphEngineVersion);
  assert.deepEqual(TARGETS, [
    "json",
    "yaml",
    "xml",
    "csv",
    "text",
    "jsonld",
    "html",
    "pdf",
    "svg",
  ]);
});

test("parse, parseJson and check work through the browser entry", () => {
  const source = "~~ Scope\ntype: iso-standard.section.scope\n";
  assert.deepEqual(engine.parse(source), { ok: true });
  const parsed = engine.parseJson(source);
  assert.equal(parsed.ok, true);
  assert.deepEqual(engine.parse_json(source), parsed);
  assert.deepEqual(engine.check(source), { ok: true, diagnostics: [] });
  assert.equal(engine.parseJson("{\ntype: note\n").diagnostics[0].code, "SG-Lex-002");
});

test("diagnostics, evaluate, project and fmt work through the browser entry", () => {
  const source = "~~ Scope\ntype: iso-standard.section.scope\n";
  assert.deepEqual(engine.diagnostics(source), { ok: true, diagnostics: [] });
  const evaluated = engine.evaluate(source + "\nThere are { count(sections) } sections.\n");
  assert.equal(evaluated.ok, true);
  assert.match(JSON.stringify(evaluated.graph), /There are 1 sections\./);
  const projected = engine.project(source, "json");
  assert.equal(projected.ok, true);
  assert.match(projected.output, /iso-standard\.section\.scope/);
  const formatted = engine.fmt("~~   Scope\ntype:iso-standard.section.scope\n");
  assert.deepEqual(formatted, {
    ok: true,
    text: "~~ Scope\ntype: iso-standard.section.scope\n",
  });
});

test("matrix, roundTrip, describe, types, materialize and installFiles work in the browser entry", () => {
  assert.deepEqual(engine.matrix("~~ Scope\n\nBody.\n"), { ok: true, matrix: [] });
  assert.deepEqual(
    engine.roundTrip("~~   Scope\ntype:iso-standard.section.scope\n\nBody.\n"),
    { ok: true, lossless: true, differences: [] },
  );
  assert.deepEqual(
    engine.round_trip("~~   Scope\ntype:iso-standard.section.scope\n\nBody.\n"),
    { ok: true, lossless: true, differences: [] },
  );

  const description = engine.describe("rice.sample");
  assert.equal(description.ok, true);
  assert.equal(description.description.class, "Sample");
  assert.deepEqual(engine.types(), {
    ok: true,
    types: ["rice.definition", "rice.note", "rice.sample"],
  });

  assert.deepEqual(engine.installFiles({ "models/m.selm": MODEL }), { ok: true, files: 1 });
  assert.equal(typeof engine.install_files, "function");
  try {
    const matrix = engine.matrix(MODEL_SOURCE);
    assert.equal(matrix.ok, true);
    assert.equal(matrix.matrix.length, 2);
    const modelDescription = engine.describe("m.sample", MODEL_SOURCE);
    assert.equal(modelDescription.ok, true);
    assert.deepEqual(modelDescription.description.slots, ["mass", "note"]);
    const materialized = engine.materialize(MODEL_SOURCE, "json");
    assert.equal(materialized.ok, true);
    assert.equal(materialized.instances[0].type, "m.sample");
  } finally {
    assert.deepEqual(engine.installFiles({}), { ok: true, files: 0 });
  }
});

test("testFiles rejects a map that is not a conformance suite", () => {
  const report = engine.testFiles({});
  assert.equal(report.ok, false);
  assert.equal(typeof report.error, "string");
  assert.equal(typeof engine.test_files, "function");
});

test(
  "testFiles runs the conformance suite in memory when SELAGRAPH_SUITE is set",
  { skip: !process.env.SELAGRAPH_SUITE },
  () => {
    const report = engine.testFiles(suiteFiles(process.env.SELAGRAPH_SUITE));
    assert.equal(report.ok, true, JSON.stringify(report));
    assert.equal(report.failed, 0, JSON.stringify(report.failures));
    assert.ok(report.passed >= 61, `passed ${report.passed}`);
  },
);
