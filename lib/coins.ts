// Server only. Coins on Solana that trade against ZEC there. The pools come from GeckoTerminal, everything about the token itself from Solana.
import { type About, learn, USDC_MINT, ZEC_MINT } from "./assets.ts";
import { Down, good } from "./get.ts";
import { isKey } from "./receipt.ts";
import { rpc } from "./rpc.ts";
import { WSOL } from "./trade.ts";
export const TOKENS = { old: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", new: "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb" } as const;
export type Mint = { mint: string; decimals: number; supply: number; program: string; freeze: boolean; fee: number; feeMoves: boolean; why: string | null };
export type Row = { mint: string; symbol: string; name: string; image: string | null; price: number; change: number | null; volume: number; liquidity: number; pool: string; born: string | null };
export type Coin = Row & Mint & { value: number; same: number };

// Extensions of the newer token program that only describe a coin. A fee on transfers (1) is shown to the visitor. All others can take, stop or change what a holder has, so we do not offer such coins.
const PLAIN = new Set([18, 19, 20, 21, 22, 23]), NAMES: Record<number, string> = { 6: "can start frozen", 9: "cannot be moved", 12: "gives somebody the right to move your coins", 14: "runs a program of its maker on every transfer", 26: "can be paused by its maker" };
export function readMint(mint: string, owner: string, d: Uint8Array): Mint {
  const v = new DataView(d.buffer, d.byteOffset, d.length); if (!Object.values(TOKENS).includes(owner as never) || d.length < 82 || d[45] !== 1 || (d.length !== 82 && (owner !== TOKENS.new || d.length < 166 || d[165] !== 1))) throw new Down("This is not a coin on Solana.", 404);
  let why: string | null = null, fee = 0, feeMoves = false; for (let at = 166; at + 4 <= d.length && !why;) { const type = v.getUint16(at, true); if (!type) break; if (type === 1 && at + 112 <= d.length) { fee = Math.max(v.getUint16(at + 92, true), v.getUint16(at + 110, true)) / 100; feeMoves = d.subarray(at + 4, at + 36).some(Boolean); } else if (!PLAIN.has(type)) why = `This coin ${NAMES[type] ?? "has a special rule that we do not support"}.`; at += 4 + v.getUint16(at + 2, true); }
  return { mint, decimals: d[44], supply: Number(v.getBigUint64(36, true)) / 10 ** d[44], program: owner, freeze: v.getUint32(46, true) === 1, fee, feeMoves, why };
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
const words = (x: unknown, most: number) => String(x ?? "").replace(/[\p{C}\p{Zl}\p{Zp}]/gu, "").trim().slice(0, most);
/** One row per coin. Volume is the sum of its ZEC pools, the price comes from the deepest one. Tokens that only copy the name of ZEC or of money are left out. */
export function readRows(pages: unknown[]): Row[] {
  const by = new Map<string, Row>();
  for (const page of pages as Raw[]) { const about = new Map<string, Raw>((page?.included ?? []).map((x: Raw) => [x.id, x.attributes]));
    for (const p of page?.data ?? []) {
      const a = p.attributes ?? {}, base = about.get(p.relationships?.base_token?.data?.id), quote = about.get(p.relationships?.quote_token?.data?.id); if (!base || !quote || !isKey(a.address)) continue;
      const first = quote.address === ZEC_MINT, t = first ? base : quote; if ((!first && base.address !== ZEC_MINT) || !isKey(t.address) || MONEY.has(t.address) || COPY.test(t.symbol ?? "")) continue;
      const price = n(first ? a.base_token_price_usd : a.quote_token_price_usd), liquidity = n(a.reserve_in_usd), volume = n(a.volume_usd?.h24), d = Number(a.price_change_percentage?.h24), change = first && Number.isFinite(d) ? d : null, symbol = words(t.symbol, 16); if (!price || !volume || !symbol) continue;
      const image = typeof t.image_url === "string" && /^https:\/\/(coin-images\.coingecko\.com|assets\.geckoterminal\.com)\//.test(t.image_url) ? t.image_url : null, old = by.get(t.address);
      if (!old) by.set(t.address, { mint: t.address, symbol, name: words(t.name, 60) || symbol, image, price, change, volume, liquidity, pool: a.address, born: Number.isNaN(Date.parse(a.pool_created_at)) ? null : a.pool_created_at });
      else { old.volume += volume; if (liquidity > old.liquidity) Object.assign(old, { price, liquidity, pool: a.address, change: change ?? old.change }); else old.change ??= change; if (a.pool_created_at && (!old.born || a.pool_created_at < old.born)) old.born = a.pool_created_at; }
    } }
  return [...by.values()].sort((a, b) => b.volume - a.volume);
}
const pools = (token: string, page: number) => good(`${process.env.CHART_API_URL || "https://api.geckoterminal.com"}/api/v2/networks/solana/tokens/${token}/pools?page=${page}&sort=h24_volume_usd_desc&include=base_token,quote_token`, { name: "GeckoTerminal", next: { revalidate: 180 }, most: 900_000 });
async function finish(rows: Row[]): Promise<Coin[]> {
  const m = await mints(rows.map((r) => r.mint)), low = (r: Row) => r.symbol.toLowerCase(), count = new Map<string, number>(); rows.forEach((r) => count.set(low(r), (count.get(low(r)) ?? 0) + 1));
  return rows.flatMap((r) => { const x = m.get(r.mint); return x ? [{ ...r, ...x, value: r.price * x.supply, same: count.get(low(r))! - 1 }] : []; });
}
let last: { at: number; coins: Coin[] } | null = null, asking: Promise<{ at: number; coins: Coin[] }> | null = null;
export async function coins() {
  if (last && Date.now() - last.at < 120_000) return last;
  asking ??= (async () => { const got = await Promise.allSettled([1, 2, 3, 4].map((p) => pools(ZEC_MINT, p))), pages = got.flatMap((g) => g.status === "fulfilled" ? [g.value] : []); if (got[0].status !== "fulfilled") throw got[0].reason; return (last = { at: Date.now(), coins: (await finish(readRows(pages))).filter((c) => !c.why) }); })().finally(() => { asking = null; });
  try { return await asking; } catch (e) { if (last && Date.now() - last.at < 3_600_000) return last; throw e; } // an older list, with its own time
}
/** One coin, also when it is not in the list right now. null = it has no pool with ZEC. */
export async function coin(mint: string): Promise<Coin | null> {
  const hit = (await coins().catch(() => null))?.coins.find((c) => c.mint === mint); if (hit) return hit;
  return (await finish(readRows([await pools(mint, 1)]).filter((r) => r.mint === mint)))[0] ?? null;
}
