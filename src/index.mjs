// The TypeScript runtime for Selagraph.
//
// Rust-first: the engine is written once in selagraph/selagraph-rs and this
// package binds to its wasm build (selagraph-ffi, target wasm32-unknown-unknown).
// No rule of the language is implemented here.
//
// The wasm imports wasm-bindgen glue, so the module is loaded through the
// glue wasm-bindgen generates over the build (vendor/selagraph.js): initSync
// instantiates the wasm with its imports and returns the engine exports.

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { initSync } from "../vendor/selagraph.js";

const decoder = new TextDecoder();

function readCString(memory, ptr) {
  const view = new Uint8Array(memory.buffer);
  let end = ptr;
  while (view[end] !== 0) end += 1;
  return decoder.decode(view.subarray(ptr, end));
}

// The suite files of a conformance directory as `relative path → text`; the
// wasm build has no filesystem, so the suite is passed to the engine in memory.
function readSuite(directory, root, files = {}) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) {
      readSuite(full, root, files);
    } else if (entry.isFile()) {
      files[relative(root, full).split(sep).join("/")] = readFileSync(full, "utf8");
    }
  }
  return files;
}

/**
 * Load the engine from its wasm build.
 *
 * @param {{ wasm?: string }} [options]
 * @returns {Promise<{
 *   version(): string,
 *   parse(source: string): unknown,
 *   parseJson(source: string): unknown,
 *   check(source: string): unknown,
 *   evaluate(source: string, options?: unknown): unknown,
 *   project(source: string, target: string): unknown,
 *   fmt(source: string): unknown,
 *   test(suiteDir: string): unknown,
 * }>}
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
    selagraph_parse_json,
    selagraph_check,
    selagraph_evaluate,
    selagraph_project,
    selagraph_fmt,
    selagraph_test_files,
    selagraph_string_free,
  } = wasm;

  const encoder = new TextEncoder();

  function writeCString(text) {
    const bytes = encoder.encode(text);
    const ptr = selagraph_alloc(bytes.length + 1);
    new Uint8Array(memory.buffer, ptr, bytes.length).set(bytes);
    new Uint8Array(memory.buffer, ptr + bytes.length, 1)[0] = 0;
    return { ptr, length: bytes.length + 1 };
  }

  function invoke(handler, sources) {
    const written = sources.map((source) => (source == null ? null : writeCString(source)));
    let outPtr;
    try {
      outPtr = handler(...written.map((item) => (item ? item.ptr : 0)));
    } finally {
      for (const item of written) {
        if (item) selagraph_free(item.ptr, item.length);
      }
    }
    if (!outPtr) throw new Error("the engine refused the source");
    try {
      return JSON.parse(readCString(memory, outPtr));
    } finally {
      selagraph_string_free(outPtr);
    }
  }

  return {
    version() {
      return readCString(memory, selagraph_version());
    },

    parse(source) {
      return invoke(selagraph_parse, [source]);
    },

    parseJson(source) {
      return invoke(selagraph_parse_json, [source]);
    },

    check(source) {
      return invoke(selagraph_check, [source]);
    },

    evaluate(source, options) {
      return invoke(selagraph_evaluate, [
        source,
        options == null ? null : JSON.stringify(options),
      ]);
    },

    project(source, target) {
      return invoke(selagraph_project, [source, target]);
    },

    fmt(source) {
      return invoke(selagraph_fmt, [source]);
    },

    test(suiteDir) {
      return invoke(selagraph_test_files, [JSON.stringify(readSuite(suiteDir, suiteDir))]);
    },
  };
}
