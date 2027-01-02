// TypeScript declarations for the Node entry of the Selagraph runtime
// (`selagraph`). The engine verbs are shared with the browser entry
// (`selagraph/browser`); the Node entry adds the suite-directory helper
// `test`.

import type { SelagraphEngine as WasmEngine, TestResult } from "./browser.js";

export type {
  Diagnostic,
  ParseResult,
  ParseJsonResult,
  CheckResult,
  DiagnosticsResult,
  EvaluateResult,
  ProjectResult,
  FmtResult,
  MatrixRow,
  MatrixResult,
  RoundTripResult,
  SlotDetail,
  FieldMapping,
  Description,
  DescribeResult,
  TypesResult,
  MaterializedInstance,
  MaterializeResult,
  ChangeOperation,
  DiffResult,
  MergePolicy,
  Conflict,
  MergeResult,
  ReviewAnnotation,
  ReviewResult,
  Loss,
  ConvertResult,
  Span,
  RenderChunk,
  SecurityOptions,
  RenderOptions,
  RenderResult,
  ProtectOptions,
  AnchorStatus,
  ProtectResult,
  VerifyChainOptions,
  VerifyChainResult,
  LockEntry,
  LockResult,
  InstallFilesResult,
  ConformanceFailure,
  TestResult,
  LmlSourceEntry,
  LmlNamespace,
  LmlCoverage,
  LmlInterchangeReport,
  ImportLmlResult,
  ExportLmlResult,
  LmlRoundTripResult,
  ProfileManifest,
  ProfileCapabilities,
  ProfileInfoResult,
  ProfileRequirement,
  ProfileForeign,
  ProfileNamespace,
  ProfileValidateResult,
  EvaluatorCheckOptions,
  EvaluatorProvenance,
  EvaluatorCheckResult,
} from "./browser.js";

/** The C ABI major this runtime binds (`SELAGRAPH_ABI_VERSION`). */
export const ABI_VERSION: number;

/** The projection targets the engine serves (selagraph::projections::TARGETS). */
export const TARGETS: readonly string[];

/** The wasm-bound Selagraph engine, plus the Node suite-directory helper. */
export interface SelagraphEngine extends WasmEngine {
  /** Run the conformance suite in a directory: `{ ok: true, passed, failed, failures }`. */
  test(suiteDir: string): TestResult;
}

export function load(options?: { wasm?: string }): Promise<SelagraphEngine>;
