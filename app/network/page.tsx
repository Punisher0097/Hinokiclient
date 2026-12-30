import type { Metadata } from "next";
import { backing } from "@/lib/bridge.ts";
import { coins } from "@/lib/coins.ts";
import { features } from "@/lib/features.ts";
import { market } from "@/lib/market.ts";
import { perp } from "@/lib/perp.ts";
import { short, small } from "@/lib/amount.ts";
import { Change } from "@/ui/coins/bits.tsx";
import { Head } from "@/ui/Head.tsx";
import { Live } from "@/ui/Live.tsx";
import { Meter } from "@/ui/trade/Meter.tsx";
export const metadata: Metadata = { title: "Network" };
export const dynamic = "force-dynamic";
const hour = (t: string | number) => `${new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC`, none = <p className="note" role="status">The source does not answer, so there is no number.</p>;
export default async function Page() {
  const [m, p, b, c] = await Promise.all([market(), perp().catch(() => null), backing().catch(() => null), coins().catch(() => null)]), native = m.pools?.total;
  return <div className="page"><Head title="Network" stage={features.network}>Where ZEC is, and what it does right now.</Head><Live first={m} />
    <div className="grid-two"><Meter first={m} /><div className="stack-cards">
      <section className="card" aria-label="ZEC futures"><h2>ZEC futures</h2><p>The open futures market for ZEC on Hyperliquid. Only for reading, we do not offer it.</p>{p ? <><dl className="lines"><div><dt>Price</dt><dd>{small(p.price)} <Change n={p.day} /></dd></div><div><dt>24 h volume</dt><dd>{short(p.volume)}</dd></div><div><dt>Open positions</dt><dd>{short(p.open)}</dd></div><div><dt>Funding, each hour</dt><dd>{p.funding.toFixed(4)}%. {p.funding > 0 ? "Longs pay shorts" : p.funding < 0 ? "Shorts pay longs" : "Nobody pays"}</dd></div></dl><p className="note">Hyperliquid, {hour(p.at)}.</p></> : none}</section>
      <section className="card" aria-label="ZEC on Solana"><h2>ZEC on Solana</h2><p>A token from NEAR&apos;s Omni Bridge, meant to be backed by native ZEC.</p>{b?.ok ? <><dl className="lines"><div><dt>Tokens</dt><dd>{b.supply.toLocaleString("en-US", { maximumFractionDigits: 0 })} ZEC</dd></div>{!!native && <div><dt>Share of all ZEC</dt><dd>{(b.supply / native * 100).toFixed(2)}%</dd></div>}{!!c?.coins.length && <div><dt>Coins with a busy ZEC pool</dt><dd><a href="/coins">{c.coins.length} in our list</a></dd></div>}</dl><p className="note">Solana, {hour(b.at)}.</p></> : b ? <p className="bad">{b.why}</p> : none}<a className="btn" href="/trade">Trade ZEC</a></section></div></div></div>;
}
