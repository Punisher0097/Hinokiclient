"use client";
import { useEffect, useRef, useState } from "react";
import { small, usd } from "@/lib/amount.ts";
import { type Deal, dealsUrl, direct, readDeals } from "@/lib/gecko.ts";
import { age } from "@/ui/coins/bits.tsx";
import { useLive } from "@/ui/coins/useLive.ts";
const many = (n: number) => n.toLocaleString("en-US", n >= 1000 ? { notation: "compact", maximumFractionDigits: 1 } : { maximumSignificantDigits: 4 });
/** The newest trades in the coin's deepest ZEC pool. The bar behind a row shows how large it is next to the others. */
export function Deals({ mint, pool, symbol }: { mint: string; pool: string; symbol: string }) {
  const { data, error } = useLive<{ deals: Deal[] }>(`/api/coins/trades?mint=${mint}`, 25_000, null, async () => ({ deals: readDeals(await direct(dealsUrl(pool, mint)), mint) })), [now, setNow] = useState(0), known = useRef<{ mint: string; tx: Set<string> }>({ mint: "", tx: new Set() }), list = data?.deals;
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(t); }, []);
  const old = known.current.mint === mint ? known.current.tx : null; useEffect(() => { if (list) known.current = { mint, tx: new Set(list.map((d) => d.tx)) }; }, [list, mint]);
  const top = Math.max(1, ...(list ?? []).map((d) => d.usd));
  return <section className="deals" aria-label="Newest trades"><h2>Trades</h2>
    {list?.length ? <div className="deals-table" tabIndex={0} role="region" aria-label="Table of trades"><table><thead><tr><th>Side</th><th>Value</th><th>{symbol}</th><th>Price</th><th>Age</th></tr></thead><tbody>{list.map((d, i) => <tr key={`${d.tx}${i}`} data-buy={d.buy} data-new={!!old && !old.has(d.tx)} style={{ "--w": Math.sqrt(d.usd / top).toFixed(3) } as React.CSSProperties}><td>{d.buy ? "Buy" : "Sell"}</td><td>{usd(d.usd)}</td><td>{many(d.coins)}</td><td>{small(d.price)}</td><td><a href={`https://explorer.solana.com/tx/${d.tx}`} target="_blank" rel="noreferrer" aria-label="See this trade on Solana Explorer">{now ? age(d.at, now) : ""}</a></td></tr>)}</tbody></table></div>
      : <p className="note" role="status">{error || (list ? "No trades in the last 24 hours." : "Loading trades…")}</p>}</section>;
}
