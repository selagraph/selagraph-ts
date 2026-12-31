import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { TARGETS, load } from "../src/index.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const packageJson = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));

const engine = await load();

const MODEL =
  'lml "1.0"\n\nprofile m {\n  projection card { target: "html" }\n  projection data { target: "json" }\n}\n\n' +
  "models M {\n  class Sample {\n    attribute mass, String { cardinality 1 }\n" +
  '    attribute note, String { default: "none" }\n  }\n}\n';
const MODEL_SOURCE =
  'use m from "models/m.selm"\n\n~~ Scope\n\ntype: m.sample\nmass: 2.5 µg\n';

// Every file under `directory` as relative path -> text (the in-memory suite
// map testFiles takes).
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

test("the engine version is the pinned selagraphEngineVersion", () => {
  assert.match(engine.version(), /^\d+\.\d+\.\d+$/);
  assert.equal(engine.version(), packageJson.selagraphEngineVersion);
});

test("TARGETS names the projection targets the engine serves", () => {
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

test("the package exports the Node and browser entries over the real wasm", () => {
  assert.deepEqual(packageJson.exports["./browser"], {
    types: "./src/browser.d.ts",
    default: "./src/browser.mjs",
  });
  assert.ok(packageJson.files.includes("src/"));
  for (const file of [
    "vendor/selagraph.js",
    "vendor/selagraph_bg.wasm",
    "vendor/selagraph.wasm",
  ]) {
    assert.ok(packageJson.files.includes(file), `${file} is packed`);
  }
});

test("parse and parseJson read a document", () => {
  const source = "~~ Scope\ntype: iso-standard.section.scope\n";
  assert.deepEqual(engine.parse(source), { ok: true });
  const parsed = engine.parseJson(source);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.graph.type, "document");
  assert.ok(JSON.stringify(parsed.graph).includes("iso-standard.section.scope"));
  assert.equal(typeof engine.parse_json, "function");
  assert.deepEqual(engine.parse_json(source), parsed);
});

test("parseJson reports the diagnostics of R3", () => {
  const result = engine.parseJson("{\ntype: note\n");
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics[0].code, "SG-Lex-002");
});

test("check evaluates assertions and reports failures", () => {
  assert.deepEqual(engine.check("~~ Scope\ntype: iso-standard.section.scope\n"), {
    ok: true,
    diagnostics: [],
  });
  const failed = engine.check(
    "~~ Scope\ntype: iso-standard.section.scope\n\nassert count(sections) == 0\n",
  );
  assert.equal(failed.ok, false);
  assert.equal(failed.diagnostics[0].code, "SG-Eval-002");
});

test("diagnostics reports parse recovery, static checks and evaluation together", () => {
  assert.deepEqual(engine.diagnostics("~~ Scope\ntype: iso-standard.section.scope\n"), {
    ok: true,
    diagnostics: [],
  });
  const broken = engine.diagnostics("{\ntype: note\n");
  assert.equal(broken.ok, false);
  assert.equal(broken.diagnostics[0].code, "SG-Lex-002");
  const staticError = engine.diagnostics(
    '~~ Scope\ntype: iso-standard.section.scope\n\nValue: = "a" + 1\n',
  );
  assert.equal(staticError.ok, false);
  assert.equal(staticError.diagnostics[0].code, "SG-Type-001");
});

test("evaluate returns the evaluated graph", () => {
  const result = engine.evaluate(
    "~~ Scope\ntype: iso-standard.section.scope\n\nThere are { count(sections) } sections.\n",
  );
  assert.equal(result.ok, true);
  assert.match(JSON.stringify(result.graph), /There are 1 sections\./);
});

test("project writes the targets and reports unknown targets", () => {
  const source = "~~ Scope\ntype: iso-standard.section.scope\n";
  const json = engine.project(source, "json");
  assert.equal(json.ok, true);
  assert.match(json.output, /iso-standard\.section\.scope/);
  const html = engine.project(source, "html");
  assert.equal(html.ok, true);
  assert.ok(html.output.includes("Scope"), html.output);
  const unknown = engine.project(source, "rxl");
  assert.equal(unknown.ok, false);
  assert.equal(unknown.diagnostics[0].code, "SG-Unresolved-006");
});

test("fmt returns the canonical text", () => {
  const result = engine.fmt("~~   Scope\ntype:iso-standard.section.scope\n");
  assert.deepEqual(result, {
    ok: true,
    text: "~~ Scope\ntype: iso-standard.section.scope\n",
  });
});

