// Server only. The ZEC market on Hyperliquid, a futures exchange. Numbers only: this site offers no futures. https://hyperliquid.gitbook.io (info endpoint, metaAndAssetCtxs)
import { good, num } from "./get.ts";
export type Perp = { price: number; day: number; volume: number; open: number; funding: number; at: string };
export function readPerp(body: unknown, at: string): Perp {
  const [meta, list] = body as [{ universe?: { name: string; isDelisted?: boolean }[] }, Record<string, unknown>[]], i = meta?.universe?.findIndex((u) => u.name === "ZEC" && !u.isDelisted) ?? -1, c = list?.[i]; if (i < 0 || !c) throw new Error("No ZEC market");
  const price = num(c.markPx), before = num(c.prevDayPx); if (!(price > 0 && before > 0)) throw new Error("No price"); return { price, day: (price / before - 1) * 100, volume: num(c.dayNtlVlm), open: num(c.openInterest) * price, funding: num(c.funding) * 100, at };
}
export async function perp(): Promise<Perp> { return readPerp(await good<unknown>(`${process.env.PERP_API_URL || "https://api.hyperliquid.xyz"}/info`, { name: "Hyperliquid", method: "POST", headers: { "content-type": "application/json" }, body: '{"type":"metaAndAssetCtxs"}', next: { revalidate: 60 }, most: 2_000_000 }), new Date().toISOString()); }
