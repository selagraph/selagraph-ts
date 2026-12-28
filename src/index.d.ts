/** The wasm-bound Selagraph engine. */
export interface SelagraphEngine {
  /** The version of the engine. */
  version(): string;
  /** Parse a document: `{ ok: true }` or `{ ok: false, diagnostics: [...] }`. */
  parse(source: string): unknown;
}

export function load(options?: { wasm?: string }): Promise<SelagraphEngine>;
