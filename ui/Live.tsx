"use client";
import { useEffect, useState } from "react";
import type { Market } from "@/lib/market.ts";
import { NumberTicker } from "@/ui/parts/magicui/number-ticker.tsx";
/** Looks again every minute while the page is visible. The first numbers come with the page. */
export function useMarket(first: Market | null) {
  const [m, setM] = useState(first);
  useEffect(() => { const look = () => { if (!document.hidden) fetch("/api/market").then((r) => r.ok ? r.json() : null).then((b) => { if (b) setM((old) => ({ price: b.price ?? old?.price ?? null, pools: b.pools ?? old?.pools ?? null })); }).catch(() => {}); }; look(); const t = setInterval(look, 60_000); return () => clearInterval(t); }, []);
  return m;
}
const hour = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
export function Live({ first }: { first: Market }) {
  const m = useMarket(first)!, p = m.price, q = m.pools;
  return <section className="numbers" aria-label="Live ZEC numbers">
    <dl>
      <div><dt>ZEC price</dt><dd>{p ? <NumberTicker value={p.usd} decimals={2} prefix="$" /> : "No data"}</dd></div>
      <div><dt>Last 24 hours</dt><dd>{p?.change != null ? <NumberTicker value={p.change} decimals={2} prefix={p.change > 0 ? "+" : ""} suffix="%" /> : "No data"}</dd></div>
      <div><dt>Shielded ZEC</dt><dd>{q ? <NumberTicker value={q.shielded / 1e6} decimals={3} suffix="M" /> : "No data"}</dd></div>
      <div><dt>Zcash block</dt><dd>{q ? <NumberTicker value={q.height} /> : "No data"}</dd></div>
    </dl>
    <p className="note" suppressHydrationWarning>{[p && `Price: ${p.source}, ${hour(p.at)} UTC`, q && `Chain: ${q.source}, ${hour(q.at)} UTC`].filter(Boolean).join(". ") || "The sources do not answer right now."}</p>
  </section>;
}
