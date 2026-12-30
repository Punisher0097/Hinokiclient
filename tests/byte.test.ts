// The verifier on the server and the rules for bytes and names. The same functions that the site uses.
import assert from "node:assert/strict"; import { test } from "node:test"; import { cleanName, isBit, isByte, isLit, letter, pack, pair, post, TOTAL } from "../lib/byte.ts"; import { truth } from "../lib/oracle.ts";
test("the original proof is accepted, 50 random one-bit changes are not", async () => {
  assert.equal((await truth()).accepted, true); const seen: string[] = [];
  for (let i = 0; i < 50; i++) { const n = 1 + Math.floor(Math.random() * TOTAL), bit = i & 7, r = await truth(n, bit); assert.equal(r.accepted, false, `byte ${n} bit ${bit}`); assert.equal(r.from ^ r.to, 1 << bit); seen.push(`${n}/${bit}`); }
  assert.equal((await truth()).accepted, true, "the original was damaged"); assert.equal(seen.length, 50);
});
test("first and last byte exist, 0 and 55,351 do not", async () => {
  for (const n of [1, TOTAL]) assert.equal((await truth(n, 0)).accepted, false); for (const n of [0, 55351, 1.5, -1, NaN]) { assert.equal(isByte(n), false); await assert.rejects(truth(n, 0), /Choose a byte/); } await assert.rejects(truth(5, 8), /Choose a byte/); assert.equal(isBit("1"), false);
  assert.deepEqual(pair("55350-7"), { n: 55350, bit: 7 }); for (const s of ["0-1", "55351-1", "5-8", "05-1", "5-1x", "5"]) assert.equal(pair(s), null, s);
});
test("names", () => {
  for (const s of ["Mia", "Zoë K.", "x_1", "Émile-2", "Racer"]) assert.ok("name" in cleanName(s), s); for (const s of ["a", "x".repeat(21), "@mia", "mia@x", "<b>x</b>", "Аdam", "a\u202eb", "Hin0ki", "z-c-a-s-h", "4dmin", "  ", 7, null, "😀😀", "a\nb"]) assert.ok("bad" in cleanName(s), String(s));
});
test("map, message and post text", () => {
  const m = pack([1, 8, 9, TOTAL]); assert.ok([1, 8, 9, TOTAL].every((n) => isLit(m, n)) && !isLit(m, 2) && !isLit(m, TOTAL - 1) && !isLit(null, 1)); assert.equal(m.length, 6919);
  const t = letter({ domain: "d.example", wallet: "W", name: "N", n: 3, bit: 2, nonce: "x", until: "u" }); for (const s of ["Domain: d.example", "Nonce: x", "Valid until: u", "Byte: 3 of 55350", "no transaction"]) assert.ok(t.includes(s)); assert.match(post(5, false), /^I flipped one bit in byte 5 of a real Hinoki proof\. The verifier said no\. Pick yours:$/); assert.doesNotMatch(post(5, true), /said no/);
});
