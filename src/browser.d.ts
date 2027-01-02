// TypeScript declarations for the Selagraph browser entry (`selagraph/browser`).
// Every verb returns the engine's JSON result parsed into an object.

/** The C ABI major this runtime binds (`SELAGRAPH_ABI_VERSION`). */
export const ABI_VERSION: number;

/** The projection targets the engine serves (selagraph::projections::TARGETS).
 * `epub` and `png` are binary targets: `project` and `render` return their
 * bytes as `output_hex`. */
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

/** The result of `project`: the projected text, or the binary bytes as
 * `output_hex` for a binary target such as `epub` or `png`. */
export type ProjectResult =
  | { ok: true; output: string | null; output_hex?: string; losses?: Loss[] }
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
  served: boolean;
  description?: string;
  diagnostic?: string;
  reason?: string;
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

/** One operation of a semantic diff (Extension 10, *The diff*). */
export interface ChangeOperation {
  kind: "node-added" | "node-removed" | "slot-changed" | "content-changed";
  target: string;
  type?: string;
  slot?: string;
  from?: unknown;
  to?: unknown;
}

/** The result of `diff`: the canonical change operations. */
export type DiffResult =
  | { ok: true; equal: boolean; diff: ChangeOperation[] }
  | { ok: false; diagnostics: Diagnostic[] };

/** The policy that resolves a merge conflict. */
export type MergePolicy = "ours" | "theirs" | "both";

/** One merge conflict (Extension 10, *Three-way merge*). */
export interface Conflict {
  id: string;
  target: string;
  slot: string | null;
  ours: unknown;
  theirs: unknown;
  resolution: MergePolicy | null;
}

/** The result of `merge`: the merged document, its conflicts or its diagnostics. */
export type MergeResult =
  | { ok: true; conflicts: Conflict[]; text: string; document: unknown }
  | { ok: false; diagnostics?: Diagnostic[]; conflicts?: Conflict[]; error?: string };

/** One review annotation (Extension 10, *Review annotation*). */
export interface ReviewAnnotation {
  path: string;
  reviewer: string | null;
  date: string | null;
  target: string | null;
  state: string | null;
  text: string | null;
}

/** The result of `review`: annotations, validation diagnostics and an optional base diff. */
export type ReviewResult =
  | { ok: true; reviews: ReviewAnnotation[]; equal?: boolean; diff?: ChangeOperation[] }
  | {
      ok: false;
      diagnostics?: Diagnostic[];
      reviews?: ReviewAnnotation[];
      equal?: boolean;
      diff?: ChangeOperation[];
      error?: string;
    };

/** One loss of a lossy conversion or projection. */
export interface Loss {
  path: string;
  reason: string;
}

/** The result of `convert`: the converted text, loss report and recovered diagnostics. */
export type ConvertResult =
  | { ok: true; text: string; losses: Loss[]; diagnostics: Diagnostic[] }
  | { ok: false; diagnostics?: Diagnostic[]; error?: string };

/** A source span `{start, end, line, column}`. */
export interface Span {
  start: number;
  end: number;
  line: number;
  column: number;
}

/** One chunk of a streaming render (`render` with `stream: true`). */
export interface RenderChunk {
  event: "start" | "node" | "end";
  path: string;
  span: Span | null;
  chunk: string;
}

/** Security options shared by `render`, `protect` and `verifyChain`. */
export interface SecurityOptions {
  view?: "full" | "protected" | "sanitized";
  holder?: string;
  capabilities?: Record<string, string | string[]> | string[];
  keys?: Record<string, string>;
  now?: string;
}

/** The options of `render`. */
export interface RenderOptions extends SecurityOptions {
  theme?: "default" | "light" | "dark" | "print";
  highlight?: boolean;
  stream?: boolean;
  source_map?: boolean;
  locale?: string;
}

/** The result of `render`. */
export type RenderResult =
  | {
      ok: true;
      output: string | null;
      output_hex?: string;
      losses: Loss[];
      source_map?: unknown;
      chunks?: RenderChunk[];
    }
  | { ok: false; diagnostics?: Diagnostic[]; error?: string };

/** The options of `protect`. */
export interface ProtectOptions {
  holder?: string;
  capabilities?: Record<string, string | string[]> | string[];
  keys?: Record<string, string>;
  now?: string;
  target?: string;
}

