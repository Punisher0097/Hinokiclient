// The receipt format and the transaction, run on a local copy of Solana with throwaway keys.
import assert from "node:assert/strict"; import { createHash, generateKeyPairSync, sign } from "node:crypto"; import { readFileSync } from "node:fs"; import { test } from "node:test";
import { FailedTransactionMetadata, LiteSVM } from "litesvm";
import { base58, build, find, fromCheck, isKey, isTx, MAX_TX, MEMO, NOTICE, open, parse, SYSTEM, target, unbase58, write, type Receipt } from "../lib/receipt.ts";
import { breakBit, rebuild, sha256 } from "../lib/checker.ts";
import { verifier } from "../lib/verifier.ts";
const hash = (b: Uint8Array | string) => createHash("sha256").update(b).digest(), PROOF = new Uint8Array(readFileSync(new URL("../public/verifier/key-switch-vector0.proof", import.meta.url)));
const good: Receipt = { kind: 0, proof: hash(PROOF).toString("hex"), verdict: "valid", verifier: verifier.commit, changed: null }, broken: Receipt = { ...good, verdict: "rejected", changed: 21000 };
const wallet = () => { const { publicKey, privateKey } = generateKeyPairSync("ed25519"), address = base58(publicKey.export({ format: "der", type: "spki" }).subarray(-32)); return { address, sign: (tx: Uint8Array) => { const out = tx.slice(); out.set(sign(null, tx.slice(65), privateKey), 1); return out; } }; };
const run = (svm: LiteSVM, tx: Uint8Array) => svm.sendTransaction({ messageBytes: tx.slice(65), signatures: { [open(tx).keys[0]]: tx.slice(1, 65) } } as never);

