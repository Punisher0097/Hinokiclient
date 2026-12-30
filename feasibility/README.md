# Hinoki feasibility test

Real measurements for `../FEASIBILITY.md`. Not a website. Verifier code: `zakura-core/common` at
`18b3a519bfa398097485f03e39470a23138e93bd`, MIT or Apache-2.0 (see `../verifier/LICENSES/`), by the Zakura and Hinoki authors.

| Path | What it is |
| --- | --- |
| `../verifier/` | Thin bindings: `load_key`, `verify`, `verify_with_flipped_bit`. No cryptography of its own |
| `../scripts/build-verifier.sh` | Reproducible build. Prints the SHA-256 |
| `../vectors/` | `key-switch-vector0.*`: official test proof and vector. `payment-2x2.*`: our own test proof. The `.witness` file is upstream's public test key, not a real wallet |
| `web/` | Test page and web worker |
| `serve.mjs` | HTTPS server. `TLS_DIR` holds `key.pem` and `cert.pem`, outside the repository |
| `run-chrome.mjs`, `run-webkit.mjs` | Run the page in Chromium and WebKitGTK |
| `../tests/verifier.test.mjs` | Damaged and hostile inputs |
| `count-operations.mjs`, `solana-cost/` | Operation counts and compute units |

`count-operations.mjs` needs a scratch build of the verifier with counters added to the upstream functions
`compress_block`, `carryless_portable`, `reduce_folded` and the Pallas multiply and square. That patched copy is
never shipped.

`web/prover-test.wasm` is not committed. Build it with `scripts/build-verifier.sh feasibility/web/prover-test.wasm prove-test`.
