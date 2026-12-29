/** The wasm-bound Selagraph engine. */
export interface SelagraphEngine {
  /** The version of the engine. */
  version(): string;
  /** Parse a document: `{ ok: true }` or `{ ok: false, diagnostics: [...] }`. */
  parse(source: string): unknown;
  /** Parse a document and return its model graph: `{ ok: true, graph: {...} }`. */
  parseJson(source: string): unknown;
  /** Read a document and evaluate its assertions: `{ ok: true, diagnostics: [] }`. */
  check(source: string): unknown;
  /** Evaluate a document: `{ ok: true, graph: {...} }`. */
  evaluate(source: string, options?: unknown): unknown;
  /** Project a document to a target (`json` today): `{ ok: true, output: "..." }`. */
  project(source: string, target: string): unknown;
  /** Format a document to its canonical form: `{ ok: true, text: "..." }`. */
  fmt(source: string): unknown;
  /** Run the conformance suite in a directory: `{ ok: true, passed, failed, failures }`. */
  test(suiteDir: string): unknown;
}

export function load(options?: { wasm?: string }): Promise<SelagraphEngine>;
