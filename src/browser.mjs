// The browser entry of the Selagraph npm package — `selagraph/browser`.
//
// The engine is written once in Rust (selagraph/selagraph-rs) and compiled for
// wasm32-unknown-unknown through its C ABI (selagraph-ffi). This module
// instantiates the raw wasm build and exposes its verbs as a JavaScript API
// through the shared binding in engine.mjs. No rule of the language is
// implemented here.
//
// Pure web APIs only (WebAssembly, TextEncoder/TextDecoder, fetch) — no Node
// imports — so the same module runs in the browser and in `node --test`. In
// Node, pass the wasm bytes (a Uint8Array or ArrayBuffer) to `loadEngine`; in a
// browser, pass the URL of `selagraph.wasm`, or nothing to fetch the vendored
// `vendor/selagraph.wasm`.

import { ABI_VERSION, createEngine, readCString, writeCString, TARGETS } from "./engine.mjs";

export { ABI_VERSION, createEngine, readCString, writeCString, TARGETS };

// The raw wasm32 build of the C ABI carries the wasm-bindgen runtime linked
// into it by its dependencies: a handful of imports the C ABI entry points
// never call, but without which the module cannot be instantiated. These
// stubs satisfy the wasm linker; getRandomValues is wired to the engine's
// memory in case the getrandom backend is ever reached.
function wasmImports(memoryRef) {
  const noop = () => {};
  return {
    __wbindgen_placeholder__: {
      __wbindgen_describe: noop,
      __wbindgen_describe_generic_import: noop,
      __wbindgen_object_drop_ref: noop,
      __wbg___wbindgen_jspi_spawn_poll_b93e9cecfa386611: noop,
      __wbg_new_faf1c9a2329cf89c: () => ({}),
      __wbg_push_21a3ecbc3ed077b5: () => 0,
      __wbg_Error_562e9416b3d784fb: () => new Error("selagraph: engine error"),
      __wbg_getRandomValues_2dd18d196cda08aa: (ptr, len) => {
        if (!memoryRef.memory) return;
        const view = new Uint8Array(memoryRef.memory.buffer, ptr >>> 0, len >>> 0);
        globalThis.crypto.getRandomValues(view);
      },
      __wbg___wbindgen_string_get_79aced79d7fa0b56: noop,
      __wbg___wbindgen_throw_a69a1cfc42edeaa0: () => {
        throw new Error("selagraph: engine error");
      },
    },
    __wbindgen_externref_xform__: {
      __wbindgen_externref_statics_end: () => 0,
      __wbindgen_externref_table_set_null: noop,
      __wbindgen_externref_table_grow: () => 0,
    },
  };
}

async function compileWasm(source) {
  if (typeof WebAssembly.Module === "function" && source instanceof WebAssembly.Module) {
    return source;
  }
  if (
    typeof source === "string" ||
    (typeof URL === "function" && source instanceof URL) ||
    (typeof Request === "function" && source instanceof Request)
  ) {
    const response = await fetch(source);
    if (!response.ok) throw new Error(`could not fetch the engine wasm (${response.status})`);
    return WebAssembly.compile(await response.arrayBuffer());
  }
  if (typeof Response === "function" && source instanceof Response) {
    return WebAssembly.compile(await source.arrayBuffer());
  }
  if (source instanceof ArrayBuffer || ArrayBuffer.isView(source)) {
    return WebAssembly.compile(source);
  }
  throw new TypeError("selagraph: unsupported wasm source");
}

/**
 * Instantiate the Selagraph engine wasm and return the engine object.
 *
 * `source` is the URL of `selagraph.wasm` (the default is the vendored
 * `vendor/selagraph.wasm` of the package), a `Response`, a `WebAssembly.Module`,
 * or the wasm bytes as an `ArrayBuffer` or typed array (the Node form).
 */
export async function loadEngine(source = new URL("../vendor/selagraph.wasm", import.meta.url)) {
  const module = await compileWasm(source);
  const memoryRef = { memory: null };
  const instance = await WebAssembly.instantiate(module, wasmImports(memoryRef));
  memoryRef.memory = instance.exports.memory;
  return createEngine(instance.exports);
}
