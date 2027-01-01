# Changelog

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
