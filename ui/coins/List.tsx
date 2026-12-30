"use client";
import Image from "next/image";
import { useState } from "react";
import type { Coin } from "@/lib/coins.ts";
import { short, small } from "@/lib/amount.ts";
export type Item = Pick<Coin, "mint" | "symbol" | "name" | "image" | "price" | "value" | "volume" | "change" | "born" | "same" | "fee">;
const SORTS = { volume: "Volume", value: "Market value", born: "Newest" } as const;
export const Pic = ({ coin, size = 44 }: { coin: { symbol: string; image: string | null }; size?: number }) => { const [bad, setBad] = useState(false); return <span className="pic" style={{ width: size, height: size }} aria-hidden="true">{coin.image && !bad ? <Image src={coin.image} alt="" width={size} height={size} onError={() => setBad(true)} /> : [...coin.symbol][0]}</span>; };
export const Change = ({ n }: { n: number | null }) => n === null ? null : <span data-up={n >= 0}>{n > 0 ? "+" : ""}{n.toFixed(Math.abs(n) >= 100 ? 0 : 1)}%</span>;
export function List({ coins }: { coins: Item[] }) {
  const [sort, setSort] = useState<keyof typeof SORTS>("volume"), [find, setFind] = useState(""), f = find.trim().toLowerCase();
  const list = coins.filter((c) => !f || c.symbol.toLowerCase().includes(f) || c.name.toLowerCase().includes(f) || c.mint.toLowerCase() === f).sort((a, b) => sort === "born" ? Date.parse(b.born ?? "0") - Date.parse(a.born ?? "0") : b[sort] - a[sort]);
  return <section className="card coins" aria-label="Coins with a ZEC pool">
    <div className="coins-top"><div className="tabs mini" role="group" aria-label="Sort by">{(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((s) => <button type="button" key={s} aria-pressed={sort === s} onClick={() => setSort(s)}>{SORTS[s]}</button>)}</div>
      <input type="search" aria-label="Find a coin" placeholder="Name, ticker or address" value={find} onChange={(e) => setFind(e.target.value.slice(0, 60))} spellCheck={false} autoCapitalize="none" autoCorrect="off" autoComplete="off" /></div>
    {list.length ? <ul>{list.map((c) => <li key={c.mint}><a href={`/coins/${c.mint}`}><Pic coin={c} />
      <span className="who-is"><b>{c.symbol}</b><small>{c.name}</small><small className="addr">{c.mint.slice(0, 4)}…{c.mint.slice(-4)}{c.same ? `, ${c.same} other${c.same > 1 ? "s" : ""} with this ticker` : ""}{c.fee ? `, ${c.fee}% transfer fee` : ""}</small></span>
      <span className="num"><b>{small(c.price)}</b><small><Change n={c.change} /></small></span><span className="num wide"><small>Market value</small>{short(c.value)}</span><span className="num wide"><small>24 h volume</small>{short(c.volume)}</span></a></li>)}</ul>
      : <p className="note" role="status">No coin in this list fits.</p>}</section>;
}
