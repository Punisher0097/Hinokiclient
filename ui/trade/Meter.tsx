"use client";
// How much ZEC sits in each pool. Without a source there is no number.
import type { Market } from "@/lib/market.ts";
import { useMarket } from "@/ui/Live.tsx";
const NOTE: Record<string, string> = { transparent: "Public", sapling: "Shielded, closed for new funds", orchard: "Shielded", ironwood: "Shielded, newest" };
export function Meter({ first }: { first: Market }) {
  const q = useMarket(first)?.pools;
  return <section className="card meter" aria-label="Quantum meter"><h2>Quantum meter</h2><p>Where ZEC sits today. No pool uses quantum-safe proofs yet.</p>
    {q ? <><ul>{q.pools.map((p) => <li key={p.id}><div><b>{p.name}</b><span>{Math.round(p.zec).toLocaleString("en-US")} ZEC</span></div><i aria-hidden="true"><i style={{ transform: `scaleX(${p.share})` }} /></i><div><small>{NOTE[p.id]}</small><small>{(p.share * 100).toFixed(1)}%</small></div></li>)}</ul>
      <p className="note" suppressHydrationWarning>Block {q.height.toLocaleString("en-US")}, read from <a href="https://zecblock.com/docs.md" target="_blank" rel="noreferrer">{q.source}</a> at {new Date(q.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC. The rest is in Sprout, the oldest pool.</p></>
      : <p className="note" role="status">The source does not answer, so there is no number.</p>}</section>;
}
