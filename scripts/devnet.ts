// node --experimental-strip-types scripts/devnet.ts : sends one receipt to the real Solana devnet and reads it back.
// It uses a throwaway key and a separate test list, so nothing shows up on the site.
import { createHash, generateKeyPairSync, sign, createPrivateKey, createPublicKey } from "node:crypto"; import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { base58, build, DEVNET, find, KNOWN, open, unbase58, write } from "../lib/receipt.ts"; import { verifier } from "../lib/verifier.ts";
const url = process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com", keep = process.env.KEY_FILE; // a file outside the repository, to use the same test wallet again
const rpc = async (method: string, params: unknown[] = []) => { const r = await (await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json(); if (r.error) throw new Error(`${method}: ${r.error.message}`); return r.result; };
if ((await rpc("getGenesisHash")) !== DEVNET.genesis) throw new Error("This is not devnet");
if (keep && !existsSync(keep)) writeFileSync(keep, generateKeyPairSync("ed25519").privateKey.export({ format: "pem", type: "pkcs8" }), { mode: 0o600 });
const key = keep ? createPrivateKey(readFileSync(keep)) : generateKeyPairSync("ed25519").privateKey, wallet = base58(createPublicKey(key).export({ format: "der", type: "spki" }).subarray(-32));
const list = base58(createHash("sha256").update("hinoki-client receipts test").digest()), wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
console.log("wallet", wallet);
if (!(await rpc("getBalance", [wallet])).value) { await rpc("requestAirdrop", [wallet, 100_000_000]); for (let i = 0; i < 20 && !(await rpc("getBalance", [wallet])).value; i++) await wait(1500); }
const { value } = await rpc("getLatestBlockhash", [{ commitment: "confirmed" }]), tx = build(wallet, value.blockhash, write({ verdict: "VALID", kind: 0, proof: KNOWN[0].proof, publicData: KNOWN[0].publicData, verifier: verifier.sha256 }), list);
tx.set(sign(null, tx.slice(65), key), 1);
const signature = await rpc("sendTransaction", [Buffer.from(tx).toString("base64"), { encoding: "base64", preflightCommitment: "confirmed" }]); if (signature !== open(tx).signature) throw new Error("Other signature");
let t; for (let i = 0; i < 20 && !t; i++) { await wait(1500); t = await rpc("getTransaction", [signature, { encoding: "json", commitment: "confirmed", maxSupportedTransactionVersion: 0 }]); }
if (!t || t.meta.err) throw new Error("Not confirmed");
const m = t.transaction.message, hit = find({ signers: m.header.numRequiredSignatures, keys: m.accountKeys, instructions: m.instructions.map((i: { programIdIndex: number; accounts: number[]; data: string }) => ({ program: m.accountKeys[i.programIdIndex], accounts: i.accounts, data: unbase58(i.data) })) }, list);
if (hit?.wallet !== wallet) throw new Error("Receipt not found");
console.log("confirmed", signature, "fee", t.meta.fee, "compute units", t.meta.computeUnitsConsumed, "on the list", (await rpc("getSignaturesForAddress", [list, { limit: 5, commitment: "confirmed" }])).some((s: { signature: string }) => s.signature === signature));
