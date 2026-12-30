"use client";
// The price of ZEC on Solana. One line, one axis. Pointer or arrow keys read a single point; a table holds the same numbers.
import { useEffect, useId, useRef, useState } from "react";
import { type Chart as Data, type Range, RANGES, ticks } from "@/lib/chart.ts";
import { call, words } from "@/lib/send.ts";
const L = 8, T = 14, B = 26, money = (n: number) => `$${n.toLocaleString("en-US", n >= 100 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumSignificantDigits: 4 })}`;
const when = (t: number, r: Range, long = false) => new Date(t * 1000).toLocaleString("en-GB", long ? { day: "numeric", month: "short", ...(r === "1Y" ? { year: "numeric" } : { hour: "2-digit", minute: "2-digit" }) } : r === "1D" ? { hour: "2-digit", minute: "2-digit" } : r === "1Y" ? { month: "short", year: "2-digit" } : { day: "numeric", month: "short" });
export function Chart({ token }: { token?: { mint: string; symbol: string } }) {
  const [range, setRange] = useState<Range>("1W"), [d, setD] = useState<Data | null>(null), [error, setError] = useState(""), [w, setW] = useState(0), [at, setAt] = useState<number | null>(null), box = useRef<HTMLDivElement>(null), id = useId();
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width))); o.observe(box.current!); return () => o.disconnect(); }, []);
  useEffect(() => { let live = true, again: ReturnType<typeof setTimeout>; setAt(null); const get = () => { if (!document.hidden) call<Data>(`/api/chart?range=${range}${token ? `&mint=${token.mint}` : ""}`).then((x) => { if (live) { setD(x); setError(""); } }).catch((e) => { if (live) { setError(words(e)); clearTimeout(again); again = setTimeout(get, 9000); } }); }; get(); const t = setInterval(get, 60_000); return () => { live = false; clearInterval(t); clearTimeout(again); }; }, [range, token?.mint]); // eslint-disable-line react-hooks/exhaustive-deps
  const h = w < 520 ? 240 : 320, p = d?.points ?? [], ready = w > 0 && p.length > 1, lows = p.map((x) => x[1]), lo = Math.min(...lows), hi = Math.max(...lows), pad = (hi - lo || hi) * 0.08, y0 = lo - pad, y1 = hi + pad, t0 = p[0]?.[0] ?? 0, t1 = p.at(-1)?.[0] ?? 1;
  const R = y1 < 0.001 ? 96 : y1 < 1 ? 72 : 58, x = (t: number) => L + (t - t0) / (t1 - t0 || 1) * (w - L - R), y = (v: number) => T + (y1 - v) / (y1 - y0) * (h - T - B), line = ready ? p.map(([t, v], i) => `${i ? "L" : "M"}${x(t).toFixed(1)} ${y(v).toFixed(1)}`).join("") : "", last = p.at(-1), now = at === null ? null : p[at], shown = now ?? last, change = last ? (last[1] / p[0][1] - 1) * 100 : 0;
  const find = (px: number) => { const t = t0 + (px - L) / (w - L - R) * (t1 - t0); let best = 0; p.forEach(([a], i) => { if (Math.abs(a - t) < Math.abs(p[best][0] - t)) best = i; }); setAt(best); };
  const marks = ready ? (w < 520 ? [1, 3, 5].map((i) => i / 6) : [1, 3, 5, 7, 9].map((i) => i / 10)).map((f) => t0 + (t1 - t0) * f) : [];
  return <section className="card chart" aria-label={`${token?.symbol ?? "ZEC"} price on Solana`}>
    <div className="chart-top"><div><h2>{token ? "Price" : "ZEC on Solana"}</h2><p className="price"><b>{shown ? money(shown[1]) : "\u00a0"}</b> <span>{now ? when(now[0], d!.range, true) : last ? `${change > 0 ? "+" : ""}${change.toFixed(2)}% in ${{ "1D": "a day", "1W": "a week", "1M": "a month", "1Y": "the time shown" }[d!.range]}` : ""}</span></p></div>
      <div className="tabs mini" role="group" aria-label="Time">{(Object.keys(RANGES) as Range[]).map((r) => <button type="button" key={r} aria-pressed={r === range} onClick={() => setRange(r)}>{r}</button>)}</div></div>
    <div ref={box} className="plot" style={{ height: h }} data-stale={!!d && d.range !== range}>
      {ready ? <svg width={w} height={h} role="img" aria-labelledby={id} tabIndex={0} onPointerMove={(e) => find(e.clientX - e.currentTarget.getBoundingClientRect().left)} onPointerDown={(e) => find(e.clientX - e.currentTarget.getBoundingClientRect().left)} onPointerLeave={(e) => { if (e.pointerType === "mouse") setAt(null); }} onBlur={() => setAt(null)}
          onKeyDown={(e) => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); setAt(Math.max(0, Math.min(p.length - 1, (at ?? p.length - 1) + s))); } else if (e.key === "Escape") setAt(null); }}>
          <title id={id}>{`${token?.symbol ?? "ZEC"} price in US dollars, from ${money(p[0][1])} to ${money(last![1])}. Lowest ${money(lo)}, highest ${money(hi)}.`}</title>
          {ticks(y0, y1).filter((v) => y(v) > T - 4 && y(v) < h - B - 4).map((v) => <g key={v}><line x1={L} x2={w - R} y1={y(v)} y2={y(v)} className="grid" /><text x={w - R + 8} y={y(v) + 4}>{`$${v.toLocaleString("en-US", { maximumSignificantDigits: v < 1 ? 3 : 8 })}`}</text></g>)}
          {marks.map((t) => <text key={t} x={x(t)} y={h - 6} textAnchor="middle">{when(t, d!.range)}</text>)}
          <path d={`${line}L${x(t1)} ${h - B}L${x(t0)} ${h - B}Z`} className="area" /><path d={line} className="line" />
          {now && <line x1={x(now[0])} x2={x(now[0])} y1={T} y2={h - B} className="cross" />}<circle cx={x(shown![0])} cy={y(shown![1])} r="5" className="dot" /></svg>
        : <p className="note" role="status">{error || "Loading the chart…"}</p>}</div>
    <div className="chart-foot"><p className="note">{d ? `${token ? `Deepest ZEC pool of ${token.symbol}` : "Orca pool ZEC/USDC"}, read through GeckoTerminal at ${new Date(d.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}.` : "\u00a0"}{error && d ? ` ${error}` : ""}</p>
      {d && <details className="how"><summary>Show as a table</summary><div className="table"><table><thead><tr><th>Time</th><th>Price</th></tr></thead><tbody>{p.filter((_, i) => (p.length - 1 - i) % Math.ceil(p.length / 24) === 0).reverse().map(([t, v]) => <tr key={t}><td>{when(t, d.range, true)}</td><td>{money(v)}</td></tr>)}</tbody></table></div></details>}</div>
  </section>;
}
