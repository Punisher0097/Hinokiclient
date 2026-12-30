# Project rules

- Hinoki and the quantum-safe proofs of Zcash come first, in the menu, on the start page and in every text. Swap, Trade, Coins and Launch are tools in the background.
- Never write cryptography, and never show a result that the original verifier did not return. A crash or time limit is "could not check".
- Pin the verifier to one commit. After a change, update `lib/verifier.ts`; `npm test` compares it with the file.
- Keys only in `.env.local`. Never in the browser, in logs or in git.
- Ask the owner before mainnet, spending money, launching a coin, a public deployment, connecting the domain, or posting.
- Every number is measured by us or linked to its source. No invented activity. Empty lists stay empty.
- Never claim "official", "audited", "first", "secure" or "verified on Solana" for this project without proof.
- "CA soon" until a real address exists.
- Say "quantum-safe proofs". Never "quantum-safe ZEC" or "quantum-safe coin": note encryption in Zcash still uses elliptic curves.
- Never ask for, accept or generate a seed phrase, a private key or a viewing key. We never hold funds. The one exception is the throwaway key of an OTC offer, which can only settle or cancel that offer. For the Zcash Twin there is one wallet on the Zcash testnet, only for `scripts/twin.mjs`, with test coins and its key in `.env.local`. A mainnet wallet needs the owner's yes first.
- Every part is labelled LIVE, DEVNET, TESTNET or NOT AVAILABLE YET in `lib/features.ts`. OTC stays on devnet until the owner decides otherwise.
- Every transaction is simulated before signing, and compared with what was shown after signing.
- Read the current docs of NEAR Intents, Jupiter and pump.fun before changing their calls. Do not guess fields.
- Byte board: the server runs the verifier again before it saves, and one signature counts once. No prizes, payouts or token rewards. Never store an internet address, only its salted hash for seven days.
- NU9: change only `nu9.config.ts` and the files in `content/nu9`. A note stays `draft` until the owner approves it.
- The list of launched coins holds only coins that exist on Solana. Never ask people to buy or trade.
