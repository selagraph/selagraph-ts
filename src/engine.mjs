// The bindings from JavaScript to the Selagraph engine's C ABI.
//
// Rust-first: the engine is written once in selagraph/selagraph-rs and compiled
// for wasm32-unknown-unknown through selagraph-ffi. This module marshals the
// C ABI calls (NUL-terminated UTF-8 strings in the engine's linear memory, JSON
// results out) and is shared by both package entries: the Node entry
// (index.mjs) and the browser entry (browser.mjs). Nothing here implements a
// rule of the language.
//
// Pure web APIs only — no Node imports — so the browser entry can import it.

/** The projection targets the engine serves (selagraph::projections::TARGETS). */
export const TARGETS = [
  "json",
  "yaml",
  "xml",
  "csv",
  "text",
  "jsonld",
  "html",
  "pdf",
  "svg",
  "epub",
  "toml",
  "lml",
  "urn",
  "rdf",
  "mathml",
  "latex",
  "omml",
  "openmath",
  "cml",
  "skos",
  "rxl",
  "niso-sts",
  "jats",
  "dita",
  "s1000d",
  "iirds",
  "aas-json",
  "linkml",
  "shacl",
  "owl",
  "xliff",
  "mermaid",
  "plantuml",
  "gml",
  "ps",
  "png",
];

/**
 * The binary projection targets (selagraph::projections::BINARY_TARGETS):
 * `epub` today. The C ABI's `selagraph_project` returns text and a null
 * pointer for non-UTF-8 bytes, so `project()` serves these targets through
 * `selagraph_render`, which returns the bytes as `output_hex`
 * (selagraph/selagraph-rs#179, the engine's binary project path).
 */
const BINARY_TARGETS = ["epub"];

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** Read a NUL-terminated UTF-8 string from the engine's linear memory. */
export function readCString(memory, ptr) {
  const view = new Uint8Array(memory.buffer);
  let end = ptr;
  while (end < view.length && view[end] !== 0) end += 1;
  if (end >= view.length) throw new Error("the engine returned an unterminated string");
  return decoder.decode(view.subarray(ptr, end));
}

/** Write a NUL-terminated UTF-8 string into the engine's linear memory. */
export function writeCString(exports, text) {
  const bytes = encoder.encode(text);
  const length = bytes.length + 1;
  const ptr = exports.selagraph_alloc(length);
  if (!ptr) throw new Error("the engine could not allocate memory");
  const view = new Uint8Array(exports.memory.buffer, ptr, length);
  view.set(bytes);
  view[bytes.length] = 0;
  return { ptr, length };
}

/**
 * Call one C ABI verb: marshal each non-null string into the engine's memory,
 * invoke the entry point, free the inputs, read and free the returned JSON
 * string and parse it.
 */
function invoker(exports) {
  const { memory, selagraph_alloc, selagraph_free, selagraph_string_free } = exports;
  return function invoke(handler, sources) {
    const written = sources.map((source) =>
      source == null ? null : writeCString({ memory, selagraph_alloc }, String(source)),
    );
    let outPtr = 0;
    try {
      outPtr = handler(...written.map((item) => (item ? item.ptr : 0)));
    } finally {
      for (const item of written) {
        if (item) selagraph_free(item.ptr, item.length);
      }
    }
    if (!outPtr) throw new Error("the engine refused the input");
    let json;
    try {
      json = readCString(memory, outPtr);
    } finally {
      selagraph_string_free(outPtr);
    }
    return JSON.parse(json);
  };
}

function asJson(files) {
  return typeof files === "string" ? files : JSON.stringify(files);
}

/** Serialize options for a C ABI verb: null when absent, JSON text otherwise. */
function optionsJson(options) {
  return options == null ? null : asJson(options);
}

/**
 * Build the engine object over an instantiated wasm module's exports.
 *
 * Both the raw wasm build (browser entry) and the wasm-bindgen-processed build
 * (Node entry) export the same C ABI functions, so one binding serves both.
 *
 * Every verb returns the engine's JSON result parsed into an object. Each verb
 * is exposed under its camelCase name and, where the C ABI name is snake_case,
 * its snake_case alias (`parseJson` / `parse_json`, `roundTrip` / `round_trip`,
 * `importLml` / `import_lml`, `exportLml` / `export_lml`, `lmlRoundTrip` /
 * `lml_round_trip`, `profileInfo` / `profile_info`, `profileValidate` /
 * `profile_validate`, `evaluatorCheck` / `evaluator_check`, `installFiles` /
 * `install_files`, `testFiles` / `test_files`, `verifyChain` / `verify_chain`).
 */
