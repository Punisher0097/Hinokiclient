// The receipt format and the transaction, run on a local copy of Solana with throwaway keys.
import assert from "node:assert/strict"; import { createHash, generateKeyPairSync, sign } from "node:crypto"; import { readFileSync } from "node:fs"; import { test } from "node:test";
import { FailedTransactionMetadata, LiteSVM } from "litesvm";
import { base58, build, find, isKey, KNOWN, known, LIST, open, parse, unbase58, write, MAX_TX } from "../lib/receipt.ts";
import { verifier } from "../lib/verifier.ts";
const hash = (b: Uint8Array | string) => createHash("sha256").update(b).digest();
const good = { verdict: "VALID" as const, kind: 0, proof: KNOWN[0].proof, publicData: KNOWN[0].publicData, verifier: verifier.sha256 };
const wallet = () => { const { publicKey, privateKey } = generateKeyPairSync("ed25519"), address = base58(publicKey.export({ format: "der", type: "spki" }).subarray(-32)); return { address, sign: (tx: Uint8Array) => { const out = tx.slice(); out.set(sign(null, tx.slice(65), privateKey), 1); return out; } }; };

test("base58 goes both ways, zeros included", () => { for (const b of [new Uint8Array(32), Uint8Array.from([0, 0, 1, 255]), new Uint8Array(hash("x"))]) assert.deepEqual(unbase58(base58(b)), b); assert.equal(base58(new Uint8Array(hash("hinoki-client receipts v1"))), LIST); assert.ok(!isKey("0".repeat(43)) && !isKey("abc") && !isKey(null) && isKey(LIST)); });
test("the known proofs are the shipped files", () => { for (const [i, id] of ["key-switch-vector0", "payment-2x2"].entries()) { const f = (e: string) => hash(readFileSync(new URL(`../public/verifier/${id}.${e}`, import.meta.url))).toString("hex"); assert.equal(KNOWN[i].proof, f("proof")); assert.equal(KNOWN[i].publicData, f("public")); } });
test("only the exact text is a receipt", () => {
  const t = write(good); assert.deepEqual(parse(t), good); assert.equal(known(good)?.name, "Official test proof"); assert.equal(known({ ...good, verifier: "0".repeat(64) }), undefined);
  for (const bad of ["", t + " ", " " + t, t + "\n", t.toLowerCase(), t.replace("VALID", "MAYBE"), t.replace("type 0", "type 7"), t.replace(/[0-9a-f]{64}/, "zz"), t.replace("not by", "by")]) assert.equal(parse(bad), null, bad);
});
test("Solana accepts the signed transaction and moves nothing but the fee", () => {
  const w = wallet(), svm = new LiteSVM(); svm.airdrop(w.address as never, 1_000_000_000n as never);
  const raw = build(w.address, svm.latestBlockhash(), write({ ...good, verdict: "INVALID" })); assert.ok(raw.length < MAX_TX); assert.equal(open(raw).signed, false);
  const tx = w.sign(raw), m = open(tx); assert.ok(m.signed); assert.deepEqual(find(m), { wallet: w.address, receipt: { ...good, verdict: "INVALID" } });
  const r = run(svm, tx); assert.ok(!(r instanceof FailedTransactionMetadata), String(r)); assert.equal(Number(svm.getBalance(w.address as never)), 1_000_000_000 - 5000);
  const forged = tx.slice(); forged[5] ^= 1; svm.expireBlockhash(); assert.ok(run(svm, forged) instanceof FailedTransactionMetadata);
});
test("damaged and foreign transactions are refused", () => {
  const w = wallet(), tx = w.sign(build(w.address, base58(new Uint8Array(hash("b"))), write(good)));
  for (const bad of [new Uint8Array(), tx.slice(0, -1), Uint8Array.from([...tx, 0]), tx.slice(1)]) assert.throws(() => open(bad));
  const m = open(tx), memo = m.instructions[1];
  assert.equal(find({ ...m, keys: m.keys.map((k) => k === LIST ? w.address : k) }), null);                                    // not on our list
  assert.equal(find({ ...m, instructions: [{ ...memo, accounts: [] }] }), null); assert.equal(find({ ...m, instructions: [{ ...memo, accounts: [1] }] }), null); // nobody signed
  assert.equal(find({ ...m, instructions: [memo, memo] }), null); assert.equal(find({ ...m, instructions: [{ ...memo, program: LIST }] }), null);
});
function run(svm: LiteSVM, tx: Uint8Array) { return svm.sendTransaction({ messageBytes: tx.slice(65), signatures: { [open(tx).keys[0]]: tx.slice(1, 65) } } as never); }
