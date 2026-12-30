// Server only. Coins on Solana that trade against ZEC there. The pools come from GeckoTerminal, the price from Jupiter, the changes and trade counts from DEX Screener, everything about the token itself from Solana.
import { type About, learn, USDC_MINT, ZEC_MINT } from "./assets.ts";
import { Down, good } from "./get.ts";
import { isKey } from "./receipt.ts";
import { rpc } from "./rpc.ts";
import { WSOL } from "./trade.ts";
export const TOKENS = { old: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", new: "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb" } as const;
export type Mint = { mint: string; decimals: number; supply: number; program: string; freeze: boolean; more: boolean; fee: number; feeMoves: boolean; why: string | null };
export type Row = { mint: string; symbol: string; name: string; image: string | null; price: number; volume: number; liquidity: number; pool: string; dex: string; born: string | null };
export type Moves = { change: Record<"m5" | "h1" | "h6" | "h24", number | null>; buys: number; sells: number; hour: number };
export type Coin = Row & Mint & { value: number; same: number; moves: Moves | null };

// Extensions of the newer token program that only describe a coin. A fee on transfers (1) is shown to the visitor. All others can take, stop or change what a holder has, so we do not offer such coins.
const PLAIN = new Set([18, 19, 20, 21, 22, 23]), NAMES: Record<number, string> = { 6: "can start frozen", 9: "cannot be moved", 12: "gives somebody the right to move your coins", 14: "runs a program of its maker on every transfer", 26: "can be paused by its maker" };
export function readMint(mint: string, owner: string, d: Uint8Array): Mint {
  const v = new DataView(d.buffer, d.byteOffset, d.length); if (!Object.values(TOKENS).includes(owner as never) || d.length < 82 || d[45] !== 1 || (d.length !== 82 && (owner !== TOKENS.new || d.length < 166 || d[165] !== 1))) throw new Down("This is not a coin on Solana.", 404);
  let why: string | null = null, fee = 0, feeMoves = false; for (let at = 166; at + 4 <= d.length && !why;) { const type = v.getUint16(at, true); if (!type) break; if (type === 1 && at + 112 <= d.length) { fee = Math.max(v.getUint16(at + 92, true), v.getUint16(at + 110, true)) / 100; feeMoves = d.subarray(at + 4, at + 36).some(Boolean); } else if (!PLAIN.has(type)) why = `This coin ${NAMES[type] ?? "has a special rule that we do not support"}.`; at += 4 + v.getUint16(at + 2, true); }
  return { mint, decimals: d[44], supply: Number(v.getBigUint64(36, true)) / 10 ** d[44], program: owner, freeze: v.getUint32(46, true) === 1, more: v.getUint32(0, true) === 1, fee, feeMoves, why };
}
const kept = new Map<string, { at: number; m: Mint }>();
export async function mints(list: string[]): Promise<Map<string, Mint>> {
  const now = Date.now(), need = list.filter((m) => !(kept.get(m)?.at! > now - 600_000)); if (kept.size > 2000) kept.clear();
  for (let i = 0; i < need.length; i += 100) { const part = need.slice(i, i + 100), found = (await rpc("mainnet", "getMultipleAccounts", [part, { encoding: "base64", commitment: "confirmed" }])).value as ({ owner: string; data: [string] } | null)[];
    found.forEach((a, n) => { if (a) try { kept.set(part[n], { at: now, m: readMint(part[n], a.owner, new Uint8Array(Buffer.from(a.data[0], "base64"))) }); } catch { /* not a coin */ } }); }
  return new Map(list.flatMap((m) => kept.has(m) ? [[m, kept.get(m)!.m] as const] : []));
}
/** For orders: the coin must exist and have no rule that works against its holders. */
export async function known(mint: unknown): Promise<About> {
  if (!isKey(mint)) throw new Down("This is not a coin.", 400); const m = (await mints([mint])).get(mint); if (!m) throw new Down("This is not a coin on Solana.", 404); if (m.why) throw new Down(m.why, 422);
  const a: About = { symbol: "this coin", place: "Solana", chain: "sol", decimals: m.decimals, mint, program: m.program }; learn(mint, a); return a;
}

type Raw = Record<string, any>; const n = (x: unknown) => { const v = Number(x); return Number.isFinite(v) && v >= 0 ? v : 0; }, MONEY = new Set([WSOL, USDC_MINT, "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", ZEC_MINT]), COPY = /^\s*(w?zec|zcash|w?sol|usdc|usdt)\s*$/i;
const DEX: Record<string, string> = { "pump-fun": "pump.fun", pumpswap: "PumpSwap", raydium: "Raydium", "raydium-clmm": "Raydium", "raydium-launchlab": "Raydium LaunchLab", orca: "Orca", meteora: "Meteora", "meteora-damm-v2": "Meteora", "meteora-dlmm-pro": "Meteora", stonkfun: "Stonk.fun" };
const words = (x: unknown, most: number) => String(x ?? "").replace(/[\p{C}\p{Zl}\p{Zp}]/gu, "").trim().slice(0, most);
/** One row per coin. Volume is the sum of its ZEC pools, the price comes from the deepest one. Tokens that only copy the name of ZEC or of money are left out. */
export function readRows(pages: unknown[]): Row[] {
  const by = new Map<string, Row>();
  for (const page of pages as Raw[]) { const about = new Map<string, Raw>((page?.included ?? []).map((x: Raw) => [x.id, x.attributes]));
    for (const p of page?.data ?? []) {
      const a = p.attributes ?? {}, base = about.get(p.relationships?.base_token?.data?.id), quote = about.get(p.relationships?.quote_token?.data?.id); if (!base || !quote || !isKey(a.address)) continue;
      const first = quote.address === ZEC_MINT, t = first ? base : quote; if ((!first && base.address !== ZEC_MINT) || !isKey(t.address) || MONEY.has(t.address) || COPY.test(t.symbol ?? "")) continue;
      const price = n(first ? a.base_token_price_usd : a.quote_token_price_usd), liquidity = n(a.reserve_in_usd), volume = n(a.volume_usd?.h24), symbol = words(t.symbol, 16); if (!price || !volume || !symbol) continue;
      const image = typeof t.image_url === "string" && /^https:\/\/(coin-images\.coingecko\.com|assets\.geckoterminal\.com)\//.test(t.image_url) ? t.image_url : null, old = by.get(t.address);
      if (!old) by.set(t.address, { mint: t.address, symbol, name: words(t.name, 60) || symbol, image, price, volume, liquidity, pool: a.address, dex: DEX[p.relationships?.dex?.data?.id] ?? "another exchange", born: Number.isNaN(Date.parse(a.pool_created_at)) ? null : a.pool_created_at });
      else { old.volume += volume; if (liquidity > old.liquidity) Object.assign(old, { price, liquidity, pool: a.address, dex: DEX[p.relationships?.dex?.data?.id] ?? "another exchange" }); if (a.pool_created_at && (!old.born || a.pool_created_at < old.born)) old.born = a.pool_created_at; }
    } }
  return [...by.values()].sort((a, b) => b.volume - a.volume);
}
const pools = (token: string, page: number) => good(`${process.env.CHART_API_URL || "https://api.geckoterminal.com"}/api/v2/networks/solana/tokens/${token}/pools?page=${page}&sort=h24_volume_usd_desc&include=base_token,quote_token,dex`, { name: "GeckoTerminal", next: { revalidate: 180 }, most: 900_000 });
/** How a coin itself moved. GeckoTerminal gives the change of the token that was asked for, which is ZEC here, so it cannot be used for this. */
/** A pair whose own price is far from the coin's price is broken or old, so its changes are not used. */
export function readMoves(body: unknown, price: Map<string, number>): Map<string, Moves> {
  const out = new Map<string, Moves & { deep: number }>(), pc = (x: unknown) => typeof x === "number" && Number.isFinite(x) ? x : null;
  for (const p of Array.isArray(body) ? body as Raw[] : []) { const mint = p?.baseToken?.address, deep = n(p?.liquidity?.usd), old = out.get(mint); if (!isKey(mint) || (old && old.deep >= deep) || !near(n(p.priceUsd), price.get(mint) ?? 0)) continue; const c = p.priceChange ?? {}, t = p.txns ?? {}; out.set(mint, { deep, change: { m5: pc(c.m5), h1: pc(c.h1), h6: pc(c.h6), h24: pc(c.h24) }, buys: n(t.h24?.buys), sells: n(t.h24?.sells), hour: n(t.h1?.buys) + n(t.h1?.sells) }); }
  return new Map([...out].map(([k, { change, buys, sells, hour }]) => [k, { change, buys, sells, hour }]));
}
export const near = (a: number, b: number) => a > 0 && b > 0 && a / b > 0.8 && a / b < 1.25;
/** Prices from Jupiter, where the coin is traded here. Some pools of GeckoTerminal are hours old, so its price is only the second choice. */
async function prices(list: string[]) {
  const parts = Array.from({ length: Math.ceil(list.length / 50) }, (_, i) => list.slice(i * 50, i * 50 + 50)), got = await Promise.allSettled(parts.map((l) => good(`${process.env.PRICE_API_URL || (process.env.JUPITER_API_KEY ? "https://api.jup.ag" : "https://lite-api.jup.ag")}/price/v3?ids=${l.join(",")}`, { name: "Jupiter", headers: process.env.JUPITER_API_KEY ? { "x-api-key": process.env.JUPITER_API_KEY } : {}, next: { revalidate: 30 } })));
  return new Map(got.flatMap((g) => g.status === "fulfilled" ? Object.entries((g.value ?? {}) as Record<string, Raw>).flatMap(([k, v]) => n(v?.usdPrice) ? [[k, n(v.usdPrice)] as const] : []) : []));
}
async function moves(rows: Row[]) {
  const list = rows.map((r) => r.mint), price = new Map(rows.map((r) => [r.mint, r.price]));
  const parts = Array.from({ length: Math.ceil(list.length / 30) }, (_, i) => list.slice(i * 30, i * 30 + 30)), got = await Promise.allSettled(parts.map((l) => good(`${process.env.MOVES_API_URL || "https://api.dexscreener.com"}/tokens/v1/solana/${l.join(",")}`, { name: "DEX Screener", next: { revalidate: 60 }, most: 900_000 })));
  return new Map(got.flatMap((g) => g.status === "fulfilled" ? [...readMoves(g.value, price)] : []));
}
async function finish(list: Row[]): Promise<Coin[]> {
  const now = await prices(list.map((r) => r.mint)), rows = list.map((r) => ({ ...r, price: now.get(r.mint) ?? r.price }));
  const [m, go] = await Promise.all([mints(rows.map((r) => r.mint)), moves(rows)]), low = (r: Row) => r.symbol.toLowerCase(), count = new Map<string, number>(); rows.forEach((r) => count.set(low(r), (count.get(low(r)) ?? 0) + 1));
  return rows.flatMap((r) => { const x = m.get(r.mint); return x ? [{ ...r, ...x, value: r.price * x.supply, same: count.get(low(r))! - 1, moves: go.get(r.mint) ?? null }] : []; });
}
let last: { at: number; coins: Coin[] } | null = null, asking: Promise<{ at: number; coins: Coin[] }> | null = null;
export async function coins() {
  if (last && Date.now() - last.at < 60_000) return last;
  asking ??= (async () => { const got = await Promise.allSettled([1, 2, 3, 4].map((p) => pools(ZEC_MINT, p))), pages = got.flatMap((g) => g.status === "fulfilled" ? [g.value] : []); if (got[0].status !== "fulfilled") throw got[0].reason; return (last = { at: Date.now(), coins: (await finish(readRows(pages))).filter((c) => !c.why) }); })().finally(() => { asking = null; });
  try { return await asking; } catch (e) { if (last && Date.now() - last.at < 3_600_000) return last; throw e; } // an older list, with its own time
}
/** One coin, also when it is not in the list right now. null = it has no pool with ZEC. */
export async function coin(mint: string): Promise<Coin | null> {
  const hit = (await coins().catch(() => null))?.coins.find((c) => c.mint === mint); if (hit) return hit;
  return (await finish(readRows([await pools(mint, 1)]).filter((r) => r.mint === mint)))[0] ?? null;
}

export const STEPS = { "1m": ["minute", 1, 30], "5m": ["minute", 5, 60], "15m": ["minute", 15, 60], "1h": ["hour", 1, 120], "4h": ["hour", 4, 300], "1d": ["day", 1, 900] } as const;
export type Candle = [time: number, open: number, high: number, low: number, close: number, volume: number];
/** Oldest first, no doubles, no odd values. Nothing is filled in where nobody traded. */
export function readCandles(body: unknown): Candle[] {
  const list = (body as Raw)?.data?.attributes?.ohlcv_list; if (!Array.isArray(list)) throw new Down("GeckoTerminal gave no usable answer."); const by = new Map<number, Candle>();
  for (const c of list) { const k = (Array.isArray(c) ? c.map(Number) : []) as Candle; if (k.length >= 6 && k.slice(0, 6).every(Number.isFinite) && k[3] > 0 && k[2] >= Math.max(k[1], k[4]) && k[3] <= Math.min(k[1], k[4]) && k[5] >= 0) by.set(k[0], k.slice(0, 6) as Candle); }
  return [...by.values()].sort((a, b) => a[0] - b[0]);
}
const GECKO = () => `${process.env.CHART_API_URL || "https://api.geckoterminal.com"}/api/v2/networks/solana/pools`;
export async function candles(mint: string, step: keyof typeof STEPS): Promise<Candle[]> { const c = await coin(mint); if (!c) throw new Down("There is no ZEC pool for this coin.", 404); const [unit, size, keep] = STEPS[step]; return readCandles(await good(`${GECKO()}/${c.pool}/ohlcv/${unit}?aggregate=${size}&limit=400&currency=usd&token=${mint}`, { name: "GeckoTerminal", next: { revalidate: keep } })); }
export type Deal = { tx: string; at: string; buy: boolean; usd: number; coins: number; price: number; who: string };
/** Asked with `token=`, the word in `kind` is right for that coin, but `from` and `to` can be the wrong way round. Checked on 30 Dec 2026 against wallet changes on Solana: `kind` 21 of 21, `to` 13 of 21. So the addresses only say which amount is the coin's. */
export function readDeals(body: unknown, mint: string): Deal[] {
  return ((body as Raw)?.data ?? []).flatMap((x: Raw) => { const a = x?.attributes ?? {}, buy = a.kind === "buy", to = a.to_token_address === mint, from = a.from_token_address === mint, at = Date.parse(a.block_timestamp), usd = n(a.volume_in_usd), amount = n(to ? a.to_token_amount : a.from_token_amount); if (to === from || !(buy || a.kind === "sell") || Number.isNaN(at) || !usd || !amount || !/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(a.tx_hash) || !isKey(a.tx_from_address)) return []; return [{ tx: a.tx_hash, at: new Date(at).toISOString(), buy, usd, coins: amount, price: n(to ? a.price_to_in_usd : a.price_from_in_usd), who: a.tx_from_address }]; }).sort((a: Deal, b: Deal) => b.at.localeCompare(a.at)).slice(0, 60);
}
export async function deals(mint: string): Promise<Deal[]> { const c = await coin(mint); if (!c) throw new Down("There is no ZEC pool for this coin.", 404); return readDeals(await good(`${GECKO()}/${c.pool}/trades?token=${mint}`, { name: "GeckoTerminal", next: { revalidate: 20 }, most: 900_000 }), mint); }
