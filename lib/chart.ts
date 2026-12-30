// The price of ZEC on Solana over time, from the largest ZEC pool there.
export const RANGES = { "1D": ["minute", 15, 96, 60], "1W": ["hour", 1, 168, 300], "1M": ["hour", 4, 180, 900], "1Y": ["day", 1, 365, 3600] } as const;
export type Range = keyof typeof RANGES;
export type Chart = { range: Range; points: [number, number][]; at: string };
export const isRange = (x: unknown): x is Range => typeof x === "string" && Object.hasOwn(RANGES, x);
/** Oldest first, no doubles, no odd values. Gaps stay gaps: nothing is filled in. */
export function readCandles(body: unknown): [number, number][] {
  const list = (body as { data?: { attributes?: { ohlcv_list?: unknown[][] } } })?.data?.attributes?.ohlcv_list; if (!Array.isArray(list)) throw new Error("No list");
  const by = new Map<number, number>(); for (const c of list) { const [t, , , , close] = c.map(Number); if (Number.isFinite(t) && Number.isFinite(close) && close > 0) by.set(t, close); }
  const points = [...by].sort((a, b) => a[0] - b[0]); if (points.length < 2) throw new Error("Too few points"); return points;
}
/** Three to five round steps for the price axis. */
export function ticks(low: number, high: number): number[] {
  const span = high - low || high || 1, raw = span / 4, unit = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((n) => n * unit).find((s) => s >= raw)!, out = []; for (let v = Math.ceil(low / step) * step; v <= high + step * 1e-9; v += step) out.push(Number(v.toPrecision(12))); return out;
}
