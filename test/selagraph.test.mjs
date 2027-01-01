import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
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
    "epub",
    "toml",
    "lml",
    "urn",
    "rdf",
    "mathml",
    "latex",
    "omml",
    "openmath",
    "cml",
    "skos",
    "rxl",
    "niso-sts",
    "jats",
    "dita",
    "s1000d",
    "iirds",
    "aas-json",
    "linkml",
    "shacl",
    "owl",
    "xliff",
    "mermaid",
    "plantuml",
    "gml",
  ]);
});

const engineProjections = process.env.SELAGRAPH_RS
  ? join(process.env.SELAGRAPH_RS, "selagraph", "src", "projections.rs")
  : join(root, ".selagraph-rs", "selagraph", "src", "projections.rs");

test(
  "TARGETS matches the engine's projection target table",
  { skip: !existsSync(engineProjections) },
  () => {
    const source = readFileSync(engineProjections, "utf8");
    const table = source.match(/pub const TARGETS\s*:\s*&\[&str\]\s*=\s*&\[([\s\S]*?)\];/);
    assert.ok(table, "the engine's TARGETS table is readable");
    const engineTargets = [...table[1].matchAll(/"([^"]+)"/g)].map((match) => match[1]);
    assert.deepEqual(TARGETS, engineTargets);
    assert.equal(TARGETS.length, 34, "the engine serves 34 projection targets");
  },
);

const engineWasmBrowser = process.env.SELAGRAPH_RS
  ? join(process.env.SELAGRAPH_RS, "selagraph-wasm", "browser.mjs")
  : join(root, ".selagraph-rs", "selagraph-wasm", "browser.mjs");

test(
  "TARGETS matches the engine's wasm browser target list",
  { skip: !existsSync(engineWasmBrowser) },
  () => {
    const source = readFileSync(engineWasmBrowser, "utf8");
    const list = source.match(/export const TARGETS = \[([\s\S]*?)\];/);
    assert.ok(list, "the engine's wasm browser TARGETS list is readable");
    const wasmTargets = [...list[1].matchAll(/"([^"]+)"/g)].map((match) => match[1]);
    // The engine's wasm browser entry (selagraph-wasm/browser.mjs) currently
    // omits the binary `epub` target: its C ABI cannot carry non-UTF-8 output
    // yet (selagraph/selagraph-rs#179). Every other target must match, and
    // once the engine list includes `epub` the two lists must be identical.
    const expectedTargets = wasmTargets.includes("epub")
      ? TARGETS
      : TARGETS.filter((target) => target !== "epub");
    assert.deepEqual(
      wasmTargets,
      expectedTargets,
      "the engine wasm browser list serves the TARGETS (epub pending selagraph/selagraph-rs#179)",
    );
  },
);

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

test("evaluate applies inputs and limits and accepts serialized options", () => {
  const source = "~~ Scope\ntype: iso-standard.section.scope\n\nvalue: = name\n";
  const value = engine.evaluate(source, { inputs: { name: "World" } });
  assert.equal(value.ok, true, JSON.stringify(value));
  assert.ok(JSON.stringify(value.graph).includes("World"));
  const serialized = engine.evaluate(source, JSON.stringify({ inputs: { name: "World" } }));
  assert.equal(serialized.ok, true, JSON.stringify(serialized));
  assert.ok(JSON.stringify(serialized.graph).includes("World"));

  const limited = engine.evaluate(
    "~~ Scope\ntype: iso-standard.section.scope\n\n{ count(sections) }\n",
    { limits: { steps: 1 } },
  );
  assert.equal(limited.ok, false);
  assert.equal(limited.diagnostics[0].code, "SG-Eval-001");

  const bad = engine.evaluate("~~ Scope\ntype: iso-standard.section.scope\n", { nope: true });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /unknown evaluate option/);
});

