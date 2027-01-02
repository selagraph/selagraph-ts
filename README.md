# selagraph-ts

The TypeScript runtime for Selagraph.

Rust-first: the engine is written once in
[selagraph/selagraph-rs](https://github.com/selagraph/selagraph-rs) and this
package binds to its WebAssembly build (`selagraph-ffi` compiled for
`wasm32-unknown-unknown`). No rule of the language is implemented here.

The npm package has two entries over the same engine:

| Entry | Module | Wasm |
|---|---|---|
| `selagraph` (Node) | `src/index.mjs` | wasm-bindgen-processed `vendor/selagraph_bg.wasm` |
| `selagraph/browser` (browser, edge, notebooks) | `src/browser.mjs` | raw `vendor/selagraph.wasm` |

Both entries expose the same engine verbs; the Node entry adds `test(suiteDir)`,
a directory helper over the in-memory `testFiles` verb.

## Usage

### Node

```js
import { load } from "selagraph";

const engine = await load();               // or load({ wasm: "/path/to/selagraph_bg.wasm" })
engine.version();                          // "0.0.22"
engine.abiVersion();                       // 1 (SELAGRAPH_ABI_VERSION)
engine.parse("~~ Scope\ntype: x.y\n");     // { ok: false, diagnostics: [...] }
```

### Browser (ES module)

```js
import { loadEngine, TARGETS } from "selagraph/browser";

const engine = await loadEngine("/wasm/selagraph.wasm");
const parsed = engine.parseJson("~~ Scope\ntype: iso-standard.section.scope\n");
```

`loadEngine(source)` accepts the URL of `selagraph.wasm` (the default is the
package's vendored `vendor/selagraph.wasm`), a `Response`, a
`WebAssembly.Module`, or the wasm bytes as an `ArrayBuffer` or typed array (the
Node form). `TARGETS` lists the projection targets the engine serves — the
engine's `selagraph::projections::TARGETS`: `json`, `yaml`, `xml`, `csv`,
`text`, `jsonld`, `html`, `pdf`, `svg`, `epub`, `toml`, `lml`, `urn`, `rdf`,
`mathml`, `latex`, `omml`, `openmath`, `cml`, `skos`, `rxl`, `niso-sts`,
`jats`, `dita`, `s1000d`, `iirds`, `aas-json`, `linkml`, `shacl`, `owl`,
`xliff`, `mermaid`, `plantuml`, `gml`, `ps`, `png` — 36 targets. `epub` and
`png` are binary targets: `project` and `render` return their bytes as
`output_hex`.

The engine's own wasm browser bundle (`selagraph-wasm/browser.mjs`) lists the
same 36 targets; this package's `TARGETS` matches it and
`selagraph::projections::TARGETS`.

## Verbs

Every Edition 1.0 C ABI verb of engine 0.0.21 is bound in both entries;
engine 0.0.22's additive C ABI version contract is bound (`abiVersion()` and
`ABI_VERSION`). Engine 0.0.22 also adds `selagraph_lock_options` and
`selagraph_registry_*`, which are not yet wrapped here:

| Verb | C ABI | Result |
|---|---|---|
| `version()` | `selagraph_version` | the engine version string |
| `abiVersion()` | `selagraph_abi_version` | the C ABI major the engine implements (`1` for Edition 1.0) |
| `parse(source)` | `selagraph_parse` | `{ ok: true }` or `{ ok: false, diagnostics }` |
| `parseJson(source)` / `parse_json(source)` | `selagraph_parse_json` | `{ ok: true, graph }` or diagnostics |
| `check(source)` | `selagraph_check` | `{ ok: true, diagnostics: [] }` or diagnostics |
| `diagnostics(source)` | `selagraph_diagnostics` | parse recovery, then static check and evaluation |
| `evaluate(source, options?)` | `selagraph_evaluate` | `{ ok: true, graph }` or diagnostics; options carry `limits` and `inputs` |
| `project(source, target)` | `selagraph_project` | `{ ok: true, output }` or diagnostics; a binary target returns `{ ok: true, output: null, output_hex }` |
| `diff(base, source)` | `selagraph_diff` | `{ ok: true, equal, diff }` (Extension 10) |
| `merge(base, ours, theirs, policy?)` | `selagraph_merge` | `{ ok: true, conflicts, text, document }` or unresolved conflicts |
| `review(base, source)` | `selagraph_review` | `{ ok: true, reviews }`, with `equal`/`diff` when a baseline is given |
| `convert(source, from, to?)` | `selagraph_convert` | `{ ok: true, text, losses, diagnostics }` (Extension 2) |
| `render(source, target, options?)` | `selagraph_render` | `{ ok: true, output, losses }`, with `source_map` or `chunks` |
| `protect(source, options?)` | `selagraph_protect` | `{ ok: true, target, output, classifications, anchors, muted, protected }` |
| `verifyChain(source, options?)` / `verify_chain(source, options?)` | `selagraph_verify_chain` | `{ ok: true, anchors }` |
| `lock(source)` | `selagraph_lock` | `{ ok: true, lock, entries }` (lockfile content in memory) |
| `fmt(source)` | `selagraph_fmt` | `{ ok: true, text }` or diagnostics |
| `matrix(source)` | `selagraph_matrix` | `{ ok: true, matrix }` (R4 projection matrix) |
| `roundTrip(source)` / `round_trip(source)` | `selagraph_round_trip` | `{ ok: true, lossless, differences }` |
| `describe(type, source?)` | `selagraph_describe` | `{ ok: true, description }` |
| `types(source?)` | `selagraph_types` | `{ ok: true, types }` |
| `materialize(source, format)` | `selagraph_materialize` | `{ ok: true, instances }` |
| `importLml(source)` / `import_lml(source)` | `selagraph_import_lml` | canonical LML interchange report: `{ ok, canonical, is_canonical, fixed_point, coverage, requires, namespaces, diagnostics }` |
| `exportLml(source)` / `export_lml(source)` | `selagraph_export_lml` | `{ ok: true, output, fixed_point }` (canonical LML text) |
| `lmlRoundTrip(source)` / `lml_round_trip(source)` | `selagraph_lml_round_trip` | `{ ok: true, canonical, fixed_point, graph_preserved }` |
| `profileInfo(name)` / `profile_info(name)` | `selagraph_profile_info` | `{ ok: true, profile, manifest_lml, model_lml, capabilities }` for `selm` or `primmel` |
| `profileValidate(source)` / `profile_validate(source)` | `selagraph_profile_validate` | the profile manifest or profile-aware document report |
| `evaluatorCheck(source, options?)` / `evaluator_check(source, options?)` | `selagraph_evaluator_check` | `{ ok, status, provider, query, results, diagnostics, provenance }` |
| `installFiles(files)` / `install_files(files)` | `selagraph_install_files` | `{ ok: true, files }` (virtual file map for relative model imports) |
| `testFiles(files)` / `test_files(files)` | `selagraph_test_files` | in-memory conformance suite (R8) report |
| `test(suiteDir)` | reads the directory into `testFiles` | Node entry only |

`files` in `installFiles` and `testFiles` is a map of path to text (or that map
already serialized as a JSON string). `options` in `evaluate`, `render`,
`protect`, `verifyChain` and `evaluatorCheck` is an options object (or that
object already serialized as a JSON string); the optional arguments `policy` in
`merge` and `to` in `convert` may be omitted or `null`, and
`review(null, source)` reviews one document without a baseline.

The canonical LML interchange verbs (`importLml`, `exportLml`,
`lmlRoundTrip`), the built-in `selm` and `primmel` profiles (`profileInfo`,
`profileValidate`) and the external evaluator boundary (`evaluatorCheck`) are
bound in both entries. `evaluatorCheck` takes
`{ query, provider, subject, roots }` (`query` is `check`, `coverage`,
`verdict` or `evaluate`); on wasm no evaluator is available, so the result is
the degraded outcome with `SG-Evaluator-001` (or `SG-Evaluator-002` for an
unknown query) and no fabricated verdict.

## Engine version pin

The package pins the engine release it embeds in `package.json`:

```json
"selagraphEngineVersion": "0.0.22"
```

CI and the release workflow read that field and check out
`selagraph/selagraph-rs` at `selagraph-v0.0.22`; the built wasm is verified to
report that version (`npm run verify:engine`) and C ABI major 1. The package
version has the form `<engine major>.<engine minor>.<TypeScript runtime
patch>`: `0.0.10` is engine major 0, engine minor 0, TypeScript runtime patch
10.

## Development

```sh
SELAGRAPH_RS=../selagraph-rs bash scripts/build-wasm.sh   # build and vendor the wasm
npm run verify:engine                                     # built wasm == selagraphEngineVersion
npm test                                                  # unit tests against the real wasm
SELAGRAPH_SUITE=../testsuite npm test                     # also runs the conformance suite
```

The specification is the Core and Extension series at
[selagraph.org/docs](https://www.selagraph.org/docs/); the conformance suite is
[selagraph/testsuite](https://github.com/selagraph/testsuite).

## Status

The Edition 1.0 C ABI verbs of engine 0.0.21 are bound in both the Node and
browser entries against engine 0.0.22, together with engine 0.0.22's
`selagraph_abi_version` contract (`ABI_VERSION` and `abiVersion()`); the wasm
is vendored at build/publish time. `TARGETS` is the engine's projection target
table (36 targets, including the binary `epub` and `png` targets) and both the
table and the render path are covered by tests; when the engine source
checkout is present (CI and the release workflow, or `SELAGRAPH_RS`) parity
tests compare `TARGETS` against `selagraph::projections::TARGETS` and against
the engine's wasm browser target list (`selagraph-wasm/browser.mjs`). The
conformance suite runs in memory through `testFiles` / `test` (686 cases, the
suite pinned by engine 0.0.22). On
WebAssembly targets `protect` and `verifyChain` run the pure-Rust Extension 7
protection pipeline, using the engine's `selagraph-secret-v1:` /
`selagraph-public-v1:` key envelopes for cryptographic key material.
