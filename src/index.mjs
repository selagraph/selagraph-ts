// The TypeScript runtime for Selagraph.
//
// Rust-first: the engine is written once in selagraph/selagraph-rs and this
// package binds to its wasm build (selagraph-ffi, target wasm32-unknown-unknown).
// No rule of the language is implemented here.
//
// The wasm imports wasm-bindgen glue, so the module is loaded through the
// glue wasm-bindgen generates over the build (vendor/selagraph.js): initSync
// instantiates the wasm with its imports and returns the engine exports.

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { initSync } from "../vendor/selagraph.js";

const decoder = new TextDecoder();

function readCString(memory, ptr) {
  const view = new Uint8Array(memory.buffer);
  let end = ptr;
  while (view[end] !== 0) end += 1;
  return decoder.decode(view.subarray(ptr, end));
}

/**
 * Load the engine from its wasm build.
 *
 * @param {{ wasm?: string }} [options]
 * @returns {Promise<{ version(): string, parse(source: string): unknown }>}
 */
export async function load(options = {}) {
  const wasmPath =
    options.wasm ??
    process.env.SELAGRAPH_WASM ??
    resolve(dirname(fileURLToPath(import.meta.url)), "..", "vendor", "selagraph_bg.wasm");
  const wasm = initSync({ module: readFileSync(wasmPath) });
  const {
    memory,
    selagraph_version,
    selagraph_alloc,
    selagraph_free,
    selagraph_parse,
    selagraph_string_free,
  } = wasm;

  return {
    version() {
      return readCString(memory, selagraph_version());
    },

    parse(source) {
      const input = new TextEncoder().encode(source);
      const inPtr = selagraph_alloc(input.length + 1);
      new Uint8Array(memory.buffer, inPtr, input.length).set(input);
      new Uint8Array(memory.buffer, inPtr + input.length, 1)[0] = 0;

      const outPtr = selagraph_parse(inPtr);
      selagraph_free(inPtr, input.length + 1);
      if (!outPtr) throw new Error("the engine refused the source");

      try {
        return JSON.parse(readCString(memory, outPtr));
      } finally {
        selagraph_string_free(outPtr);
      }
    },
  };
}
