// The Node entry of the TypeScript runtime for Selagraph.
//
// Rust-first: the engine is written once in selagraph/selagraph-rs and this
// package binds to its wasm build (selagraph-ffi, target wasm32-unknown-unknown).
// No rule of the language is implemented here: every verb forwards to the
// engine's C ABI (see engine.mjs).
//
// The Node entry loads the wasm-bindgen-processed build through the generated
// glue (vendor/selagraph.js): initSync instantiates the wasm with its imports
// and returns the engine exports. The browser entry (browser.mjs) instantiates
// the raw wasm build directly.

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { initSync } from "../vendor/selagraph.js";
import { createEngine } from "./engine.mjs";

export { ABI_VERSION, TARGETS } from "./engine.mjs";

// The suite files of a conformance directory as `relative path → text`; the
// wasm build has no filesystem, so the suite is passed to the engine in memory.
function readSuite(directory, root, files = {}) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === ".git") continue;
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
 * @returns {Promise<object>}
 */
export async function load(options = {}) {
  const wasmPath =
    options.wasm ??
    process.env.SELAGRAPH_WASM ??
    resolve(dirname(fileURLToPath(import.meta.url)), "..", "vendor", "selagraph_bg.wasm");
  const engine = createEngine(initSync({ module: readFileSync(wasmPath) }));
  return {
    ...engine,
    // The Node entry adds a directory helper over the in-memory suite verb:
    // read the suite directory into the file map `testFiles` takes.
    test(suiteDir) {
      return engine.testFiles(readSuite(suiteDir, suiteDir));
    },
  };
}
