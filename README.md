# selagraph-ts

The TypeScript runtime for Selagraph.

Rust-first: the engine is written once in
[selagraph/selagraph-rs](https://github.com/selagraph/selagraph-rs) and this
package binds to its WebAssembly build (`selagraph-ffi` compiled for
`wasm32-unknown-unknown` and processed by wasm-bindgen). No rule of the
language is implemented here.

## Usage

```js
import { load } from "selagraph";

const engine = await load();               // or load({ wasm: "/path/to/selagraph_bg.wasm" })
engine.version();                          // the engine version
engine.parse("~~ Scope\ntype: x.y\n");     // { ok: false, diagnostics: [...] }
```

## Development

```sh
SELAGRAPH_RS=../selagraph-rs bash scripts/build-wasm.sh   # build and vendor the wasm
npm test
```

The specification is the Core and Extension series at
[selagraph.org/docs](https://www.selagraph.org/docs/); the conformance suite is
[selagraph/testsuite](https://github.com/selagraph/testsuite).

## Status

Version and parse are bound; the language verbs (`check`, `fmt`, `evaluate`,
`materialize`, `render`, `test`) follow the engine (selagraph/selagraph#15), and
the wasm build is vendored at publish time.