test("base58 goes both ways, zeros included", () => { for (const b of [new Uint8Array(32), Uint8Array.from([0, 0, 1, 255]), new Uint8Array(hash("x"))]) assert.deepEqual(unbase58(base58(b)), b); assert.ok(!isKey("0".repeat(43)) && !isKey("abc") && !isKey(null) && isKey(MEMO) && !isTx(MEMO)); });
test("the text has the fixed order, and reads back as the same receipt", () => {
  assert.equal(write(good), `hinoki-receipt v1 | key-switch | ${good.proof} | valid | ${verifier.commit} | browser check`);
  assert.equal(write({ ...broken, kind: 1 }), `hinoki-receipt v1 | payment-2x2 | ${good.proof} | rejected | ${verifier.commit} | browser check | 1 bit changed, byte 21000`);
  for (const kind of [0, 1] as const) for (const verdict of ["valid", "rejected"] as const) for (const changed of [null, 0, 1, 262143]) { const r = { ...good, kind, verdict, changed }; assert.deepEqual(parse(write(r)), r); }
  assert.equal(NOTICE, "This receipt records a check made in a browser. Solana did not verify the proof.");
});
test("broken and fake texts are not receipts", () => {
  const t = write(good), c = write(broken);
  for (const bad of ["", " ", t + " ", " " + t, t + "\n", "\ufeff" + t, t.toUpperCase(), t.replace("v1", "v2"), t.replace(" | valid", " | VALID"), t.replace(" | valid", " | verified on Solana"), t.replace("key-switch", "payment"), t.replace(/[0-9a-f]{64}/, "z".repeat(64)), t.replace(good.proof, good.proof.toUpperCase()), t.replace(good.proof, good.proof.slice(1)), t.replace(verifier.commit, verifier.commit.slice(0, 12)),
    t.replace("browser check", "checked by Hinoki Terminal"), t.replace(" | ", "|"), t + " | official", t + t, c.replace("1 bit", "2 bits"), c.replace("21000", "021000"), c.replace("21000", "-1"), c.replace("21000", "262144"), c.replace("21000", "1.5"), c.replace("byte 21000", "byte "), c + " | valid", t.split(" | ").reverse().join(" | "), t.replace("valid", "valid\u200b"), "<img src=x onerror=alert(1)>"]) assert.equal(parse(bad), null, bad);
});
test("no receipt without a finished check", () => {
  const c = { verdict: "VALID", kind: 0, sha256: good.proof, changed: null }; assert.deepEqual(fromCheck(c, verifier.commit), good); assert.deepEqual(fromCheck({ ...c, verdict: "INVALID", changed: 21000 }, verifier.commit), broken);
  for (const bad of [{ verdict: "UNSUPPORTED" }, { verdict: undefined }, { verdict: "valid" }, { kind: -1 }, { kind: 2 }, { sha256: "" }, { sha256: "0".repeat(63) }, { changed: -1 }, { changed: 0.5 }]) assert.equal(fromCheck({ ...c, ...bad }, verifier.commit), null, JSON.stringify(bad));
  assert.equal(fromCheck(c, "main"), null); for (const bad of [{ kind: 5 }, { verdict: "maybe" }, { changed: NaN }, { proof: good.proof + "\n" }]) assert.throws(() => write({ ...good, ...bad } as never));
});
test("a changed test proof can be rebuilt from its receipt, byte for byte", async () => {
  const b = breakBit(PROOF, 21000, 5), want = await sha256(b.proof); let bits = 0; for (let n = b.from ^ b.to; n; n >>= 1) bits += n & 1; assert.equal(bits, 1);
  const r = await rebuild(PROOF, want, 21000); assert.deepEqual(r!.proof, b.proof); assert.deepEqual(r!.change, { at: 21000, from: b.from, to: b.to });
  assert.equal(await rebuild(PROOF, want, 21001), null); assert.equal(await rebuild(PROOF, want, null), null); assert.equal(await rebuild(PROOF, want, 9e5), null); assert.deepEqual((await rebuild(PROOF, good.proof, null))!.proof, PROOF);
});
test("Solana accepts the signed transaction and moves nothing but the fee", () => {
  const w = wallet(), svm = new LiteSVM(); svm.airdrop(w.address as never, 1_000_000_000n as never);
  const raw = build(w.address, svm.latestBlockhash(), write({ ...broken, kind: 1, changed: 262143 })); assert.ok(raw.length < MAX_TX); const plain = open(raw); assert.equal(plain.signed, false); assert.deepEqual(plain.instructions.map((i) => i.program), [MEMO]); assert.deepEqual(plain.keys, [w.address, MEMO]);
  const tx = w.sign(raw), m = open(tx); assert.ok(m.signed); assert.deepEqual(find(m), { wallet: w.address, receipt: { ...broken, kind: 1, changed: 262143 } });
  const r = run(svm, tx); assert.ok(!(r instanceof FailedTransactionMetadata), String(r)); assert.equal(Number(svm.getBalance(w.address as never)), 1_000_000_000 - 5000);
  const forged = tx.slice(); forged[5] ^= 1; svm.expireBlockhash(); assert.ok(run(svm, forged) instanceof FailedTransactionMetadata);
});
test("damaged and foreign transactions are refused", () => {
  const w = wallet(), tx = w.sign(build(w.address, base58(new Uint8Array(hash("b"))), write(good)));
  for (const bad of [new Uint8Array(), tx.slice(0, -1), Uint8Array.from([...tx, 0]), tx.slice(1)]) assert.throws(() => open(bad));
  const m = open(tx), memo = m.instructions[0], none = (instructions: typeof m.instructions, more = {}) => assert.equal(find({ ...m, ...more, instructions }), null);
  none([]); none([{ ...memo, accounts: [] }]); none([{ ...memo, accounts: [1] }]); none([{ ...memo, accounts: [0, 0] }]); // nobody signed, or not clear who
  none([memo, memo]); none([{ ...memo, program: SYSTEM }]); none([{ ...memo, data: Uint8Array.from([0xff, 0xfe]) }]); none([{ ...memo, data: Uint8Array.from([0xef, 0xbb, 0xbf, ...memo.data]) }]); none([memo], { signers: 0 });
  assert.ok(find({ ...m, instructions: [{ program: "ComputeBudget111111111111111111111111111111", accounts: [], data: Uint8Array.from([3, 1, 0, 0, 0, 0, 0, 0, 0]) }, memo] })); // a wallet may add a fee setting
});
test("links, signatures and addresses are told apart", () => {
  const tx = base58(new Uint8Array(64).fill(9)), w = wallet().address;
  for (const t of [tx, `  ${tx}\n`, `https://solscan.io/tx/${tx}?cluster=devnet`, `https://explorer.solana.com/tx/${tx}?cluster=devnet`, `https://www.hinokiterminal.fun/receipts?tx=${tx}`]) assert.deepEqual(target(t), { tx }, t);
  for (const t of [w, ` ${w} `, `https://solscan.io/account/${w}?cluster=devnet`]) assert.deepEqual(target(t), { wallet: w }, t);
  for (const t of ["", "hello", "https://solscan.io/", tx.slice(0, 60), "x".repeat(700), `${w} ${w.slice(1)}`]) assert.equal(target(t), null, t);
});
