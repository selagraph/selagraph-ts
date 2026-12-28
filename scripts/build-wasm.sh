#!/usr/bin/env bash
# Build the wasm engine from selagraph-rs and vendor it.
#
#   SELAGRAPH_RS=../selagraph-rs scripts/build-wasm.sh    # a sibling checkout
#   SELAGRAPH_RS=.selagraph-rs   scripts/build-wasm.sh    # a CI checkout
set -euo pipefail

rs="${SELAGRAPH_RS:-../selagraph-rs}"
cargo build --manifest-path "$rs/Cargo.toml" -p selagraph-ffi \
  --target wasm32-unknown-unknown --release
mkdir -p vendor
cp "$rs/target/wasm32-unknown-unknown/release/selagraph.wasm" vendor/selagraph.wasm
echo "vendored vendor/selagraph.wasm"
