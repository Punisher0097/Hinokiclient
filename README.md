# Hinoki Terminal

Quantum-safe proofs for Zcash, checked by you. Hinoki is a candidate for quantum-safe proofs in Zcash, and this site runs its original verifier in your browser. The tools for ZEC (swap, trade, launch) support that.

Status: public since 30 December 2026 on https://www.hinokiterminal.fun. Test versions stay behind a login. The label of every part is in `lib/features.ts` and shown on `/status`.

| Page | What it does | Runs on |
| --- | --- | --- |
| Check | Proofs and addresses, all in the browser | The original Hinoki verifier |
| Hinoki | How it works, in a few words | |
| Swap | Bitcoin, Ethereum, Solana and more to native ZEC and back, with the Quantum Privacy Guard | NEAR Intents 1Click, mainnet |
| Trade, ZEC coins | ZEC on Solana, and coins of others with a ZEC pool | Jupiter, mainnet |
| Launch | A coin on pump.fun with a ZEC or SOL pair, claim of creator fees | pump.fun, mainnet |
| Bridge | Native ZEC to ZEC on Solana and back, after asking the bridge's own contract about the token | NEAR Intents 1Click, mainnet |
| Network | Pools, futures and ZEC on Solana, only to read | |
| Zcash Twin | A note on Zcash that names a coin on Solana | Zcash testnet only |
| OTC | A fixed trade between two wallets | The Solana Foundation's trade program, devnet only |

Independent project. Not affiliated with Zcash or Zakura.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Local site |
| `npm test` | Verifier, addresses, prices, orders, and OTC against the real devnet program in memory |
| `TLS_DIR=<folder> node --experimental-strip-types tests/<name>.e2e.mjs` | One part in a real browser over HTTPS: `site`, `hero`, `check`, `swap`, `trade`, `launch`, `otc`, `receipt`. The folder holds a throwaway `key.pem` and `cert.pem`. Run `npm run build` first. No test sends real money |
| `node --experimental-strip-types scripts/devnet.ts` | One receipt on the real devnet, with a throwaway key, and back again. Its wallet needs free test SOL from https://faucet.solana.com, `KEY_FILE` keeps the key outside the repository |
| `node scripts/art.mjs` | Draws the sharing picture again |
| `npm run typecheck`, `npm run build` | Types and production build |
| `npm run build:verifier` | Rebuilds the verifier. The hash must match `lib/verifier.ts` |
| `npm run check` | What is still missing before launch |

## Where things are

- `site.config.ts`: name, links, texts, state
- `lib/intents.ts`: the swap route. `lib/jupiter.ts`: trades. `lib/pump.ts`: launches. `lib/otc.ts`: OTC. `lib/bridge.ts`: who issues ZEC on Solana
- `lib/rpc.ts`, `lib/send.ts`: every Solana transaction is run without sending first, signed in the user's wallet, compared, then sent
- `lib/device.ts`: what stays in this browser
- `.env.example`: every key by name, with where to get it
- `lib/chains.ts`: addresses of other chains. `lib/coins.ts`: the list of coins. `lib/garden.ts`, `ui/coins/tree.ts`: the coins as blossoms on a branch, one petal for each check. `lib/twin.ts`, `tools/twin/`: Zcash Twin
- `lib/verifier.ts`: pinned commit and file hash
- `lib/receipt.ts`: the text and the transaction of a receipt. `lib/receipts.ts`: reads receipts from devnet, server only. `ONCHAIN.md`: what a full check on Solana would need
- `lib/nu9.ts`: what NU9 Watch reads
- `lib/look.ts`: colours, type, radius
- `ui/Flower.tsx`: the logo as the answer of a check
- `art/`: the owner's banner and logo
- `SOURCES.md`: library parts, fonts and their licenses
- `verifier/`: thin bindings around the original code, with the original licenses in `verifier/LICENSES/`
- `vectors/`: `key-switch-vector0` is the official test proof. `payment-2x2` is our own test proof
- `FEASIBILITY.md`, `feasibility/`: measurements and how to repeat them

## Credit

The verifier is built from [zakura-core/common](https://github.com/zakura-core/common), MIT or Apache-2.0, by its authors.
We did not write any of the cryptography.

## Byte board, NU9 tracker and launch cards

- `/byte`: flip one bit of the official test proof. Rules in `lib/byte.ts`, the server's own check in `lib/oracle.ts`, the board in `lib/board.ts`, the tables in `lib/db.ts`.
- `/byte/[id]`: one result with its picture (`lib/cards.tsx`). Without a login the address is byte and bit, like `/byte/27314-5`.
- `/admin`: replies from X, hiding, CSV and the weekly picture. Needs `ADMIN_PASSWORD`.
- `/nu9`: status and the steps to NU9 in `nu9.config.ts` (set `done` when a step is done), weekly notes in `content/nu9`. Copy `_template.md`. A point without a title or a source stops the build. The five newest points hang on the pinboard of the start page.
- `/launched`: coins that were built here and exist on Solana.
- Tests with a real Postgres: `TEST_DATABASE_URL=postgres://… npm test` and `tests/byte.e2e.mjs`. The database is emptied, so its name has to contain "test".