export function createEngine(exports) {
  const { memory, selagraph_version } = exports;
  const invoke = invoker(exports);

  function version() {
    return readCString(memory, selagraph_version());
  }

  function parse(source) {
    return invoke(exports.selagraph_parse, [source]);
  }

  function parseJson(source) {
    return invoke(exports.selagraph_parse_json, [source]);
  }

  function check(source) {
    return invoke(exports.selagraph_check, [source]);
  }

  function diagnostics(source) {
    return invoke(exports.selagraph_diagnostics, [source]);
  }

  function evaluate(source, options) {
    return invoke(exports.selagraph_evaluate, [source, optionsJson(options)]);
  }

  function project(source, target) {
    // A binary target (`epub`) cannot travel through `selagraph_project`:
    // the C ABI returns a null pointer when the projected bytes are not UTF-8
    // (selagraph/selagraph-rs#179). Until the engine's binary project path
    // lands, serve the target through `selagraph_render`, whose result carries
    // the bytes as `output_hex`.
    if (BINARY_TARGETS.includes(target)) return render(source, target);
    return invoke(exports.selagraph_project, [source, target]);
  }

  function diff(base, source) {
    return invoke(exports.selagraph_diff, [base, source]);
  }

  function merge(base, ours, theirs, policy) {
    return invoke(exports.selagraph_merge, [
      base,
      ours,
      theirs,
      policy == null ? null : String(policy),
    ]);
  }

  function review(base, source) {
    return invoke(exports.selagraph_review, [
      base == null ? null : base,
      source == null ? null : source,
    ]);
  }

  function convert(source, from, to) {
    return invoke(exports.selagraph_convert, [
      source,
      from,
      to == null ? null : to,
    ]);
  }

  function render(source, target, options) {
    return invoke(exports.selagraph_render, [
      source,
      target,
      optionsJson(options),
    ]);
  }

  function protect(source, options) {
    return invoke(exports.selagraph_protect, [source, optionsJson(options)]);
  }

  function verifyChain(source, options) {
    return invoke(exports.selagraph_verify_chain, [source, optionsJson(options)]);
  }

  function lock(source) {
    return invoke(exports.selagraph_lock, [source]);
  }

  function fmt(source) {
    return invoke(exports.selagraph_fmt, [source]);
  }

  function matrix(source) {
    return invoke(exports.selagraph_matrix, [source]);
  }

  function roundTrip(source) {
    return invoke(exports.selagraph_round_trip, [source]);
  }

  function describe(type, source) {
    return invoke(exports.selagraph_describe, [type, source == null ? null : source]);
  }

  function types(source) {
    return invoke(exports.selagraph_types, [source == null ? null : source]);
  }

  function materialize(source, format) {
    return invoke(exports.selagraph_materialize, [source, format]);
  }

  function importLml(source) {
    return invoke(exports.selagraph_import_lml, [source]);
  }

  function exportLml(source) {
    return invoke(exports.selagraph_export_lml, [source]);
  }

  function lmlRoundTrip(source) {
    return invoke(exports.selagraph_lml_round_trip, [source]);
  }

  function profileInfo(name) {
    return invoke(exports.selagraph_profile_info, [name]);
  }

  function profileValidate(source) {
    return invoke(exports.selagraph_profile_validate, [source]);
  }

  function evaluatorCheck(source, options) {
    return invoke(exports.selagraph_evaluator_check, [source, optionsJson(options)]);
  }

  function installFiles(files) {
    return invoke(exports.selagraph_install_files, [asJson(files)]);
  }

  function testFiles(files) {
    return invoke(exports.selagraph_test_files, [asJson(files)]);
  }

  return {
    version,
    parse,
    parseJson,
    parse_json: parseJson,
    check,
    diagnostics,
    evaluate,
    project,
    diff,
    merge,
    review,
    convert,
    render,
    protect,
    verifyChain,
    verify_chain: verifyChain,
    lock,
    fmt,
    matrix,
    roundTrip,
    round_trip: roundTrip,
    describe,
    types,
    materialize,
    importLml,
    import_lml: importLml,
    exportLml,
    export_lml: exportLml,
    lmlRoundTrip,
    lml_round_trip: lmlRoundTrip,
    profileInfo,
    profile_info: profileInfo,
    profileValidate,
    profile_validate: profileValidate,
    evaluatorCheck,
    evaluator_check: evaluatorCheck,
    installFiles,
    install_files: installFiles,
    testFiles,
    test_files: testFiles,
  };
}
