import assert from "node:assert/strict"; import { test } from "node:test";
import { fromUnits, pretty, toUnits } from "../lib/amount.ts"; import { USDC_MINT, ZEC_MINT } from "../lib/assets.ts"; import { pickIds, sayError } from "../lib/intents.ts"; import { readPools } from "../lib/market.ts";
import { isDeposit, look, PREVIEW, STATES, wrongAddress, zcashLink } from "../lib/swap.ts"; import { payment } from "../lib/pay.ts"; import { unchanged } from "../lib/send.ts"; import { open } from "../lib/receipt.ts";
const A = "CYHHSuLccQ3SWHzsc7qMtQD4ZXcm3PQQ8ZEVMVGWpA4P", B = PREVIEW.sol, HASH = "9gNA4Yyqtc29ejaEVkCN862BWvfZMAXEpWFKouxJn57G";
test("amounts never lose a unit", () => {
  assert.equal(toUnits("1", 9), 1_000_000_000n); assert.equal(toUnits("0.000000001", 9), 1n); assert.equal(toUnits(".5", 8), 50_000_000n); assert.equal(toUnits("1.", 6), 1_000_000n); assert.equal(toUnits("9007199254740993.1", 8), null); assert.equal(toUnits("900719925474.99300001", 8), 90071992547499300001n);
  for (const bad of ["", ".", "1.2.3", "-1", "1e9", "0x1", "0.0000000001", " "]) assert.equal(toUnits(bad, 9), null, bad); assert.equal(toUnits("1.1000000000", 9), 1_100_000_000n);
  for (const n of [0n, 1n, 10n, 123456789n, 90071992547499300001n]) assert.equal(toUnits(fromUnits(n, 8), 8), n); assert.equal(pretty(123456789012n, 8, 2), "1,234.56"); assert.equal(fromUnits(5n, 8, 4), "0");
});
test("addresses for each side", () => { assert.equal(wrongAddress("ZEC", PREVIEW.zec), null); assert.equal(wrongAddress("SOL", A), null); assert.ok(wrongAddress("SOL", PREVIEW.zec)); assert.ok(wrongAddress("ZEC", A)); assert.ok(isDeposit(A) && isDeposit(PREVIEW.zec) && !isDeposit("x") && !isDeposit("a".repeat(5000)) && !isDeposit(null)); assert.equal(zcashLink("t1x", "0.1"), "zcash:t1x?amount=0.1"); });
test("every state of the route has its own words, and only success closes the ring", () => {
  const base = { from: "SOL", to: "ZEC", deadline: "2026-12-30T10:00:00Z" } as const, now = Date.parse("2026-12-30T09:00:00Z"), all = STATES.map((state) => look({ ...base, state }, now)); assert.equal(new Set(all.map((l) => l.title)).size, STATES.length);
  STATES.forEach((s, i) => assert.equal(all[i].light === "closed", s === "SUCCESS", s)); for (const s of ["INCOMPLETE_DEPOSIT", "REFUNDED", "FAILED"] as const) assert.equal(look({ ...base, state: s }, now).light, "crack");
  const late = look({ ...base, state: "PENDING_DEPOSIT" }, now + 7.2e6); assert.equal(late.title, "This quote has expired"); assert.match(late.text, /Do not send/);
});
test("coins are found by chain and mint, and a missing, double or changed one is left out", () => {
  const t = [{ assetId: "zec", decimals: 8, blockchain: "zec", symbol: "ZEC" }, { assetId: "sol", decimals: 9, blockchain: "sol", symbol: "SOL" }, { assetId: "usdc", decimals: 6, blockchain: "sol", symbol: "USDC", contractAddress: USDC_MINT }, { assetId: "zs", decimals: 8, blockchain: "sol", symbol: "ZEC", contractAddress: ZEC_MINT }, { assetId: "fake", decimals: 8, blockchain: "sol", symbol: "ZEC", contractAddress: A }];
  assert.deepEqual(pickIds(t), { ZEC: "zec", SOL: "sol", USDC: "usdc", ZECSOL: "zs" }); assert.equal(pickIds(t.slice(1)).ZEC, undefined); assert.equal(pickIds(t.slice(1)).SOL, "sol"); assert.equal(pickIds([...t, t[0]]).ZEC, undefined); assert.deepEqual(pickIds(t.map((x) => ({ ...x, decimals: 7 }))), {});
});
test("refusals of the route in our words", () => { assert.equal(sayError("Amount is too low for bridge, try at least 20819605", "SOL"), "This amount is too small. The least is 0.020819605 SOL."); assert.ok(!sayError("<b>boom</b>", "SOL").includes("boom")); });
test("a payment holds exactly what was asked, and a changed one is noticed", () => {
  const sol = payment({ wallet: A, to: B, units: 5n, blockhash: HASH }), m = open(sol); assert.equal(m.keys[0], A); assert.equal(m.instructions.length, 1); assert.deepEqual([...m.instructions[0].data], [2, 0, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0]); assert.deepEqual(m.instructions[0].accounts.map((a) => m.keys[a]), [A, B]);
  const token = { mint: USDC_MINT, account: B, decimals: 6 }, usdc = open(payment({ wallet: A, to: B, units: 1_000_000n, blockhash: HASH, token })); assert.equal(usdc.instructions.length, 2); assert.deepEqual([...usdc.instructions[1].data], [12, 64, 66, 15, 0, 0, 0, 0, 0, 6]); assert.equal(usdc.keys[usdc.instructions[1].accounts[1]], USDC_MINT);
  assert.ok(unchanged(sol, sol)); assert.ok(!unchanged(sol, payment({ wallet: A, to: B, units: 6n, blockhash: HASH }))); assert.ok(!unchanged(sol, payment({ wallet: A, to: USDC_MINT, units: 5n, blockhash: HASH }))); assert.ok(!unchanged(sol, payment({ wallet: B, to: B, units: 5n, blockhash: HASH })));
});
test("pools: a missing or odd number gives no number at all", () => {
  const pool = (id: string, chainValue: unknown) => ({ id, chainValue }), all = [["transparent", 12e6], ["sprout", 1e4], ["sapling", 2e5], ["orchard", 2e5], ["ironwood", 4e6]].map(([a, b]) => pool(a as string, b)), body = { data: { blocks: 5, valuePools: all } };
  const p = readPools(body, "x"); assert.equal(p.shielded, 4_410_000); assert.equal(p.height, 5); assert.throws(() => readPools({ data: { blocks: 5, valuePools: all.slice(0, 4) } }, "x")); assert.throws(() => readPools({ data: { blocks: 5, valuePools: [...all.slice(0, 4), pool("ironwood", null)] } }, "x")); assert.throws(() => readPools({}, "x"));
});
test("addresses of other chains: a wrong letter, the wrong chain and token addresses are refused", () => {
  const good = { BTC: ["bc1q3dvjswer9q357eyaftzdsvyts3sthfhvpxsuu3", "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa", "bc1p5cyxnuxmeuwuvkwfem96lqzszd02n6xdcjrs20cac6yqjjwudpxqkedrcr"], LTC: [PREVIEW.ltc], DOGE: [PREVIEW.doge], ETH: [PREVIEW.eth, PREVIEW.eth.toLowerCase()], USDCBASE: [PREVIEW.base] } as const;
  for (const [a, list] of Object.entries(good)) for (const x of list) { assert.equal(wrongAddress(a as "BTC", x), null, x); assert.ok(isDeposit(x)); const broken = x.slice(0, -1) + (x.endsWith("a") ? "e" : "a"); if (x !== x.toLowerCase() || !x.startsWith("0x")) assert.ok(wrongAddress(a as "BTC", broken), broken); for (const [b, l] of Object.entries(good)) if (l[0].slice(0, 2) !== list[0].slice(0, 2)) assert.ok(wrongAddress(b as "BTC", x), `${x} is not ${b}`); }
  assert.match(wrongAddress("USDCETH", "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48")!, /token/); assert.ok(wrongAddress("ETH", "0x" + "0".repeat(40))); assert.ok(wrongAddress("BTC", "tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx")); assert.ok(wrongAddress("BTC", "BC1QW508D6QEJXTDG4Y5R3ZARVARY0C5XW7KV8F3t4"));
});
