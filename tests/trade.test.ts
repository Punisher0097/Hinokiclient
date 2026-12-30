import assert from "node:assert/strict"; import { test } from "node:test"; import { readCandles, ticks } from "../lib/chart.ts"; import { isTrade } from "../lib/trade.ts";
test("candles: sorted, no doubles, no odd values, and no invented points", () => {
  const body = (list: unknown) => ({ data: { attributes: { ohlcv_list: list } } }); assert.deepEqual(readCandles(body([[30, 1, 1, 1, 7, 1], [10, 1, 1, 1, 5, 1], [10, 1, 1, 1, 5, 1], [20, 1, 1, 1, null, 1], ["x", 1, 1, 1, 2, 1]])), [[10, 5], [30, 7]]);
  for (const bad of [{}, null, body([]), body([[1, 1, 1, 1, 1, 1]])]) assert.throws(() => readCandles(bad));
});
test("the price axis has a few round steps", () => { for (const [a, b] of [[680, 960], [0.00012, 0.00031], [99.2, 99.9]]) { const t = ticks(a, b); assert.ok(t.length >= 1 && t.length <= 6, `${a} ${b}: ${t}`); assert.ok(t.every((v) => v >= a - 1e-9)); } assert.deepEqual(ticks(680, 960), [700, 800, 900]); });
test("only ZEC pairs", () => { assert.ok(isTrade("SOL", "ZECSOL") && isTrade("ZECSOL", "USDC")); assert.ok(!isTrade("SOL", "USDC") && !isTrade("ZEC", "SOL") && !isTrade("ZECSOL", "ZECSOL") && !isTrade("ZEC", "ZECSOL")); });
