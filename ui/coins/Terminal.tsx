"use client";
// All coins with a ZEC pool on one screen: the list, the chart, the trades, and what Solana says about the coin. Picking a coin changes the address, but not the page.
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { short, small } from "@/lib/amount.ts";
import type { Coin } from "@/lib/coins.ts";
import { checks } from "@/lib/garden.ts";
import { saved as readSaved, star } from "@/lib/device.ts";
import { Copy } from "@/ui/Copy.tsx";
import { Label } from "@/ui/Head.tsx";
import type { Stage } from "@/site.config.ts";
import { age, Change } from "@/ui/coins/bits.tsx";
import { Candles } from "@/ui/coins/Candles.tsx";
import { Flower } from "@/ui/coins/Flower.tsx";
import { Garden } from "@/ui/coins/Garden.tsx";
import { Deals } from "@/ui/coins/Deals.tsx";
import { useLive } from "@/ui/coins/useLive.ts";
import { Trade } from "@/ui/trade/Trade.tsx";
type Data = { at: number; coins: Coin[] };
const TABS = { hot: ["Active", "Most trades in the last hour"], born: ["New", "Newest pool first"], volume: ["Volume", "Highest volume in 24 hours"], saved: ["Saved", "Your stars, kept in this browser"] } as const; type Tab = keyof typeof TABS;
const Star = ({ on }: { on: boolean }) => <svg width="18" height="18" viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="m12 3.2 2.7 5.6 6.1.8-4.5 4.2 1.2 6.1-5.5-3-5.5 3 1.2-6.1L3.200 9.6l6.100-.8z" /></svg>;
export function Terminal({ first, one, stage, ours }: { first: Data | null; one: Coin | null; stage: Stage; ours: boolean }) {
  const path = usePathname(), asked = path.split("/")[2] ?? "", { data, error } = useLive<Data>("/api/coins", 60_000, first), coins = useMemo(() => data?.coins ?? [], [data]);
  const [tab, setTab] = useState<Tab>("hot"), [find, setFind] = useState(""), [stars, setStars] = useState<string[]>([]), [now, setNow] = useState(0), [last, setLast] = useState<{ mint: string; price: number } | null>(null), search = useRef<HTMLInputElement>(null), list = useRef<HTMLUListElement>(null), top = useRef<HTMLDivElement>(null);
  useEffect(() => { setStars(readSaved()); setNow(Date.now()); const key = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (e.key === "/" && !e.metaKey && !e.ctrlKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) { e.preventDefault(); search.current?.focus(); } }; addEventListener("keydown", key); return () => removeEventListener("keydown", key); }, []);
  const f = find.trim().toLowerCase(), hot = useMemo(() => [...coins].sort((a, b) => (b.moves?.hour ?? 0) - (a.moves?.hour ?? 0) || b.volume - a.volume), [coins]);
  const rows = useMemo(() => { if (f) return coins.filter((c) => c.symbol.toLowerCase().includes(f) || c.name.toLowerCase().includes(f) || c.mint.toLowerCase() === f); if (tab === "hot") return hot; if (tab === "saved") return coins.filter((c) => stars.includes(c.mint)); return [...coins].sort((a, b) => tab === "born" ? Date.parse(b.born ?? "0") - Date.parse(a.born ?? "0") : b.volume - a.volume); }, [coins, hot, tab, f, stars]);
  const c = asked ? coins.find((x) => x.mint === asked) ?? (one?.mint === asked ? one : null) : null;
  useEffect(() => { if (c && asked) document.title = `${c.symbol} ${small(c.price)} | Hinoki Terminal`; }, [c, asked]);
  const pick = (e: React.MouseEvent, mint: string) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); if (mint !== asked) history.pushState(null, "", `/coins/${mint}`); if (matchMedia("(max-width: 860px)").matches) scrollTo({ top: 0, behavior: "instant" }); };
  const step = (e: React.KeyboardEvent) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; const all = [...list.current!.querySelectorAll<HTMLElement>("a")], i = all.indexOf(document.activeElement as HTMLElement); e.preventDefault(); all[Math.max(0, Math.min(all.length - 1, i + d))]?.focus(); };
  const price = c && last?.mint === c.mint && last.price / c.price < 1.25 && last.price / c.price > 0.8 ? last.price : c?.price ?? 0, m = c?.moves, sum = m ? m.buys + m.sells : 0;
  return <div className="term" data-picked={!!asked} ref={top}>
    <header className="term-top"><h1>ZEC coins <Label stage={stage} />{asked && <a className="btn small term-home" href="/coins" onClick={(e) => { e.preventDefault(); history.pushState(null, "", "/coins"); document.title = "ZEC coins | Hinoki Terminal"; }}>Garden</a>}</h1>
      <label className="term-find"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.600" /><path d="m10.500 10.500 3.500 3.500" /></svg><input ref={search} type="search" aria-label="Find a coin" placeholder="Name, ticker or address" value={find} onChange={(e) => setFind(e.target.value.slice(0, 60))} onKeyDown={(e) => { if (e.key === "Escape") { setFind(""); e.currentTarget.blur(); } else if (e.key === "Enter" && rows[0]) list.current?.querySelector("a")?.click(); else step(e); }} spellCheck={false} autoCapitalize="none" autoCorrect="off" autoComplete="off" /><kbd aria-hidden="true">/</kbd></label>
      <p className="note">{ours ? "Only the coin at the top of this site is ours." : "None of these coins is ours, also not the ones named Hinoki."} Anyone can copy a name.</p></header>
    <aside className="card term-list" aria-label="Coins"><div className="tabs mini" role="group" aria-label="Sort the list">{(Object.keys(TABS) as Tab[]).map((t) => <button type="button" key={t} title={TABS[t][1]} aria-pressed={!f && tab === t} onClick={() => { setFind(""); setTab(t); list.current?.scrollTo({ top: 0 }); }}>{TABS[t][0]}</button>)}</div>
      {rows.length ? <ul ref={list} onKeyDown={step}>{rows.map((r) => <li key={r.mint}><a href={`/coins/${r.mint}`} aria-current={c?.mint === r.mint ? "true" : undefined} onClick={(e) => pick(e, r.mint)}><Flower coin={r} size={42} /><span className="who-is"><b>{r.symbol}</b><small>{r.same || r.fee ? <i>{r.fee ? `${r.fee}% fee` : `${r.same + 1} with this name`}</i> : tab === "born" && now && r.born ? `${age(r.born, now)} old` : r.dex}</small></span><span className="num"><b>{small(r.price)}</b><small><Change n={r.moves?.change.h24} /></small></span><span className="num vol"><b>{short(r.volume)}</b><small>24 h vol</small></span></a></li>)}</ul>
        : <p className="note" role="status">{error && !coins.length ? error : f ? "No coin in this list fits." : tab === "saved" ? "Press the star next to a coin to keep it here." : "Loading…"}</p>}</aside>
    {!asked && <Garden coins={coins} pick={pick} />}
    {asked && <div className="term-main">{c ? <>
      <a className="btn small term-back" href="/coins" onClick={(e) => { e.preventDefault(); history.pushState(null, "", "/coins"); document.title = "ZEC coins | Hinoki Terminal"; }}>Back to the garden</a>
      <section className="card term-coin" aria-label={c.name}>
        <div className="term-name"><Flower coin={c} size={74} /><div><h2>{c.symbol} <span>/ ZEC</span></h2><p>{c.name === c.symbol ? "" : `${c.name}, `}{c.dex}{now && c.born ? `, ${age(c.born, now)} old` : ""}</p></div>
          <button type="button" className="star" aria-pressed={stars.includes(c.mint)} aria-label={stars.includes(c.mint) ? `Remove ${c.symbol} from Saved` : `Save ${c.symbol}`} onClick={() => setStars(star(c.mint))}><Star on={stars.includes(c.mint)} /></button>
          <p className="term-price"><b>{small(price)}</b><Change n={m?.change.h24} /></p></div>
        <dl className="term-facts"><div><dt>Market value</dt><dd>{short(c.value)}</dd></div><div><dt>24 h volume</dt><dd>{short(c.volume)}</dd></div><div><dt>In the pool</dt><dd>{c.liquidity ? short(c.liquidity) : "Not known"}</dd></div>
          {m && (["m5", "h1", "h6"] as const).map((k) => <div key={k}><dt>{{ m5: "5 min", h1: "1 hour", h6: "6 hours" }[k]}</dt><dd>{m.change[k] === null ? "None" : <Change n={m.change[k]} />}</dd></div>)}
          {!!sum && <div className="sides"><dt>Buys and sells, 24 h</dt><dd>{m!.buys.toLocaleString("en-US")} / {m!.sells.toLocaleString("en-US")}<i aria-hidden="true"><i style={{ transform: `scaleX(${m!.buys / sum})` }} /></i></dd></div>}</dl>
        <Candles mint={c.mint} pool={c.pool} symbol={c.symbol} price={c.price} onPrice={setLast} /></section>
      <div className="card"><Deals key={c.mint} mint={c.mint} pool={c.pool} symbol={c.symbol} /></div></> : <section className="card"><h2>{asked ? "This coin is not here" : "No list right now"}</h2><p role="status">{asked ? "It has no pool with ZEC, or the source does not answer." : error || "The source does not answer. Try again in a minute."}</p></section>}</div>}
    {c && <div className="term-side">{c.why ? <section className="card trade"><h2>Not offered here</h2><p>{c.why}</p></section> : <Trade key={c.mint} token={c} />}
      <section className="card term-check" aria-label="What Solana says"><h2>{checks(c).filter((k) => k.ok).length} of 5 petals</h2><p className="note">One petal for each thing we read on Solana.</p><ul>
        {checks(c).map((k) => <li key={k.text} data-ok={k.ok}>{k.text}</li>)}</ul>
        <p className="note">This says nothing about the price. We did not test the coin, and most new coins lose their value.</p><code className="addr">{c.mint}</code><div className="row"><Copy text={c.mint} what="the coin address">Copy address</Copy><a className="btn small" href={`https://explorer.solana.com/address/${c.mint}`} target="_blank" rel="noreferrer">Explorer</a></div></section></div>}
    <p className="note term-foot">Up to 80 of the busiest ZEC pools on Solana. Pools, candles and trades from GeckoTerminal, prices from Jupiter, changes and counts from DEX Screener, rules from Solana{data ? `. List read at ${new Date(data.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC` : ""}.</p></div>;
}
