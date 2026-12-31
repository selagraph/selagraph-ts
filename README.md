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
engine.version();                          // "0.0.19"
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
Node form). `TARGETS` lists the projection targets the engine serves (`json`,
`yaml`, `xml`, `csv`, `text`, `jsonld`, `html`, `pdf`, `svg`).

## Verbs

Every wasm-exported C ABI verb is bound in both entries:

| Verb | C ABI | Result |
|---|---|---|
| `version()` | `selagraph_version` | the engine version string |
| `parse(source)` | `selagraph_parse` | `{ ok: true }` or `{ ok: false, diagnostics }` |
| `parseJson(source)` / `parse_json(source)` | `selagraph_parse_json` | `{ ok: true, graph }` or diagnostics |
| `check(source)` | `selagraph_check` | `{ ok: true, diagnostics: [] }` or diagnostics |
| `diagnostics(source)` | `selagraph_diagnostics` | parse recovery, then static check and evaluation |
| `evaluate(source, options?)` | `selagraph_evaluate` | `{ ok: true, graph }` or diagnostics; options carry `limits` and `inputs` |
| `project(source, target)` | `selagraph_project` | `{ ok: true, output }` or diagnostics |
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
| `installFiles(files)` / `install_files(files)` | `selagraph_install_files` | `{ ok: true, files }` (virtual file map for relative model imports) |
| `testFiles(files)` / `test_files(files)` | `selagraph_test_files` | in-memory conformance suite (R8) report |
| `test(suiteDir)` | reads the directory into `testFiles` | Node entry only |

`files` in `installFiles` and `testFiles` is a map of path to text (or that map
already serialized as a JSON string). `options` in `evaluate`, `render`,
`protect` and `verifyChain` is an options object (or that object already
serialized as a JSON string); the optional arguments `policy` in `merge` and
`to` in `convert` may be omitted or `null`, and `review(null, source)` reviews
one document without a baseline.

## Engine version pin

The package pins the engine release it embeds in `package.json`:

```json
"selagraphEngineVersion": "0.0.19"
```

CI and the release workflow read that field and check out
`selagraph/selagraph-rs` at `selagraph-v0.0.19`; the built wasm is verified to
report that version (`npm run verify:engine`). The npm package version is
independent of the engine version.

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

All engine C ABI verbs are bound in both the Node and browser entries against
engine 0.0.19; the wasm is vendored at build/publish time. The conformance
suite runs in memory through `testFiles` / `test` (485 cases against the current
suite). On WebAssembly targets `protect` and `verifyChain` run the pure-Rust
Extension 7 protection pipeline, using the engine's `selagraph-secret-v1:` /
`selagraph-public-v1:` key envelopes for cryptographic key material.
