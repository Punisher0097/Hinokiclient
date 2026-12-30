// Server only. Prices and how much ZEC sits in each pool. Every number keeps its source and its time. No source, no number.
import { good, num } from "./get.ts";
export type Price = { usd: number; change: number | null; sol: number; source: string; at: string };
export type Pool = { id: string; name: string; zec: number; share: number };
export type Pools = { pools: Pool[]; total: number; shielded: number; height: number; source: string; at: string };
export type Market = { price: Price | null; pools: Pools | null };
const NODE = "https://api.zecblock.com/v1/network/blockchain-info";
export const SHOWN = [["transparent", "Transparent"], ["sapling", "Sapling"], ["orchard", "Orchard"], ["ironwood", "Ironwood"]] as const;

export async function price(): Promise<Price> {
  try {
    const b = await good<Record<string, Record<string, number>>>("https://api.coingecko.com/api/v3/simple/price?ids=zcash,solana&vs_currencies=usd&include_24hr_change=true&include_last_updated_at=true", { name: "CoinGecko", next: { revalidate: 60 }, ms: 5000 });
    return { usd: num(b.zcash?.usd), change: num(b.zcash?.usd_24h_change), sol: num(b.solana?.usd), source: "CoinGecko", at: new Date(num(b.zcash?.last_updated_at) * 1000).toISOString() };
  } catch { // the swap route's own price list, without the change of the day
    const t = await good<{ blockchain: string; symbol: string; price: number; priceUpdatedAt: string; contractAddress?: string }[]>("https://1click.chaindefuser.com/v0/tokens", { name: "NEAR Intents", next: { revalidate: 60 } });
    const zec = t.find((x) => x.blockchain === "zec" && x.symbol === "ZEC"), sol = t.find((x) => x.blockchain === "sol" && x.symbol === "SOL" && !x.contractAddress);
    return { usd: num(zec?.price), change: null, sol: num(sol?.price), source: "NEAR Intents", at: new Date(zec!.priceUpdatedAt).toISOString() };
  }
}
export function readPools(body: unknown, at: string): Pools {
  const d = (body as { data?: { blocks?: unknown; valuePools?: { id: string; chainValue: unknown }[] } }).data, of = (id: string) => num(d?.valuePools?.find((p) => p.id === id)?.chainValue);
  const all = (d?.valuePools ?? []).map((p) => num(p.chainValue)), total = all.reduce((a, b) => a + b, 0); if (!(total > 1e6 && total < 21e6)) throw new Error("Not a Zcash total");
  const pools = SHOWN.map(([id, name]) => ({ id, name, zec: of(id), share: of(id) / total }));
  return { pools, total, shielded: of("sprout") + of("sapling") + of("orchard") + of("ironwood"), height: num(d?.blocks), source: "ZecBlock", at };
}
export async function pools(): Promise<Pools> {
  const body = await good<{ meta?: { timestamp?: string } }>(NODE, { name: "ZecBlock", next: { revalidate: 60 } }); return readPools(body, new Date().toISOString());
}
export async function market(): Promise<Market> { const [a, b] = await Promise.allSettled([price(), pools()]); return { price: a.status === "fulfilled" ? a.value : null, pools: b.status === "fulfilled" ? b.value : null }; }
