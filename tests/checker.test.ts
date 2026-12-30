import assert from "node:assert/strict"; import { test } from "node:test";
import { breakBit, Checker, CouldNotCheck, kindOf, read } from "../lib/checker.ts";
test("only the verifier's own answers become a result", () => {
  assert.equal(read(1, 5).verdict, "VALID"); assert.equal(read(0, 5).verdict, "INVALID"); assert.equal(read(-3, 5).verdict, "UNSUPPORTED");
  for (const code of [-1, -2, -4, -5, 2, 255, NaN, undefined, null, true, "1"]) assert.throws(() => read(code, 5), CouldNotCheck, String(code));
});
test("one bit is changed, never more, and the original stays as it was", () => {
  const proof = new Uint8Array([0, 127, 255]);
  for (let at = 0; at < 3; at++) for (let bit = 0; bit < 8; bit++) { const c = breakBit(proof, at, bit); assert.equal(c.to ^ c.from, 1 << bit); assert.equal(c.proof.filter((b, i) => b !== proof[i]).length, 1); }
  assert.deepEqual([...proof], [0, 127, 255]); for (const at of [-1, 3, 0.5, NaN]) assert.throws(() => breakBit(proof, at), RangeError); assert.throws(() => breakBit(proof, 0, 8), RangeError);
});
test("unknown, empty and huge files never reach the verifier", async () => {
  const c = new Checker(), of = (publicInput: number, proof: number) => c.check({ publicInput: new Uint8Array(publicInput), proof: new Uint8Array(proof) });
  assert.equal((await of(97, 10)).verdict, "UNSUPPORTED"); assert.equal(kindOf(new Uint8Array(0)), undefined);
  await assert.rejects(of(96, 0), CouldNotCheck); await assert.rejects(of(96, 256 * 1024 + 1), CouldNotCheck);
});
