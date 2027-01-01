// Verify the packed `selagraph` package before it is published: both entries
// load the vendored wasm, report the pinned engine version, serve every
// projection target in TARGETS, bind the engine verbs, and pass the
// conformance suite in memory. Run by the release workflow on the installed
// tarball it is about to publish.
//
//   node scripts/verify-package.mjs <installed package dir>

import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";

const packageDir = process.argv[2];
if (!packageDir) {
  console.error("usage: node scripts/verify-package.mjs <installed package dir>");
  process.exit(1);
}

const pkg = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8"));
for (const file of [
  "README.md",
  "CHANGELOG.md",
  "LICENSE",
  "src/index.mjs",
  "src/index.d.ts",
  "src/browser.mjs",
  "src/browser.d.ts",
  "src/engine.mjs",
  "vendor/selagraph.js",
  "vendor/selagraph_bg.wasm",
  "vendor/selagraph_bg.wasm.sha256",
  "vendor/selagraph.wasm",
  "vendor/selagraph.wasm.sha256",
]) {
  assert.ok(existsSync(join(packageDir, file)), `the packed package carries ${file}`);
}
assert.match(
  String(pkg.version ?? ""),
  /^\d+\.\d+\.\d+$/,
  `the packed package declares its version (${pkg.version})`,
);
const { TARGETS, load } = await import(pathToFileURL(join(packageDir, "src", "index.mjs")).href);
const { loadEngine } = await import(pathToFileURL(join(packageDir, "src", "browser.mjs")).href);
const node = await load();
const browser = await loadEngine(readFileSync(join(packageDir, "vendor", "selagraph.wasm")));

const LML = 'lml "1.0"\n\nclass Sample {\n  attribute name, String\n}\n';
const MANIFEST =
  'lml "1.0"\n\nselm::Profile {\n  name = "selm"\n  version = "1.0"\n  namespace = "selm"\n' +
  '  uri = "https://www.selagraph.org/ns/selm#"\n  evaluator = "selagraph"\n' +
  '  constructs = ["region"]\n}\n';
const DOCUMENT = "~~ Scope\ntype: iso-standard.section.scope\n";

for (const [name, engine] of [
  ["selagraph", node],
  ["selagraph/browser", browser],
]) {
  assert.equal(
    engine.version(),
    pkg.selagraphEngineVersion,
    `${name} reports the pinned engine version`,
  );
  for (const target of TARGETS) {
    const result = engine.render(DOCUMENT, target);
    assert.equal(result.ok, true, `${name} renders ${target}: ${JSON.stringify(result)}`);
  }
  // `epub` is a binary target: its bytes come back as `output_hex` from render,
  // and from project through the render path until the engine's binary project
  // path lands (selagraph/selagraph-rs#179).
  for (const [verb, result] of [
    ["render", engine.render(DOCUMENT, "epub")],
    ["project", engine.project(DOCUMENT, "epub")],
  ]) {
    assert.equal(result.ok, true, `${name} ${verb}(epub): ${JSON.stringify(result)}`);
    assert.equal(result.output, null, `${name} ${verb}(epub) has no text output`);
    assert.ok(
      result.output_hex.startsWith("504b0304"),
      `${name} ${verb}(epub) returns the EPUB (zip) bytes as output_hex`,
    );
  }
  const imported = engine.importLml(LML);
  assert.equal(imported.ok, true, `${name} importLml: ${JSON.stringify(imported)}`);
  assert.equal(imported.fixed_point, true, `${name} importLml fixed point`);
  const exported = engine.exportLml(DOCUMENT);
  assert.equal(exported.ok, true, `${name} exportLml: ${JSON.stringify(exported)}`);
  assert.equal(exported.fixed_point, true, `${name} exportLml fixed point`);
  assert.equal(engine.lmlRoundTrip(LML).graph_preserved, true, `${name} lmlRoundTrip`);
  assert.equal(engine.profileInfo("primmel").profile.namespace, "primmel", `${name} profileInfo`);
  assert.equal(engine.profileValidate(MANIFEST).ok, true, `${name} profileValidate`);
  assert.equal(typeof engine.evaluatorCheck(LML).status, "string", `${name} evaluatorCheck`);
  for (const verb of [
    "import_lml",
    "export_lml",
    "lml_round_trip",
    "profile_info",
    "profile_validate",
    "evaluator_check",
  ]) {
    assert.equal(typeof engine[verb], "function", `${name} exposes ${verb}`);
  }
}

if (process.env.SELAGRAPH_RS) {
  const projections = readFileSync(
    join(process.env.SELAGRAPH_RS, "selagraph", "src", "projections.rs"),
    "utf8",
  );
  const table = projections.match(/pub const TARGETS\s*:\s*&\[&str\]\s*=\s*&\[([\s\S]*?)\];/);
  assert.ok(table, "the engine TARGETS table is readable");
  const engineTargets = [...table[1].matchAll(/"([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(TARGETS, engineTargets, "TARGETS matches the engine projection target table");
  assert.equal(TARGETS.length, 34, "the engine serves 34 projection targets");
  // The engine's wasm browser entry currently omits the binary `epub` target
  // (selagraph/selagraph-rs#179); every other target must match, and once the
  // engine list includes `epub` the two lists must be identical.
  const wasmBrowser = readFileSync(
    join(process.env.SELAGRAPH_RS, "selagraph-wasm", "browser.mjs"),
    "utf8",
  );
  const wasmList = wasmBrowser.match(/export const TARGETS = \[([\s\S]*?)\];/);
  assert.ok(wasmList, "the engine wasm browser TARGETS list is readable");
  const wasmTargets = [...wasmList[1].matchAll(/"([^"]+)"/g)].map((match) => match[1]);
  const expectedTargets = wasmTargets.includes("epub")
    ? TARGETS
    : TARGETS.filter((target) => target !== "epub");
  assert.deepEqual(
    wasmTargets,
    expectedTargets,
    "TARGETS matches the engine wasm browser target list (epub pending selagraph/selagraph-rs#179)",
  );
}

function suiteFiles(directory, base = directory, files = {}) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === ".git") continue;
    const full = join(directory, entry.name);
    if (entry.isDirectory()) suiteFiles(full, base, files);
    else if (entry.isFile()) {
      files[relative(base, full).split(sep).join("/")] = readFileSync(full, "utf8");
    }
  }
  return files;
}

let passed;
if (process.env.SELAGRAPH_SUITE) {
  const suite = process.env.SELAGRAPH_SUITE;
  const nodeReport = node.test(suite);
  assert.equal(nodeReport.ok, true, JSON.stringify(nodeReport));
  assert.equal(nodeReport.failed, 0, JSON.stringify(nodeReport.failures));
  assert.ok(nodeReport.passed >= 527, `passed ${nodeReport.passed} cases`);
  const browserReport = browser.testFiles(suiteFiles(suite));
  assert.equal(browserReport.ok, true, JSON.stringify(browserReport));
  assert.equal(browserReport.failed, 0, JSON.stringify(browserReport.failures));
  assert.equal(browserReport.passed, nodeReport.passed, "both entries pass the same suite");
  passed = nodeReport.passed;
}

console.log(
  `the packed selagraph@${pkg.version} reports engine ${pkg.selagraphEngineVersion}, ` +
    `serves ${TARGETS.length} targets in both entries` +
    (passed === undefined ? "" : `, and passes the conformance suite (${passed} cases)`),
);
