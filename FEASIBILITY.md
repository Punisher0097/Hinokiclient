# Phase 1: feasibility

Measured on 29 December 2026. Status: **approved, Phase 2 started.**

## Result

**B works.** The original Hinoki verifier runs in a real web page, inside a web worker, over HTTPS. It accepts valid
proofs and rejects every changed one, for the official key switch test proof and for a payment proof.

Still open: Safari itself and Android on real devices, and the time of a payment check on an iPhone.

## Sources

| Source | Commit | License |
| --- | --- | --- |
| [zakura-core/common](https://github.com/zakura-core/common), `crates/hinoki` 0.6.0 and `crates/orchard` 8.0.0-alpha.10 | `18b3a519bfa398097485f03e39470a23138e93bd` | MIT or Apache-2.0 |
| [zcash/pqzcash](https://github.com/zcash/pqzcash), design book and [Hinoki page](https://zcash.github.io/pqzcash/proof-systems/hinoki.html) | `cdf72259bf3d411254b7308fbd07bd482d4a95a5` | MIT or Apache-2.0 |
| [zcash/zips](https://github.com/zcash/zips), for NU9 | `934eae26fd12e7524876c598a440f29b81f25bd1` | see repository |

### Three facts the site must respect

1. **NU9 is a plan, not a decision.** The design book says: "No decision has been taken on whether to adopt any part of
   the designs described here", and calls Hinoki one of three leading candidates. At the commit above, the ZIP
   repository's `zips` folder has no NU9 deployment ZIP. So there is no official activation height and no countdown.
2. **The security analysis is not finished.** The source calls itself experimental and says a complete soundness and
   zero-knowledge analysis is still needed.
3. **The proof format can still change.** Several domain values are marked "not assigned yet". A change breaks today's
   key and proofs, so the site must show the pinned commit.

### Press numbers

| Claim | What we found |
| --- | --- |
| About 68 KiB per payment proof | The authors report 68.1 **kB** (1,000 bytes) for a 2x2 payment. Ours is 68,196 bytes, or 66.6 KiB |
| 529 ms proving, 42 ms verification, iPhone 16e | **Not found** in the two repositories. The authors' own benchmark is an M3 Pro with 12 workers: 303.4 ms and 38.6 ms ([source](https://github.com/zcash/pqzcash/blob/cdf72259bf3d411254b7308fbd07bd482d4a95a5/book/src/proof-systems/hinoki/protocol/performance.md)). Do not use the iPhone numbers |

## A. Does the original verifier build and pass its own tests?

**Yes.** Unchanged upstream code, Rust 1.97.1.

| Suite | Result |
| --- | --- |
| All of `zakura-hinoki` | 317 unit tests and 1 integration test passed, 1 ignored by upstream |
| `zakura-orchard`, tests matching `pq_shielded` | 170 passed, 0 failed, 1 ignored by upstream |
| `zakura-orchard`, `tests/join_split.rs` | 2 passed, including a full payment |

We did not run the rest of the workspace.

## B. Does it verify a real proof in the browser?

**Yes.** Built for `wasm32-wasip1` with a six-function WASI shim in `feasibility/web/worker.js`. No threads.

Times are the median of 5 to 7 checks in a 4-core cloud server (Intel Xeon, 2.3 GHz), with no other test jobs running.

| | Key switch, **official test proof** | 2x2 payment, **our own test proof** |
| --- | ---: | ---: |
| Proof size | 55,350 bytes | 68,196 bytes |
| Key setup, Chromium 159 | 206 ms | 629 ms |
| **Verify, Chromium 159** | **265 ms** | **1,743 ms** |
| Key setup, WebKitGTK 2.52.6 | 355 ms | 1,006 ms |
| **Verify, WebKitGTK 2.52.6** | **337 ms** | **1,699 ms** |
| WebAssembly memory | 23.8 MB | 147.3 MB |
| Valid proof accepted | every run | every run |
| One changed bit rejected, Chromium | 32 of 32 | 32 of 32 |
| Wrong message rejected | yes | yes |

- Timing varies between runs. Under load we saw up to about 0.6 s and 3.7 s for one check.
- One bit changed in WebKitGTK: 8 of 8 rejected for each proof.
- Module: 4,453,648 bytes, 1,584,753 bytes with gzip. It is larger than the earlier 3.8 MB because it also holds the payment verifier.
- SHA-256: `63c38ac0a4961cf02f5adde96a05ea6230c7a5661215caffff1292e7594d887e`. Two builds in different folders gave the same hash.
- The key switch numbers match the earlier test.

### Browsers and phones

| Device | Status |
| --- | --- |
| Chrome engine, desktop | Measured, in Chromium |
| Safari engine, desktop | Measured in WebKitGTK. Same engine family, **not Safari** |
| Safari on a Mac | **Open**, needs a real device |
| iPhone, in the Claude app | Measured by the owner on 29 December 2026, see below. Same engine as Safari, **not Safari itself**. Exact model not known |

Results from that iPhone (iOS system web view, 4 cores reported):

| Test | Key switch | 2x2 payment |
| --- | --- | --- |
| Check: key setup | 306 ms | No figures yet |
| Check: median, slowest | 236 ms, 462 ms | No figures yet |
| Check: valid accepted, changed rejected | 5/5, 8/8 | No figures yet |
| Make a proof: key setup | 228 ms | 865 ms |
| Make a proof: time | 1.4 s | 15.4 s |
| Make a proof: accepted by the verifier | Yes | Yes |
| Make a proof: memory of the module | 37.1 MB | 205.6 MB |

Making a payment proof needs more memory than checking one (205.6 against 147.3 MB) and worked.
| Android | **Open**, needs a real device |

A phone-sized window in desktop Chromium also passed. That tests the layout, not phone speed.

### Payment proof

It works, so "coming next" is not needed. We made this proof with the original prover through its public interface,
using made-up notes. It must be labelled "test proof made by us", not "official". Upstream also stores an official
JoinSplit proof, but for an older statement than the payment. Upstream's own test accepts it.

The verifier only checks the proof. It does not check that the payment is on the Zcash chain, that its notes exist
there, or that they were not already spent. The site must say so.

### Progress steps for the ring animation

`verify` returns only yes or no. It reports **no steps**, and does not say where a check failed. By your rule the
animation may show only start and result, and INVALID cannot point to the failing ring. Real steps would need a patched
copy of the verifier.

## C. Can the browser create a proof?

**Yes, but payments are slow.** One run each in Chromium, with other jobs running.

| | Key setup | Proving | Memory |
| --- | ---: | ---: | ---: |
| Key switch | 476 ms | 2.1 s | 37.1 MB |
| 2x2 payment | 1,183 ms | 25.7 s | 205.6 MB |

Recommendation: ship stored test proofs. Proving needs a spending key, and the site must never ask for one. The proving
code is a separate file and is not in the verifier module.

## D. What would full verification on Solana cost?

Newer numbers, with the limits of today and all program formats: [ONCHAIN.md](ONCHAIN.md).

**It is far out of reach today.** We counted the core operations of one real verification, then measured each one in
Solana's virtual machine (LiteSVM 1.6.6).

| Operation | Compute units each | Key switch count | Payment count |
| --- | ---: | ---: | ---: |
| 64x64-bit carryless product | 960.2 | 5,135,641 | 31,704,091 |
| BLAKE2s, one 64-byte block | 3,995.0 | 11,796 | 64,320 |
| fp64 reduction with its products | 196.9 | 181,038 | 1,451,542 |
| Pallas field product | 1,739.2 | 20,117 | 362,374 |
| **Total compute units** | | **about 5.0 billion** | **about 31.6 billion** |

| | Key switch | Payment |
| --- | ---: | ---: |
| Transactions at the 1,400,000 unit limit | about 3,600 | about 22,600 |
| Base fees at 5,000 lamports each | about 0.018 SOL | about 0.113 SOL |
| Upload, classic 1,232-byte transactions | 55 | 67 |
| Upload, new 4,096-byte transactions | 15 | 18 |
| Rent deposit for the proof, mainnet RPC today | 0.1429 SOL | 0.1759 SOL |

- This is an estimate and closer to a lower bound. It leaves out memory access, control flow, splitting the work and priority fees.
- Key setup is not included. It would need its own on-chain solution.
- The verifier used 24 to 147 MB of memory in the browser. A Solana program gets at most 256 KB of heap, so it would have to be redesigned.
- About 96% of the cost is carryless products. A native Solana instruction for them would help most. We know of none.
- The rent deposit comes back when the account is closed.
- Limits: [compute and heap](https://github.com/anza-xyz/agave/blob/master/program-runtime/src/execution_budget.rs). The 4,096-byte size is [reported as active](https://alphawire.xyz/news/solana/solana-transaction-v1-4096-byte-mainnet/); we did not test it on chain.

A receipt that only records a browser check is small and does not have this problem.

## E. What test vectors exist, and is a changed proof always rejected?

| Vector | Origin |
| --- | --- |
| Key switch proof and three commitment vectors | Official, in the pinned repository |
| Stored JoinSplit proof (older statement) | Official, in the pinned repository |
| Five proofs in `crates/hinoki/src/proof/tests` | Official, small test circuits |
| 2x2 payment proof | Made by us with the original prover |

Every changed proof we tried was rejected: 64 with one changed bit in the main Chromium run, and 80 with one changed
byte at random places. Also rejected: empty, shortened, extended, all-zero, random, and the wrong proof type. Too-large
files and malformed public inputs return their own error codes. A time limit and a broken module both end in "could not
check", never in VALID.

## Decisions

1. The owner approved continuing on 29 December 2026. Real devices are still untested.
2. Ring animation: only start and result, with the untouched verifier. This follows our recommendation and can still be changed.