/** The verification status of one chain anchor (Extension 7). */
export interface AnchorStatus {
  id: string;
  path: string;
  ok: boolean;
  reason: string | null;
}

/** The result of `protect`. */
export type ProtectResult =
  | {
      ok: true;
      target: string;
      output: string | null;
      output_hex?: string;
      classifications: Record<string, string>;
      anchors: AnchorStatus[];
      muted: Record<string, string>;
      protected: string[];
    }
  | { ok: false; diagnostics?: Diagnostic[]; error?: string };

/** The options of `verifyChain`. */
export interface VerifyChainOptions {
  holder?: string;
  capabilities?: Record<string, string | string[]> | string[];
  keys?: Record<string, string>;
  now?: string;
}

/** The result of `verifyChain`. */
export type VerifyChainResult =
  | { ok: true; anchors: AnchorStatus[] }
  | { ok: false; diagnostics?: Diagnostic[]; error?: string };

/** One lockfile entry: the resolved version, location and checksum (Extension 1). */
export interface LockEntry {
  version: string;
  location: string;
  checksum: string;
}

/** The result of `lock`: the lockfile text and entries, computed in memory. */
export type LockResult =
  | { ok: true; lock: string; entries: Record<string, LockEntry> }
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

/** One source-mapped construct of an LML document. */
export interface LmlSourceEntry {
  kind: string;
  name: string;
  span: Span;
}

/** One namespace declared or imported by an LML document. */
export interface LmlNamespace {
  name: string;
  prefix: string;
  uri: string;
}

/** The construct coverage of an LML document: counts and flags by construct family. */
export type LmlCoverage = Record<string, number | boolean>;

/** The canonical LML interchange report. */
export interface LmlInterchangeReport {
  lml_version: string;
  canonical: string;
  is_canonical: boolean;
  fixed_point: boolean;
  coverage: LmlCoverage;
  source_map: LmlSourceEntry[];
  requires: string[];
  namespaces: LmlNamespace[];
  diagnostics: Diagnostic[];
}

/** The result of `importLml`: the interchange report, or diagnostics. */
export type ImportLmlResult =
  | ({ ok: true } & LmlInterchangeReport)
  | ({ ok: false; diagnostics: Diagnostic[] } & Partial<LmlInterchangeReport>);

/** The result of `exportLml`: the canonical LML text, or diagnostics. */
export type ExportLmlResult =
  | { ok: true; output: string; fixed_point: boolean }
  | { ok: false; diagnostics: Diagnostic[] };

/** The result of `lmlRoundTrip`: the canonical text and fixed-point checks, or diagnostics. */
export type LmlRoundTripResult =
  | { ok: true; canonical: string; fixed_point: boolean; graph_preserved: boolean }
  | { ok: false; diagnostics: Diagnostic[] };

/** A canonical LML profile manifest. */
export interface ProfileManifest {
  name: string;
  version: string;
  namespace: string;
  uri: string;
  evaluator: string;
  constructs: string[];
  instance_type: string;
  delegates_semantics: boolean;
}

/** The runtime capabilities of a built-in profile. */
export interface ProfileCapabilities {
  profile: string;
  evaluator: string;
  native: boolean;
  delegated: boolean;
  evaluator_available: boolean;
  constructs: string[];
  diagnostic: string | null;
}

/** The result of `profileInfo`: the profile manifest, its LML and capabilities. */
export type ProfileInfoResult =
  | {
      ok: true;
      profile: ProfileManifest;
      manifest_lml: string;
      model_lml: string;
      capabilities: ProfileCapabilities;
      diagnostics: Diagnostic[];
    }
  | { ok: false; diagnostics: Diagnostic[] };

/** A `require "<profile>/<version>"` requirement of a profile-aware LML document. */
export interface ProfileRequirement {
  raw: string;
  profile: string;
  version: string;
  known: boolean;
}

/** A profile requirement the document delegates to another profile. */
export interface ProfileForeign {
  profile: string;
  raw: string;
  preserved: boolean;
  delegated: boolean;
}

/** A namespace declaration of a profile-aware LML document. */
export interface ProfileNamespace {
  name: string;
  prefix: string;
  uri: string;
}

/** The report of `profileValidate`. */
export interface ProfileValidateResult {
  ok: boolean;
  diagnostics: Diagnostic[];
  canonical?: string;
  fixed_point?: boolean;
  manifest?: ProfileManifest | null;
  requirements?: ProfileRequirement[];
  namespaces?: ProfileNamespace[];
  foreign?: ProfileForeign[];
}