test("matrix is empty without model declarations and lists installed models", () => {
  assert.deepEqual(engine.matrix("~~ Scope\n\nBody.\n"), { ok: true, matrix: [] });

  const installed = engine.installFiles({ "models/m.selm": MODEL });
  assert.deepEqual(installed, { ok: true, files: 1 });
  try {
    const matrix = engine.matrix(MODEL_SOURCE);
    assert.deepEqual(matrix, {
      ok: true,
      matrix: [
        { type: "m.sample", model: "m", projection: "card", target: "html" },
        { type: "m.sample", model: "m", projection: "data", target: "json" },
      ],
    });
  } finally {
    assert.deepEqual(engine.installFiles({}), { ok: true, files: 0 });
  }
  const missing = engine.matrix(MODEL_SOURCE);
  assert.equal(missing.ok, false);
  // On the wasm target the filesystem has no metadata: the missing file is
  // SG-IO-001 where the host reports it, SG-IO-002 otherwise.
  assert.match(missing.diagnostics[0].code, /^SG-IO-00[12]$/);
});

test("roundTrip reports a lossless canonical round trip", () => {
  const source = "~~   Scope\ntype:iso-standard.section.scope\n\nBody.\n";
  const result = engine.roundTrip(source);
  assert.deepEqual(result, { ok: true, lossless: true, differences: [] });
  assert.equal(typeof engine.round_trip, "function");
  assert.deepEqual(engine.round_trip(source), result);
  const broken = engine.roundTrip("{\ntype: note\n");
  assert.equal(broken.ok, false);
  assert.equal(broken.diagnostics[0].code, "SG-Lex-002");
});

test("describe and types answer from the built-in vocabulary", () => {
  const description = engine.describe("rice.sample");
  assert.equal(description.ok, true);
  assert.equal(description.description.class, "Sample");
  assert.equal(description.description.model, "rice");
  assert.deepEqual(description.description.slots, ["mass", "moisture", "origin", "tags"]);
  assert.equal(description.description["slot-details"].mass.required, true);

  const types = engine.types();
  assert.deepEqual(types, {
    ok: true,
    types: ["rice.definition", "rice.note", "rice.sample"],
  });

  const documentTypes = engine.types("~~ Scope\ntype: iso-standard.section.scope\n");
  assert.deepEqual(documentTypes, {
    ok: true,
    types: ["iso-standard.section.scope"],
  });
});

test("describe, materialize and installFiles work over an imported model", () => {
  const installed = engine.installFiles({ "models/m.selm": MODEL });
  assert.deepEqual(installed, { ok: true, files: 1 });
  try {
    const description = engine.describe("m.sample", MODEL_SOURCE);
    assert.equal(description.ok, true);
    assert.equal(description.description.class, "Sample");
    assert.deepEqual(description.description.slots, ["mass", "note"]);
    assert.equal(description.description["slot-details"].mass.required, true);

    const materialized = engine.materialize(MODEL_SOURCE, "json");
    assert.equal(materialized.ok, true);
    assert.equal(materialized.instances.length, 1);
    assert.equal(materialized.instances[0].type, "m.sample");
    assert.ok(materialized.instances[0].text.includes('"note":"none"'));

    // The map may also be passed already serialized as JSON.
    assert.deepEqual(
      engine.installFiles(JSON.stringify({ "models/m.selm": MODEL })),
      { ok: true, files: 1 },
    );
  } finally {
    assert.deepEqual(engine.installFiles({}), { ok: true, files: 0 });
  }
});

test("testFiles rejects a map that is not a conformance suite", () => {
  const report = engine.testFiles({});
  assert.equal(report.ok, false);
  assert.equal(typeof report.error, "string");
});

test(
  "test and testFiles run the conformance suite when SELAGRAPH_SUITE is set",
  { skip: !process.env.SELAGRAPH_SUITE },
  () => {
    const bypass = engine.testFiles(suiteFiles(process.env.SELAGRAPH_SUITE));
    assert.equal(bypass.ok, true, JSON.stringify(bypass));
    assert.equal(bypass.failed, 0, JSON.stringify(bypass.failures));
    assert.ok(bypass.passed >= 61, `passed ${bypass.passed}`);
    assert.equal(typeof engine.test_files, "function");

    const result = engine.test(process.env.SELAGRAPH_SUITE);
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.failed, 0, JSON.stringify(result.failures));
    assert.ok(result.passed >= 61, `passed ${result.passed}`);
  },
);
