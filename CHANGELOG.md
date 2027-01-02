# Changelog

## 0.0.10

Engine 0.0.22.

- Pin the engine to selagraph 0.0.22 (`selagraphEngineVersion`), the release
  that ships the 686-case conformance suite.
- Follow the engine version scheme: `0.0.10` is engine major 0, engine minor 0,
  TypeScript runtime patch 10 (`enginemajor.engineminor.runtimepatch`).
- Verify the engine's 36 projection targets: `TARGETS` is matched against
  `selagraph::projections::TARGETS` (`projections.rs`) and the engine's wasm
  browser target list (`selagraph-wasm/browser.mjs`), including `ps` and `png`.
- Follow engine 0.0.22's binary project output path (`selagraph_project`
  returns `output_hex` for binary targets `epub` and `png`) and its additive
  projection matrix fields (`served`, `description`, `diagnostic` and
  `reason`).
- Bind the C ABI version contract: `ABI_VERSION` (1 for Edition 1.0),
  `abiVersion()`, and a load-time refusal when the wasm reports another ABI
  major.
- Update the Node and browser tests, README, declarations and packed tarball
  verification for engine 0.0.22 and the 686-case conformance suite.

## 0.0.9

Engine 0.0.21.

- Pin the engine to selagraph 0.0.21 (`selagraphEngineVersion`), the release
  that ships the 527-case conformance suite. Engine 0.0.21 adds no C ABI verbs
  and changes no projection behaviour; the bound verb set is that of 0.0.20.
- Verify the engine's 34 projection targets: `TARGETS` is matched against
  `selagraph::projections::TARGETS` (`projections.rs`) and against the engine's
  wasm browser target list (`selagraph-wasm/browser.mjs`), which lists the
  same targets without the binary `epub` target until
  selagraph/selagraph-rs#179 lands.
- Serve `project(source, "epub")` through the engine's `render` path: a binary
  target returns `{ ok: true, output: null, output_hex }` (the C ABI's
  `selagraph_project` returns a null pointer for non-UTF-8 output until
  selagraph/selagraph-rs#179). `render(source, "epub")` continues to return the
  EPUB bytes as `output_hex`; both entries serve all 34 targets.
- Update the Node and browser tests, README, declarations and the packed
  tarball verification for engine 0.0.21: engine version tests, `TARGETS`
  parity, binary `epub` projection and render, and the 527-case conformance
  suite in memory (527/527 pass in both entries).
- Update the release workflow to verify the pinned engine version, the 34
  target parity and the binary `epub` path on the installed tarball before
  `npm publish`.

## 0.0.8

Engine 0.0.20.

- Pin the engine to selagraph 0.0.20 (`selagraphEngineVersion`).
- Sync `TARGETS` with the engine's `selagraph::projections::TARGETS`: 34
  projection targets (`epub`, `toml`, `lml`, `urn`, `rdf`, `mathml`, `latex`,
  `omml`, `openmath`, `cml`, `skos`, `rxl`, `niso-sts`, `jats`, `dita`,
  `s1000d`, `iirds`, `aas-json`, `linkml`, `shacl`, `owl`, `xliff`, `mermaid`,
  `plantuml`, `gml` added to the 9 baseline targets). `epub` is a binary
  target: `render` returns its bytes as `output_hex`.
- Bind the engine 0.0.20 C ABI verbs in the Node and browser entries and their
  TypeScript declarations: `importLml` / `import_lml`, `exportLml` /
  `export_lml`, `lmlRoundTrip` / `lml_round_trip`, `profileInfo` /
  `profile_info`, `profileValidate` / `profile_validate`, `evaluatorCheck` /
  `evaluator_check`.
- Add a projection-target parity test that compares `TARGETS` with the
  engine's `selagraph/src/projections.rs` when the engine checkout is present
  (CI, the release workflow or `SELAGRAPH_RS`), and a test that renders every
  target in `TARGETS`.
- Update the built-in vocabulary expectations for the engine 0.0.20 modules
  (`diagram`, `gml`, `matrix`, `primmel`, `raster`, `selm`, `vector`,
  `visual`) and accept the engine's PDF 2.0 (PDF/UA-2) output.
- Verify the conformance suite in memory: 508 cases of the suite pinned by
  engine 0.0.20 (527 cases against the current testsuite) pass.
- Fix the `repository.url` form in `package.json` (npm publish warning) and
  pack `CHANGELOG.md`.

## 0.0.7

- Bind the `fmt` and `test` verbs; record and verify the vendored wasm
  checksums; publish with npm Trusted Publishing.

## 0.0.2

- Bind the engine verbs `parseJson`, `check`, `evaluate` and `project`;
  publish to npm with Trusted Publishing.

## 0.0.1

- Initial TypeScript runtime: the Selagraph engine bound through its wasm
  build.
