# What a full check on Solana would need

Measured on 30 December 2026. Research only. The site does not offer this and does not promise it.

**Short answer: it is not possible today.** One key switch proof would need about 4.8 billion compute units, one payment
proof about 30 billion. One transaction may use 1.4 million. The receipts of this site only store a text. Solana does not
verify the proof.

## 1. Bringing the proof to Solana

Proof and public data have to be written into an account first. Nothing here is hard, it only takes many transactions.

| | Key switch | Payment, 2 inputs and 2 outputs |
| --- | ---: | ---: |
| Proof and public data | 55,446 bytes | 68,398 bytes |
| Transactions of 1,232 bytes, 1,020 bytes of proof in each | 55 | 68 |
| Transactions of 4,096 bytes, 3,880 bytes of proof in each | 15 | 18 |
| Rent deposit, returned when the account is closed | 0.1431 SOL | 0.1765 SOL |

- 1,232 bytes: we built and signed real transactions with one signer, one account and one program, and filled them up.
- 4,096 bytes: calculated from [SIMD-0385](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0385-transaction-v1.md).
  This format is in use: in four mainnet blocks we found 187 to 261 such transactions each, up to 4,075 bytes.
- Rent: `getMinimumBalanceForRentExemption` on mainnet, for the bytes above.

## 2. Checking it

We counted the core operations of one real check ([FEASIBILITY.md](FEASIBILITY.md), part D) and measured each operation in
Solana's virtual machine (LiteSVM 1.6.6, `feasibility/solana-cost`). SBPF is the format of a Solana program.

| Operation | Units each, SBPF v3 | Key switch, count | Payment, count |
| --- | ---: | ---: | ---: |
| 64x64-bit carryless product | 910.2 | 5,135,641 | 31,704,091 |
| BLAKE2s, one 64-byte block | 3,954.0 | 11,796 | 64,320 |
| fp64 reduction with its two products | 187.9 | 181,038 | 1,451,542 |
| Pallas field product | 1,678.6 | 20,117 | 362,374 |
| **Total** | | **4.79 billion** | **29.99 billion** |

Against the limits in Agave at commit `3e2d2a39374b71f33cffdc3f4217edda50b5e43a`:

| Limit | Value | Key switch | Payment |
| --- | ---: | ---: | ---: |
| [One transaction](https://github.com/anza-xyz/agave/blob/3e2d2a39374b71f33cffdc3f4217edda50b5e43a/program-runtime/src/execution_budget.rs) | 1,400,000 units | 3,421 times too much | 21,424 times too much |
| [One writable account in one block](https://github.com/anza-xyz/agave/blob/3e2d2a39374b71f33cffdc3f4217edda50b5e43a/cost-model/src/block_cost_limits.rs) | 24,000,000 units | 200 full blocks | 1,250 full blocks |
| One whole block | 60,000,000 units | 80 full blocks | 500 full blocks |
| Memory of a program | 256 KB heap | 23.8 MB in the browser | 147.3 MB in the browser |
| Base fees, 5,000 lamports for each transaction | | 0.017 SOL | 0.107 SOL |

These are **lower bounds**. They leave out memory access, control flow, saving the state between transactions, the setup of
the verifying key, and priority fees. The verifier would also have to be written again to fit into 256 KB.

## 3. What would change this

| Idea | Effect we measured |
| --- | --- |
| A cheaper program format | In SBPF v2 a carryless product costs 226.3 units instead of 910.2, and the whole key switch check about 1.2 billion. But mainnet and devnet no longer accept new v0, v1 or v2 programs (SIMD-0500, active). In v3 the price is that of v0 |
| A native instruction for carryless products | They are 98% of the key switch and 96% of the payment. Even if they cost nothing, 114 million and 1,135 million units would be left, 81.7 and 811 full transactions. We know of no such instruction |
| A small proof about the check | A second proof system could prove "the verifier said valid" in a size that Solana can check. Nobody has built this for Hinoki as far as we know, and we did not measure it. The usual small proofs use elliptic curves, so the result would no longer be quantum-safe |

So the honest path today is what the site does: check in the browser, and leave a receipt that says so.

## 4. The receipt, for comparison

Dry run on the real devnet: 335 to 368 bytes, 72,834 to 84,421 compute units, 5,000 lamports. It says nothing about the proof
except what its signer claims.

## Run it again

```
cd feasibility/solana-cost
cargo-build-sbf --arch v3 --sbf-out-dir /tmp/out -- --ignore-rust-version     # platform-tools v1.57
cd ../.. && node feasibility/solana-cost/run.mjs /tmp/out/hinoki_solana_cost.so
```

The counts are those of 29 December, for the pinned verifier `18b3a519bfa398097485f03e39470a23138e93bd`. We did not count them again.
