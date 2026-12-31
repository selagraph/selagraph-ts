// TypeScript declarations for the Selagraph browser entry (`selagraph/browser`).
// Every verb returns the engine's JSON result parsed into an object.

/** The projection targets the engine serves. */
export const TARGETS: readonly string[];

/** A diagnostic: a stable code, a path, an optional slot and value, a message (R3). */
export interface Diagnostic {
  code: string;
  path: string;
  slot?: string;
  value?: string;
  message: string;
}

/** The result of `parse`: the document reads, or its diagnostics. */
export type ParseResult =
  | { ok: true }
  | { ok: false; diagnostics: Diagnostic[] };

/** The result of `parseJson`: the model graph, or diagnostics. */
export type ParseJsonResult =
  | { ok: true; graph: unknown }
  | { ok: false; diagnostics: Diagnostic[] };

/** The result of `check` / `diagnostics`: the diagnostics of the document. */
export type CheckResult =
  | { ok: true; diagnostics: Diagnostic[] }
  | { ok: false; diagnostics: Diagnostic[] };

/** The result of `diagnostics`: parse recovery, static check and evaluation. */
export type DiagnosticsResult = CheckResult;

/** The result of `evaluate`: the evaluated model graph, or diagnostics. */
export type EvaluateResult = ParseJsonResult;

/** The result of `project`: the projected output text, or diagnostics. */
export type ProjectResult =
  | { ok: true; output: string }
  | { ok: false; diagnostics: Diagnostic[] };

/** The result of `fmt`: the canonical text, or diagnostics. */
export type FmtResult =
  | { ok: true; text: string }
  | { ok: false; diagnostics: Diagnostic[] };

/** A row of the projection matrix (R4). */
export interface MatrixRow {
  type: string;
  model: string;
  projection: string;
  target: string;
}

/** The result of `matrix`: the projection matrix of the loaded models. */
export type MatrixResult =
  | { ok: true; matrix: MatrixRow[] }
  | { ok: false; diagnostics: Diagnostic[] };

/** The result of `roundTrip`: whether the canonical form preserves the graph. */
export type RoundTripResult =
  | { ok: true; lossless: boolean; differences: string[] }
  | { ok: false; diagnostics: Diagnostic[] };

/** The detail of one slot in a model description. */
export interface SlotDetail {
  type?: string;
  required: boolean;
  collection: boolean;
  values?: string[];
  pattern?: string;
  default?: unknown;
}

/** A declared key-value field mapping of a class. */
export interface FieldMapping {
  format: string | null;
  slot: string;
  wire: string;
}

/** A machine-readable model description (Core II, `model.describe`). */
export interface Description {
  type: string;
  slots: string[];
  subtypes: string[];
  "slot-details": Record<string, SlotDetail>;
  mappings: FieldMapping[];
  class?: string;
  model?: string;
  abstract?: boolean;
}

/** The result of `describe`: the description of a type value. */
export type DescribeResult =
  | { ok: true; description: Description }
  | { ok: false; diagnostics: Diagnostic[] };

/** The result of `types`: the type values available. */
export type TypesResult =
  | { ok: true; types: string[] }
  | { ok: false; diagnostics: Diagnostic[] };

/** One materialized model instance. */
export interface MaterializedInstance {
  path: string;
  type: string;
  text: string;
}

/** The result of `materialize`: the instances written through the model mappings. */
export type MaterializeResult =
  | { ok: true; instances: MaterializedInstance[] }
  | { ok: false; diagnostics: Diagnostic[] };

/** The result of `installFiles`: the number of files installed. */
export type InstallFilesResult =
  | { ok: true; files: number }
  | { ok: false; error: string };

/** A failing conformance case (R8). */
export interface ConformanceFailure {
  id: string;
  clause: string;
  message: string;
}

/** The result of `testFiles`: the conformance suite report. */
export type TestResult =
  | { ok: true; passed: number; failed: number; failures: ConformanceFailure[] }
  | { ok: false; error: string };

/** The engine object: every verb of the C ABI, bound to wasm. */
export interface SelagraphEngine {
  /** The version of the engine. */
  version(): string;
  /** Parse a document: `{ ok: true }` or `{ ok: false, diagnostics }`. */
  parse(source: string): ParseResult;
  /** Parse a document and return its model graph: `{ ok: true, graph }`. */
  parseJson(source: string): ParseJsonResult;
  /** The snake_case alias of `parseJson`. */
  parse_json(source: string): ParseJsonResult;
  /** Read a document and evaluate its assertions. */
  check(source: string): CheckResult;
  /** Parse with recovery, run the static check and evaluate; every diagnostic in order. */
  diagnostics(source: string): DiagnosticsResult;
  /** Evaluate a document: the evaluated graph, or diagnostics. */
  evaluate(source: string, options?: unknown): EvaluateResult;
  /** Project a document to a target (see `TARGETS`). */
  project(source: string, target: string): ProjectResult;
  /** Format a document to its canonical text. */
  fmt(source: string): FmtResult;
  /** The projection matrix of the document's loaded models (R4). */
  matrix(source: string): MatrixResult;
  /** Round-trip a document through its canonical form (Core II, *Round trip*). */
  roundTrip(source: string): RoundTripResult;
  /** The snake_case alias of `roundTrip`. */
  round_trip(source: string): RoundTripResult;
  /**
   * Describe a type value in a machine-readable form.
   * `source` is the document whose vocabulary answers the query; omit it to
   * query the built-in vocabulary.
   */
  describe(type: string, source?: string | null): DescribeResult;
  /**
   * The type values available: those of the document's nodes and vocabulary
   * (`source` given), or of the built-in modules (`source` omitted).
   */
  types(source?: string | null): TypesResult;
  /** Materialize typed nodes through the imported models' wire mappings. */
  materialize(source: string, format: string): MaterializeResult;
  /** Install a virtual file map (path → text) for relative model imports. */
  installFiles(files: Record<string, string> | string): InstallFilesResult;
  /** The snake_case alias of `installFiles`. */
  install_files(files: Record<string, string> | string): InstallFilesResult;
  /** Run a conformance suite given in memory (path → text), R8. */
  testFiles(files: Record<string, string> | string): TestResult;
  /** The snake_case alias of `testFiles`. */
  test_files(files: Record<string, string> | string): TestResult;
}

/** Build the engine object over an instantiated wasm module's exports. */
export function createEngine(exports: WebAssembly.Exports): SelagraphEngine;

/** Read a NUL-terminated UTF-8 string from the engine's linear memory. */
export function readCString(memory: WebAssembly.Memory, ptr: number): string;

/** Write a NUL-terminated UTF-8 string into the engine's linear memory. */
export function writeCString(
  exports: { memory: WebAssembly.Memory; selagraph_alloc(len: number): number },
  text: string
): { ptr: number; length: number };

/**
 * Instantiate the Selagraph engine wasm and return the engine object.
 *
 * `source` is the URL of `selagraph.wasm` (default: the vendored
 * `vendor/selagraph.wasm`), a `Response`, a `WebAssembly.Module`, or the wasm
 * bytes as an `ArrayBuffer` or typed array (the Node form).
 */
export function loadEngine(
  source?:
    | string
    | URL
    | Request
    | Response
    | WebAssembly.Module
    | ArrayBuffer
    | ArrayBufferView
): Promise<SelagraphEngine>;
