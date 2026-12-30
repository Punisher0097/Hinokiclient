#!/usr/bin/env bash
# Builds the pinned verifier the same way on every machine. Rust 1.97.1 comes from rust-toolchain.toml.
# Usage: scripts/build-verifier.sh [output.wasm] [cargo features]
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd); out=$(realpath -m "${1:-$root/public/verifier/verifier.wasm}"); cd "$root/verifier"
cargo_home=${CARGO_HOME:-$HOME/.cargo}; target=${CARGO_TARGET_DIR:-$root/verifier/target}
sysroot=$(rustc --print sysroot)
export RUSTFLAGS="--remap-path-prefix=$cargo_home=/cargo --remap-path-prefix=$root=/src --remap-path-prefix=$sysroot=/rust"
cargo build --locked --release --target wasm32-wasip1 ${2:+--features "$2"}
cp "$target/wasm32-wasip1/release/hinoki_client_verifier.wasm" "$out"; chmod 644 "$out"
sha256sum "$out"
