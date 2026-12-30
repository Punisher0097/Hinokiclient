// Candles and trades of one pool from GeckoTerminal. The visitor's browser asks first, because the free limit counts per address; our server is the second way.
import { Down } from "./get.ts";
import { isKey } from "./receipt.ts";
type Raw = Record<string, any>; const n = (x: unknown) => { const v = Number(x); return Number.isFinite(v) && v >= 0 ? v : 0; };
export type Step = keyof typeof STEPS;
const HOST = "https://api.geckoterminal.com", at = (host: string, pool: string) => `${host}/api/v2/networks/solana/pools/${pool}`;
export const candlesUrl = (pool: string, mint: string, step: Step, host = HOST) => `${at(host, pool)}/ohlcv/${STEPS[step][0]}?aggregate=${STEPS[step][1]}&limit=400&currency=usd&token=${mint}`;
export const dealsUrl = (pool: string, mint: string, host = HOST) => `${at(host, pool)}/trades?token=${mint}`;
export async function direct(url: string): Promise<unknown> { const r = await fetch(url, { signal: AbortSignal.timeout(7000), credentials: "omit", referrerPolicy: "no-referrer" }); if (!r.ok) throw new Down("GeckoTerminal is busy."); return r.json(); }
export const STEPS = { "1m": ["minute", 1, 30], "5m": ["minute", 5, 60], "15m": ["minute", 15, 60], "1h": ["hour", 1, 120], "4h": ["hour", 4, 300], "1d": ["day", 1, 900] } as const;
export type Candle = [time: number, open: number, high: number, low: number, close: number, volume: number];
/** Oldest first, no doubles, no odd values. Nothing is filled in where nobody traded. */
export function readCandles(body: unknown): Candle[] {
  const list = (body as Raw)?.data?.attributes?.ohlcv_list; if (!Array.isArray(list)) throw new Down("GeckoTerminal gave no usable answer."); const by = new Map<number, Candle>();
  for (const c of list) { const k = (Array.isArray(c) ? c.map(Number) : []) as Candle; if (k.length >= 6 && k.slice(0, 6).every(Number.isFinite) && k[3] > 0 && k[2] >= Math.max(k[1], k[4]) && k[3] <= Math.min(k[1], k[4]) && k[5] >= 0) by.set(k[0], k.slice(0, 6) as Candle); }
  return [...by.values()].sort((a, b) => a[0] - b[0]);
}
export type Deal = { tx: string; at: string; buy: boolean; usd: number; coins: number; price: number; who: string };
/** Asked with `token=`, the word in `kind` is right for that coin, but `from` and `to` can be the wrong way round. Checked on 30 Dec 2026 against wallet changes on Solana: `kind` 21 of 21, `to` 13 of 21. So the addresses only say which amount is the coin's. */
export function readDeals(body: unknown, mint: string): Deal[] {
  return ((body as Raw)?.data ?? []).flatMap((x: Raw) => { const a = x?.attributes ?? {}, buy = a.kind === "buy", to = a.to_token_address === mint, from = a.from_token_address === mint, at = Date.parse(a.block_timestamp), usd = n(a.volume_in_usd), amount = n(to ? a.to_token_amount : a.from_token_amount); if (to === from || !(buy || a.kind === "sell") || Number.isNaN(at) || !usd || !amount || !/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(a.tx_hash) || !isKey(a.tx_from_address)) return []; return [{ tx: a.tx_hash, at: new Date(at).toISOString(), buy, usd, coins: amount, price: n(to ? a.price_to_in_usd : a.price_from_in_usd), who: a.tx_from_address }]; }).sort((a: Deal, b: Deal) => b.at.localeCompare(a.at)).slice(0, 60);
}

