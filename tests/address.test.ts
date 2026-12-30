import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import test from "node:test";
import { bech32, bech32m, createBase58check } from "@scure/base"; import { sha256 } from "@noble/hashes/sha2.js";
import { has, isSecret, readAddress, whyNotSwap } from "../lib/address.ts";
const rows = JSON.parse(readFileSync(new URL("vectors/unified.json", import.meta.url), "utf8")) as { p2pkh: boolean; p2sh: boolean; sapling: boolean; orchard: boolean; unknown: number | null; address: string }[];
const good = (s: string) => { const a = readAddress(s); assert.ok(a.ok, s + JSON.stringify(a)); return a; }, b58 = createBase58check(sha256);
const t = (v: number[], n = 20) => b58.encode(Uint8Array.from([...v, ...new Uint8Array(n).fill(7)]));

test("official unified address vectors", () => {
  assert.ok(rows.length === 60);
  for (const r of rows) { const a = good(r.address); assert.equal(a.type, "u1"); for (const k of ["p2pkh", "p2sh", "sapling", "orchard"] as const) assert.equal(has(a, k), r[k], k); assert.equal(has(a, "unknown"), r.unknown !== null && r.unknown < 0xc0); assert.equal(whyNotSwap(a) === null, r.orchard); }
});
test("one changed letter is always found", () => {
  for (const { address } of rows.slice(0, 12)) for (let i = 1; i < address.length; i += 7) { const c = address[i] === "q" ? "p" : "q"; assert.equal(readAddress(address.slice(0, i) + c + address.slice(i + 1)).ok, false); }
  const one = t([0x1c, 0xb8]); for (let i = 1; i < one.length; i++) assert.equal(readAddress(one.slice(0, i) + (one[i] === "a" ? "b" : "a") + one.slice(i + 1)).ok, false);
});
test("transparent, tex, Sapling and testnet", () => {
  assert.equal(good(t([0x1c, 0xb8])).type, "t1"); assert.equal(good(t([0x1c, 0xbd])).type, "t3"); assert.equal(whyNotSwap(good(t([0x1c, 0xbd]))), null);
  assert.equal(good("t1Hsc1LR8yKnbbe3twRp88p6vFfC5t7DLbs").type, "t1"); assert.equal(good("tex1s2rt77ggv6q989lr49rkgzmh5slsksa9khdgte").type, "tex"); // from ZIP 320
  const zs = good("zs1z7rejlpsa98s2rrrfkwmaxu53e4ue0ulcrw0h4x5g8jl04tak0d3mm47vdtahatqrlkngh9slya"); assert.equal(zs.type, "zs"); assert.match(whyNotSwap(zs)!, /zs/);
  const test = good(t([0x1d, 0x25])); assert.equal(test.network, "test"); assert.match(whyNotSwap(test)!, /testnet/);
  assert.equal(readAddress(bech32m.encode("zs", bech32.toWords(new Uint8Array(43)), 200)).ok, false); // wrong checksum kind
});
test("keys and seed phrases are refused before anything else", () => {
  for (const s of ["uview1abc", "uivk1abc", "zxviews1q", "secret-extended-key-main1q", "abandon ".repeat(12), "legal winner thank year wave sausage worth useful legal winner thank yellow", t([0x80], 32), t([0x80], 33), "a".repeat(64)]) { assert.ok(isSecret(s), s); const a = readAddress(s); assert.ok(!a.ok && a.secret); assert.ok(!JSON.stringify(a).includes(s.trim())); }
  assert.equal(isSecret(rows[0].address), false);
});
test("other chains and noise", () => {
  for (const s of ["", " ", "hello", "0x52908400098527886E0F7030069857D2E4169EE7", "CYHHSuLccQ3SWHzsc7qMtQD4ZXcm3PQQ8ZEVMVGWpA4P", "u1", "u1qqqq", "zu1abc", "x".repeat(5000), `${rows[0].address} ${rows[1].address}`]) assert.equal(readAddress(s).ok, false, s);
});