/** The options of `evaluatorCheck`: the query, provider and path roots. */
export interface EvaluatorCheckOptions {
  query?: "check" | "coverage" | "verdict" | "evaluate";
  provider?: string;
  subject?: string;
  roots?: string[];
}

/** The provenance of an evaluator delegation. */
export interface EvaluatorProvenance {
  provider: string;
  protocol: string;
  program?: string;
  exit_code?: number;
  source_hash?: string;
}

/** The result of `evaluatorCheck`: the evaluator outcome, or a query diagnostic. */
export type EvaluatorCheckResult =
  | {
      ok: boolean;
      status: string;
      provider: string;
      query: string;
      results: unknown;
      diagnostics: Diagnostic[];
      provenance: EvaluatorProvenance;
    }
  | { ok: false; diagnostics: Diagnostic[] };

/** The engine object: every verb of the C ABI, bound to wasm. */
export interface SelagraphEngine {
  /** The version of the engine. */
  version(): string;
  /** The C ABI major the loaded engine implements (`1` for Edition 1.0). */
  abiVersion(): number;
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
  /** Project a document to a target (see `TARGETS`); a binary target
   * (`epub`, `png`) returns its bytes as `output_hex`. */
  project(source: string, target: string): ProjectResult;
  /** The semantic diff of two documents (Extension 10). */
  diff(base: string, source: string): DiffResult;
  /** Three-way merge of two documents against a common base (Extension 10). */
  merge(
    base: string,
    ours: string,
    theirs: string,
    policy?: MergePolicy | null
  ): MergeResult;
  /**
   * The review annotations of a document (Extension 10). `base` is an
   * optional baseline document: when both are given the result also carries
   * the diff from `base` to `source`; `review(null, source)` reviews one
   * document.
   */
  review(base: string | null, source: string | null): ReviewResult;
  /** Convert a document between surfaces (Extension 2). */
  convert(source: string, from: string, to?: string | null): ConvertResult;
  /** Render a document to a projection target with render options. */
  render(
    source: string,
    target: string,
    options?: RenderOptions | string | null
  ): RenderResult;
  /** Run the Extension 7 protection pipeline (SG-Security-010 on wasm). */
  protect(source: string, options?: ProtectOptions | string | null): ProtectResult;
  /** Verify the chain anchors of a document (SG-Security-010 on wasm). */
  verifyChain(
    source: string,
    options?: VerifyChainOptions | string | null
  ): VerifyChainResult;
  /** The snake_case alias of `verifyChain`. */
  verify_chain(
    source: string,
    options?: VerifyChainOptions | string | null
  ): VerifyChainResult;
  /** Resolve model imports into lockfile content in memory (no file written). */
  lock(source: string): LockResult;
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
  /** Parse canonical LML 1.0 and return the canonical interchange report. */
  importLml(source: string): ImportLmlResult;
  /** The snake_case alias of `importLml`. */
  import_lml(source: string): ImportLmlResult;
  /** Export a Selagraph document to canonical LML text. */
  exportLml(source: string): ExportLmlResult;
  /** The snake_case alias of `exportLml`. */
  export_lml(source: string): ExportLmlResult;
  /** Verify a canonical LML load → dump → load fixed point. */
  lmlRoundTrip(source: string): LmlRoundTripResult;
  /** The snake_case alias of `lmlRoundTrip`. */
  lml_round_trip(source: string): LmlRoundTripResult;
  /** Inspect a built-in canonical LML profile (`selm` or `primmel`). */
  profileInfo(name: string): ProfileInfoResult;
  /** The snake_case alias of `profileInfo`. */
  profile_info(name: string): ProfileInfoResult;
  /** Validate a canonical LML profile manifest or profile-aware document. */
  profileValidate(source: string): ProfileValidateResult;
  /** The snake_case alias of `profileValidate`. */
  profile_validate(source: string): ProfileValidateResult;
  /** Delegate check/coverage/verdict/evaluate to the external evaluator. */
  evaluatorCheck(
    source: string,
    options?: EvaluatorCheckOptions | string | null
  ): EvaluatorCheckResult;
  /** The snake_case alias of `evaluatorCheck`. */
  evaluator_check(
    source: string,
    options?: EvaluatorCheckOptions | string | null
  ): EvaluatorCheckResult;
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
