"use client";
import { useEffect, useState } from "react"; import { onX } from "@/lib/byte.ts"; import { Copy } from "@/ui/Copy.tsx";
type Coin = { mint: string; name: string; symbol: string };
/** The card for a new coin. The picture comes from our server once the coin is on its list. Until then, and without a list, the same facts stand here as text. */
export function CoinShare({ coin, listed = false }: { coin: Coin; listed?: boolean }) {
  const [here, setHere] = useState(listed), page = `/launched/${coin.mint}`, link = `${typeof location === "undefined" ? "" : location.origin}${page}`, pump = `https://pump.fun/coin/${coin.mint}`;
  useEffect(() => { if (here) return; let live = true, n = 0, t: ReturnType<typeof setTimeout>; const look = async () => { const r = await fetch(`${page}/opengraph-image`).catch(() => null); if (!live) return; if (r?.ok) return setHere(true); if (++n < 5) t = setTimeout(look, 3000); }; look(); return () => { live = false; clearTimeout(t); }; }, [page, here]);
  const text = `${coin.name} ($${coin.symbol})\nLaunched with Hinoki Terminal\n${coin.mint}`;
  return <section className="coin-share" aria-label="Share card">{here ? <img className="byte-card" src={`${page}/opengraph-image`} width="1200" height="630" alt={`${coin.name}, $${coin.symbol}, launched with Hinoki Terminal. ${coin.mint}`} /> : <div className="byte-card coin-plain"><small>Launched with Hinoki Terminal</small><b>{coin.name}</b><span>${coin.symbol}</span><code>{coin.mint}</code></div>}
    <div className="row"><a className="btn" href={onX(text, here ? link : pump)} target="_blank" rel="noreferrer">Post on X</a><Copy text={here ? link : pump} className="btn" what="the link to this coin">Copy link</Copy>{listed && <><Copy text={coin.mint} className="btn" what="the coin address">Copy coin address</Copy><a className="btn" href={pump} target="_blank" rel="noreferrer">See it on pump.fun</a></>}</div></section>;
}
