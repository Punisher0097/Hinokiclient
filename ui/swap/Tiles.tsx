"use client";
// The two halves of a swap with the flip button between them, and the live price.
import { useEffect, useRef, useState } from "react";
import { rough, toUnits, usd } from "@/lib/amount.ts";
import { about, ASSETS, isAsset, type Asset } from "@/lib/assets.ts";
import { call, words } from "@/lib/send.ts";
import { PREVIEW, type Quote } from "@/lib/swap.ts";

const SIGN: Record<string, string> = { USDC: "$", USDT: "₮", BTC: "₿", ETH: "Ξ", DOGE: "Ð", LTC: "Ł" };
export const Coin = ({ asset }: { asset: string }) => { const s = about(asset).symbol; return <i className="coin" data-coin={isAsset(asset) ? s : "other"} aria-hidden="true">{(isAsset(asset) && SIGN[s]) || [...s][0]?.toUpperCase()}</i>; };
export type Shown = { amountOut: string; minOut: string; usdIn: number; usdOut: number };
export type Price<Q = Shown> = { quote: Q | null; error: string; busy: boolean };
/** Asks again and again for as long as the question (the key) stays the same and the page is visible. */
export function useAsk<Q>(key: string, get: () => Promise<Q>, every = 20_000): Price<Q> {
  const [p, setP] = useState<Price<Q> & { key: string }>({ quote: null, error: "", busy: false, key: "" });
  useEffect(() => {
    if (!key) return; let live = true, t: ReturnType<typeof setTimeout>;
    const ask = async () => {
      if (document.hidden) { t = setTimeout(ask, 3000); return; }
      try { const quote = await get(); if (live) setP({ quote, error: "", busy: false, key }); }
      catch (e) { if (live) setP({ quote: null, error: words(e), busy: false, key }); } if (live) t = setTimeout(ask, every);
    };
    t = setTimeout(ask, 350); return () => { live = false; clearTimeout(t); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return !key ? { quote: null, error: "", busy: false } : p.key === key ? p : { quote: null, error: "", busy: true };
}
/** A price without obligation. It is asked with stand-in addresses, never with those of the visitor. */
export const usePrice = (from: Asset, to: Asset, units: bigint | null, slippage = 100, on = true) => useAsk(units && units > 0n && on ? `${from} ${to} ${units} ${slippage}` : "",
  () => call<Quote>("/api/swap/quote", { dry: true, from, to, amount: String(units), recipient: PREVIEW[ASSETS[to].chain], refund: PREVIEW[ASSETS[from].chain], slippage }));
export function Tiles<A extends string>({ from, to, amount, onAmount, onFlip, coins, onCoin, price, balance, onMax }: { from: string; to: string; amount: string; onAmount: (s: string) => void; onFlip: () => void; coins: readonly A[]; onCoin: (a: A) => void; price: Price; balance?: string | null; onMax?: () => void }) {
  const turns = useRef(0), icon = useRef<SVGSVGElement>(null), q = price.quote, F = about(from), T = about(to), wrong = amount !== "" && toUnits(amount, F.decimals) === null, places = [...new Set(coins.map((c) => about(c).place))];
  const pick = (a: string, what: string) => !coins.includes(a as A) || coins.length < 2 ? <span className="pill"><Coin asset={a} /><b>{about(a).symbol}</b></span>
    : <label className="pill choose"><Coin asset={a} /><b aria-hidden="true">{about(a).symbol}</b><select aria-label={what} value={a} onChange={(e) => onCoin(e.target.value as A)}>{places.map((p) => <optgroup key={p} label={p}>{coins.filter((c) => about(c).place === p).map((c) => <option key={c} value={c}>{about(c).symbol}{places.length > 1 ? ` on ${p}` : ""}</option>)}</optgroup>)}</select><svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="m2 3.5 3 3 3-3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></label>;
  return <div className="tiles">
    <div className="tile"><div className="tile-top"><span>You pay</span>{balance != null && <span>Balance {balance}{onMax && <button type="button" className="max" onClick={onMax}>Max</button>}</span>}</div>
      <div className="tile-main"><input aria-label={`Amount in ${F.symbol}`} aria-invalid={wrong} inputMode="decimal" enterKeyHint="done" autoComplete="off" placeholder="0" maxLength={24} value={amount} onChange={(e) => onAmount(e.target.value.replace(",", ".").replace(/[^\d.]/g, ""))} />{pick(from, "Pay with")}</div>
      <div className="tile-sub"><span>{q ? usd(q.usdIn) : "\u00a0"}</span><span>on {F.place}</span></div></div>
    <button type="button" className="flip" aria-label="Change direction" onClick={() => { turns.current += 1; if (icon.current) icon.current.style.transform = `rotate(${turns.current * 180}deg)`; onFlip(); }}><svg ref={icon} width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5.5 3v11m0 0L2.5 11m3 3 3-3M12.5 15V4m0 0-3 3m3-3 3 3" /></svg></button>
    <div className="tile"><div className="tile-top"><span>You receive, about</span></div>
      <div className="tile-main"><output className={`big${price.busy ? " waiting" : ""}${q && rough(q.amountOut, T.decimals).length > 8 ? " long" : ""}`} aria-live="polite">{q ? rough(q.amountOut, T.decimals) : "0"}</output>{pick(to, "Receive")}</div>
      <div className="tile-sub"><span>{q ? usd(q.usdOut) : "\u00a0"}</span><span>on {T.place}</span></div></div>
  </div>;
}
