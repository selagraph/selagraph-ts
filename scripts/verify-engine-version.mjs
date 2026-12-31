// Assert that the built wasm reports the engine version pinned in package.json
// (`selagraphEngineVersion`), for both the Node and the browser entries. Run
// after scripts/build-wasm.sh, in CI and in the release workflow.

import { readFileSync } from "node:fs";

import { load } from "../src/index.mjs";
import { loadEngine } from "../src/browser.mjs";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const expected = pkg.selagraphEngineVersion;
if (!expected) {
  console.error("package.json does not pin selagraphEngineVersion");
  process.exit(1);
}

const engines = [
  ["selagraph", await load()],
  [
    "selagraph/browser",
    await loadEngine(readFileSync(new URL("../vendor/selagraph.wasm", import.meta.url))),
  ],
];

for (const [entry, engine] of engines) {
  const actual = engine.version();
  if (actual !== expected) {
    console.error(
      `the ${entry} wasm reports engine ${actual}, expected ${expected} ` +
        "(package.json selagraphEngineVersion)",
    );
    process.exit(1);
  }
}
console.log(
  `the built wasm reports engine ${expected}, matching selagraphEngineVersion (Node and browser entries)`,
);
