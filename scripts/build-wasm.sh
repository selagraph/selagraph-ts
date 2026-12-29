#!/usr/bin/env bash
# Build the wasm engine from selagraph-rs and vendor it.
#
#   SELAGRAPH_RS=../selagraph-rs scripts/build-wasm.sh    # a sibling checkout
#   SELAGRAPH_RS=.selagraph-rs   scripts/build-wasm.sh    # a CI checkout
#
# The wasm imports wasm-bindgen glue (getrandom's wasm_js backend brings
# wasm-bindgen into the module), so the build runs wasm-bindgen over the
# binary and vendors the generated ES module and the processed wasm:
#
#   vendor/selagraph.js       the ES module glue (initSync, default init)
#   vendor/selagraph_bg.wasm  the wasm the glue instantiates
set -euo pipefail

rs="${SELAGRAPH_RS:-../selagraph-rs}"
cargo build --manifest-path "$rs/Cargo.toml" -p selagraph-ffi \
  --target wasm32-unknown-unknown --release

# The wasm-bindgen CLI must match the wasm-bindgen crate the build linked.
version="$(awk '/^name = "wasm-bindgen"$/{getline; sub(/^version = "/, ""); sub(/"$/, ""); print; exit}' "$rs/Cargo.lock")"
if [ -z "$version" ]; then
  echo "could not read the wasm-bindgen version from $rs/Cargo.lock" >&2
  exit 1
fi
if ! command -v wasm-bindgen >/dev/null 2>&1 || ! wasm-bindgen --version | grep -q "wasm-bindgen $version\$"; then
  echo "installing wasm-bindgen-cli $version"
  cargo install wasm-bindgen-cli --version "$version" --locked
fi

mkdir -p vendor
wasm-bindgen --target web --out-dir vendor --out-name selagraph \
  "$rs/target/wasm32-unknown-unknown/release/selagraph.wasm"

# Record the checksum of the vendored wasm beside it, in the sha256sum
# format so `sha256sum -c selagraph_bg.wasm.sha256` verifies it.
if command -v sha256sum >/dev/null 2>&1; then
  ( cd vendor && sha256sum selagraph_bg.wasm > selagraph_bg.wasm.sha256 )
else
  ( cd vendor && shasum -a 256 selagraph_bg.wasm > selagraph_bg.wasm.sha256 )
fi
echo "vendored vendor/selagraph.js, vendor/selagraph_bg.wasm and vendor/selagraph_bg.wasm.sha256"