test("project writes the targets and reports unknown targets", () => {
  const source = "~~ Scope\ntype: iso-standard.section.scope\n";
  const json = engine.project(source, "json");
  assert.equal(json.ok, true);
  assert.match(json.output, /iso-standard\.section\.scope/);
  const html = engine.project(source, "html");
  assert.equal(html.ok, true);
  assert.ok(html.output.includes("Scope"), html.output);
  const unknown = engine.project(source, "htmk");
  assert.equal(unknown.ok, false);
  assert.equal(unknown.diagnostics[0].code, "SG-Unresolved-006");
});

test("every target in TARGETS is served by render", () => {
  const source = "~~ Scope\ntype: iso-standard.section.scope\n";
  for (const target of TARGETS) {
    const result = engine.render(source, target);
    assert.equal(result.ok, true, `${target}: ${JSON.stringify(result)}`);
  }
  const toml = engine.project(source, "toml");
  assert.equal(toml.ok, true);
  assert.match(toml.output, /type = "document"/);
  const epub = engine.render(source, "epub");
  assert.equal(epub.ok, true);
  assert.equal(epub.output, null);
  assert.ok(epub.output_hex.startsWith("504b0304"));
  // project(epub) is served through the engine's render path until the
  // engine's binary project path lands (selagraph/selagraph-rs#179).
  const epubProjected = engine.project(source, "epub");
  assert.equal(epubProjected.ok, true);
  assert.equal(epubProjected.output, null);
  assert.ok(epubProjected.output_hex.startsWith("504b0304"));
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

test("diff reports equal and changed graphs", () => {
  const left = "{\ntype: probe.clause\nid: clause-7\nobligation: recommended\n}\n";
  const right = "{\ntype: probe.clause\nid: clause-7\nobligation: normative\n}\n";
  assert.deepEqual(engine.diff(left, left), { ok: true, equal: true, diff: [] });
  const changed = engine.diff(left, right);
  assert.equal(changed.ok, true);
  assert.equal(changed.equal, false);
  assert.equal(changed.diff[0].kind, "slot-changed");
  assert.equal(changed.diff[0].target, "document.#clause-7");
  assert.equal(changed.diff[0].slot, "obligation");
  assert.equal(changed.diff[0].from, "recommended");
  assert.equal(changed.diff[0].to, "normative");
  const broken = engine.diff(left, "{\ntype: note\n");
  assert.equal(broken.ok, false);
  assert.equal(broken.diagnostics[0].code, "SG-Lex-002");
});

test("merge applies one-sided changes, reports and resolves conflicts", () => {
  const base = "{\ntype: probe.clause\nid: clause-7\nobligation: recommended\n}\n";
  const ours = "{\ntype: probe.clause\nid: clause-7\nobligation: normative\n}\n";
  const theirs = "{\ntype: probe.clause\nid: clause-7\nobligation: may\n}\n";
  const clean = engine.merge(base, ours, base);
  assert.equal(clean.ok, true);
  assert.deepEqual(clean.conflicts, []);
  assert.ok(clean.text.includes("normative"));
  assert.equal(clean.document.content[0].slots.obligation, "normative");

  const conflicted = engine.merge(base, ours, theirs);
  assert.equal(conflicted.ok, false);
  assert.equal(conflicted.diagnostics[0].code, "SG-Diff-002");
  assert.equal(conflicted.conflicts[0].id, "conflict-1");
  assert.equal(conflicted.conflicts[0].ours, "normative");
  assert.equal(conflicted.conflicts[0].theirs, "may");
  assert.equal(conflicted.conflicts[0].resolution, null);

  const resolved = engine.merge(base, ours, theirs, "ours");
  assert.equal(resolved.ok, true);
  assert.equal(resolved.conflicts[0].resolution, "ours");
  assert.ok(resolved.text.includes("normative"));

  const nullPolicy = engine.merge(base, ours, base, null);
  assert.equal(nullPolicy.ok, true);

  const error = engine.merge(base, ours, theirs, "mine");
  assert.equal(error.ok, false);
  assert.match(error.error, /unknown merge policy/);
});

test("review lists annotations, validates states and accepts a baseline", () => {
  const source =
    "review(name: ISO, date: 20170101) {\n  target: #change-1\n  state: open\n  text: A note.\n}\n";
  const value = engine.review(null, source);
  assert.equal(value.ok, true);
  assert.equal(value.reviews[0].reviewer, "ISO");
  assert.equal(value.reviews[0].date, "20170101");
  assert.equal(value.reviews[0].target, "#change-1");
  assert.equal(value.reviews[0].state, "open");
  assert.equal(value.reviews[0].text, "A note.");

  const alone = engine.review(source, null);
  assert.equal(alone.ok, true);
  assert.equal(alone.reviews[0].state, "open");
  assert.equal(alone.equal, undefined);

  const invalid =
    "{\ntype: review\nid: review-1\ntarget: #change-1\nstate: pending\ntext: A note.\n}\n";
  const diagnosed = engine.review(null, invalid);
  assert.equal(diagnosed.ok, false);
  assert.equal(diagnosed.diagnostics[0].code, "SG-Diff-003");
  assert.equal(diagnosed.reviews[0].state, "pending");

  const base = "~~ Scope\ntype: iso-standard.section.scope\n";
  const withDiff = engine.review(base, source);
  assert.equal(withDiff.ok, true);
  assert.equal(withDiff.equal, false);
  assert.ok(Array.isArray(withDiff.diff));
  assert.ok(withDiff.diff.length > 0);
});

test("convert imports and projects surfaces", () => {
  const imported = engine.convert("# Title\n\nBody.\n", "markdown");
  assert.equal(imported.ok, true);
  assert.ok(imported.text.length > 0);
  assert.ok(Array.isArray(imported.losses));
  assert.ok(Array.isArray(imported.diagnostics));

  const importedDefault = engine.convert("# Title\n\nBody.\n", "markdown", null);
  assert.equal(importedDefault.ok, true);
  assert.equal(importedDefault.text, imported.text);

  const source = "~~ Scope\ntype: iso-standard.section.scope\n\nBody.\n";
  const projected = engine.convert(source, "sel", "markdown");
  assert.equal(projected.ok, true);
  assert.ok(projected.text.includes("Body"));

  const error = engine.convert(source, "nope");
  assert.equal(error.ok, false);
  assert.match(error.error, /unknown surface/);

  const unsupported = engine.convert(source, "sel", "pandoc-json");
  assert.equal(unsupported.ok, false);
  assert.equal(unsupported.diagnostics[0].code, "SG-Unresolved-006");
});

test("render serves theme, highlight, stream, source map and binary output", () => {
  const source =
    '~~ Code\ntype: iso-standard.section.scope\n\n{\ntype: code\nsurface: ruby\n\nputs "Hello"\n}\n';
  const plain = engine.render(source, "json");
  assert.equal(plain.ok, true);
  assert.ok(plain.output.includes("iso-standard.section.scope"));
  assert.deepEqual(plain.losses, []);

  const styled = engine.render(source, "html", { theme: "dark", highlight: true });
  assert.equal(styled.ok, true, JSON.stringify(styled));
  assert.ok(styled.output.includes("<style"));
  assert.ok(styled.output.includes("color-scheme: dark"));
  assert.ok(styled.output.includes("tok-"));

  const serialized = engine.render(
    source,
    "html",
    JSON.stringify({ theme: "dark", highlight: true }),
  );
  assert.equal(serialized.ok, true, JSON.stringify(serialized));
  assert.equal(serialized.output, styled.output);

  const streamed = engine.render(source, "html", {
    theme: "dark",
    highlight: true,
    stream: true,
  });
  assert.equal(streamed.ok, true);
  assert.equal(streamed.output, styled.output);
  assert.ok(streamed.chunks.length > 0);
  assert.ok(streamed.chunks.every((chunk) => typeof chunk.event === "string"));

  const mapped = engine.render(source, "html", { source_map: true });
  assert.equal(mapped.ok, true);
  assert.equal(mapped.source_map.target, "html");
  assert.ok(mapped.source_map.entries.length > 0);

  const both = engine.render(source, "html", { stream: true, source_map: true });
  assert.equal(both.ok, false);
  assert.match(both.error, /cannot be combined/);

  const optionError = engine.render(source, "html", { nope: true });
  assert.equal(optionError.ok, false);
  assert.match(optionError.error, /unknown render option/);

  const targetError = engine.render(source, "htmk");
  assert.equal(targetError.ok, false);
  assert.equal(targetError.diagnostics[0].code, "SG-Unresolved-006");

  const pdf = engine.render(source, "pdf");
  assert.equal(pdf.ok, true);
  assert.ok(
    /^%PDF-\d\.\d/.test(pdf.output ?? "") ||
      (pdf.output === null && pdf.output_hex.startsWith("25504446")),
    JSON.stringify(pdf),
  );

  const broken = engine.render("{\ntype: note\n", "json", { locale: "fr" });
  assert.equal(broken.ok, false);
  assert.equal(broken.diagnostics[0].code, "SG-Lex-002");
  assert.match(broken.diagnostics[0].message, /accolades/);
});

test("protect and verifyChain run the cryptographic pipeline on wasm", () => {
  const plain = "~~ Scope\ntype: iso-standard.section.scope\n";
  const protectedPlain = engine.protect(plain);
  assert.equal(protectedPlain.ok, true, JSON.stringify(protectedPlain));
  assert.equal(protectedPlain.classifications.document, "public");
  assert.deepEqual(protectedPlain.anchors, []);
  assert.deepEqual(protectedPlain.muted, {});
  assert.ok(protectedPlain.output.includes("iso-standard.section.scope"));

  const protectedText = engine.protect(plain, { target: "text" });
  assert.equal(protectedText.ok, true, JSON.stringify(protectedText));
  assert.equal(protectedText.target, "text");

  const protectedOptions = engine.protect(plain, JSON.stringify({ target: "json" }));
  assert.equal(protectedOptions.ok, true, JSON.stringify(protectedOptions));

  const verifiedPlain = engine.verifyChain(plain);
  assert.deepEqual(verifiedPlain, { ok: true, anchors: [] });
  assert.equal(typeof engine.verify_chain, "function");
  assert.deepEqual(engine.verify_chain(plain), verifiedPlain);
  assert.deepEqual(engine.verifyChain(plain, JSON.stringify({})), verifiedPlain);

  const muted = "{\ntype: draft-note\nid: note-1\nsecurity.muted: true\n\nMuted.\n}\n";
  const protectedMuted = engine.protect(muted);
  assert.equal(protectedMuted.ok, true, JSON.stringify(protectedMuted));
  const addresses = Object.values(protectedMuted.muted);
  assert.equal(addresses.length, 1, JSON.stringify(protectedMuted.muted));
  assert.match(addresses[0], /^[0-9a-f]{64}$/);
  assert.ok(!protectedMuted.output.includes("Muted."), protectedMuted.output);
  assert.deepEqual(engine.verifyChain(muted), { ok: true, anchors: [] });

  const error = engine.protect(plain, { nope: true });
  assert.equal(error.ok, false);
  assert.match(error.error, /unknown protect option/);
});

test("lock resolves model imports in memory", () => {
  assert.deepEqual(engine.installFiles({ "models/m.selm": MODEL }), { ok: true, files: 1 });
  try {
    const result = engine.lock(MODEL_SOURCE);
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.entries.m.version, "0.0.0");
    assert.equal(result.entries.m.location, "models/m.selm");
    assert.match(result.entries.m.checksum, /^sha3-256:[0-9a-f]{64}$/);
    assert.ok(result.lock.includes("m:"));
    assert.ok(result.lock.includes("location: models/m.selm"));
  } finally {
    assert.deepEqual(engine.installFiles({}), { ok: true, files: 0 });
  }
  const empty = engine.lock("~~ Scope\ntype: iso-standard.section.scope\n");
  assert.equal(empty.ok, true);
  assert.deepEqual(empty.entries, {});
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
    types: [
      "annotation.annotation-section",
      "annotation.entry",
      "annotation.hierarchy",
      "annotation.marker",
      "annotation.reference",
      "annotation.registry",
      "annotation.section",
      "annotation.text",
      "annotation.text-block",
      "cham.annotation",
      "cham.annotation-section",
      "cham.book",
      "cham.frontmatter",
      "cham.marker",
      "cham.part",
      "cham.piece",
      "cham.reference",
      "cham.registry",
      "cham.subordinate",
      "cham.text-block",
      "diagram.diagram",
      "diagram.edge",
      "diagram.node",
      "gml.feature",
      "gml.geometry",
      "matrix.symbol",
      "primmel.conformance-test",
      "primmel.evidence",
      "primmel.form",
      "primmel.limit",
      "primmel.passport",
      "primmel.process",
      "primmel.profile",
      "primmel.requirement",
      "primmel.state-machine",
      "primmel.subject",
      "primmel.verdict",
      "raster.image",
      "rice.definition",
      "rice.note",
      "rice.sample",
      "selm.annotation",
      "selm.assertion",
      "selm.class",
      "selm.config",
      "selm.config-option",
      "selm.content-model",
      "selm.data",
      "selm.evaluation",
      "selm.function",
      "selm.meta",
      "selm.meta-slot",
      "selm.node",
      "selm.param",
      "selm.profile",
      "selm.profile-block",
      "selm.projection",
      "selm.region",
      "selm.rule",
      "selm.security",
      "selm.shorthand",
      "selm.slot",
      "selm.surface",
      "selm.surface-member",
      "selm.template",
      "selm.view",
      "vector.graphic",
      "vector.path",
      "vector.shape",
      "visual.value",
    ],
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

test("canonical LML, profiles and the evaluator boundary are exposed", () => {
  const lml = 'lml "1.0"\n\nclass Sample {\n  attribute name, String\n}\n';
  const imported = engine.importLml(lml);
  assert.equal(imported.ok, true, JSON.stringify(imported));
  assert.equal(imported.lml_version, "1.0");
  assert.equal(imported.is_canonical, true);
  assert.equal(imported.fixed_point, true);
  assert.equal(imported.coverage.classes, 1);
  assert.ok(imported.canonical.includes("class Sample"));
  assert.equal(typeof engine.import_lml, "function");
  assert.deepEqual(engine.import_lml(lml), imported);

  const broken = engine.importLml("not lml at all");
  assert.equal(broken.ok, false);
  assert.equal(broken.diagnostics[0].code, "SG-Lml-001");

  const roundTrip = engine.lmlRoundTrip(lml);
  assert.equal(roundTrip.ok, true, JSON.stringify(roundTrip));
  assert.equal(roundTrip.fixed_point, true);
  assert.equal(roundTrip.graph_preserved, true);
  assert.equal(roundTrip.canonical, imported.canonical);
  assert.equal(typeof engine.lml_round_trip, "function");
  assert.deepEqual(engine.lml_round_trip(lml), roundTrip);

  const document = "~~ Scope\ntype: iso-standard.section.scope\n";
  const exported = engine.exportLml(document);
  assert.equal(exported.ok, true, JSON.stringify(exported));
  assert.equal(exported.fixed_point, true);
  assert.ok(exported.output.includes("iso-standard.section.scope"));
  assert.equal(typeof engine.export_lml, "function");
  assert.deepEqual(engine.export_lml(document), exported);

  const exportedBroken = engine.exportLml("{\ntype: note\n");
  assert.equal(exportedBroken.ok, false);
  assert.equal(exportedBroken.diagnostics[0].code, "SG-Lex-002");

  const selm = engine.profileInfo("selm");
  assert.equal(selm.ok, true, JSON.stringify(selm));
  assert.equal(selm.profile.namespace, "selm");
  assert.equal(selm.capabilities.native, true);
  assert.equal(selm.capabilities.delegated, false);
  assert.ok(selm.manifest_lml.includes("selm::Profile"));
  assert.ok(selm.model_lml.includes("class Region"));
  assert.equal(typeof engine.profile_info, "function");
  assert.deepEqual(engine.profile_info("selm"), selm);

  const primmel = engine.profileInfo("primmel");
  assert.equal(primmel.ok, true, JSON.stringify(primmel));
  assert.equal(primmel.profile.namespace, "primmel");
  assert.equal(primmel.capabilities.delegated, true);

  const unknownProfile = engine.profileInfo("nope");
  assert.equal(unknownProfile.ok, false);
  assert.equal(unknownProfile.diagnostics[0].code, "SG-Profile-003");

  const manifest =
    'lml "1.0"\n\nselm::Profile {\n  name = "selm"\n  version = "1.0"\n  namespace = "selm"\n  uri = "https://www.selagraph.org/ns/selm#"\n  evaluator = "selagraph"\n  constructs = ["region"]\n}\n';
  const validated = engine.profileValidate(manifest);
  assert.equal(validated.ok, true, JSON.stringify(validated));
  assert.equal(validated.fixed_point, true);
  assert.equal(validated.manifest.namespace, "selm");
  assert.equal(typeof engine.profile_validate, "function");
  assert.deepEqual(engine.profile_validate(manifest), validated);

  const unvalidated = engine.profileValidate('lml "1.0"\n\nselm::Profile {\n  name = "selm"\n}\n');
  assert.equal(unvalidated.ok, false);
  assert.equal(unvalidated.diagnostics[0].code, "SG-Profile-001");

  const outcome = engine.evaluatorCheck(lml, {
    query: "check",
    provider: "external:unconfigured",
  });
  assert.equal(outcome.ok, false, JSON.stringify(outcome));
  assert.equal(outcome.status, "degraded");
  assert.equal(outcome.results, null);
  assert.equal(outcome.diagnostics[0].code, "SG-Evaluator-001");
  assert.equal(outcome.provenance.protocol, "selagraph-evaluator/1");
  assert.equal(typeof engine.evaluator_check, "function");
  assert.deepEqual(
    engine.evaluator_check(lml, JSON.stringify({ query: "check", provider: "external:unconfigured" })),
    outcome,
  );

  const defaults = engine.evaluatorCheck(lml);
  assert.equal(defaults.provider, "primmel");
  assert.ok(["ok", "degraded", "error"].includes(defaults.status), JSON.stringify(defaults));

  const badQuery = engine.evaluatorCheck(lml, { query: "bogus" });
  assert.equal(badQuery.ok, false);
  assert.equal(badQuery.diagnostics[0].code, "SG-Evaluator-002");
});

test(
  "test and testFiles run the conformance suite when SELAGRAPH_SUITE is set",
  { skip: !process.env.SELAGRAPH_SUITE },
  () => {
    const bypass = engine.testFiles(suiteFiles(process.env.SELAGRAPH_SUITE));
    assert.equal(bypass.ok, true, JSON.stringify(bypass));
    assert.equal(bypass.failed, 0, JSON.stringify(bypass.failures));
    assert.ok(bypass.passed >= 527, `passed ${bypass.passed}`);
    assert.equal(typeof engine.test_files, "function");

    const result = engine.test(process.env.SELAGRAPH_SUITE);
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.failed, 0, JSON.stringify(result.failures));
    assert.ok(result.passed >= 527, `passed ${result.passed}`);
  },
);
