"use client";
// Candles by TradingView's Lightweight Charts (Apache-2.0, its logo stays in the corner). Drag to move, wheel or pinch to zoom, double click to see all.
import { useEffect, useRef, useState } from "react";
import type { IChartApi, ISeriesApi, UTCTimestamp } from "lightweight-charts";
import { short, small } from "@/lib/amount.ts";
import { type Candle, candlesUrl, direct, readCandles } from "@/lib/gecko.ts";
import { look } from "@/lib/look.ts";
import { useLive } from "@/ui/coins/useLive.ts";
export const TIMES = ["1m", "5m", "15m", "1h", "4h", "1d"] as const; type Step = (typeof TIMES)[number];
const UP = look["--green"], DOWN = look["--petal"], local = (t: number, long: boolean) => new Date(t * 1000).toLocaleString("en-GB", long ? { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" } : { hour: "2-digit", minute: "2-digit" });
export function Candles({ mint, pool, symbol, price, onPrice }: { mint: string; pool: string; symbol: string; price: number; onPrice: (p: { mint: string; price: number }) => void }) {
  const [step, setStep] = useState<Step>("15m"), { data, error } = useLive<{ candles: Candle[] }>(`/api/coins/candles?mint=${mint}&step=${step}`, 45_000, null, async () => ({ candles: readCandles(await direct(candlesUrl(pool, mint, step))) })), [at, setAt] = useState<number | null>(null), box = useRef<HTMLDivElement>(null), chart = useRef<{ c: IChartApi; k: ISeriesApi<"Candlestick">; v: ISeriesApi<"Histogram"> } | null>(null), [ready, setReady] = useState(false), shown = useRef("");
  const list = data?.candles ?? null;
  useEffect(() => {
    let gone = false;
    import("lightweight-charts").then(({ createChart, CandlestickSeries, HistogramSeries, CrosshairMode }) => {
      if (gone || !box.current) return; const font = getComputedStyle(document.body).fontFamily;
      const c = createChart(box.current, { autoSize: true, layout: { background: { color: "transparent" }, textColor: "#555b4b", fontFamily: font, fontSize: 12 }, grid: { vertLines: { visible: false }, horzLines: { color: "rgba(40,54,12,.08)" } }, crosshair: { mode: CrosshairMode.Magnet, vertLine: { color: "rgba(77,106,16,.5)", labelBackgroundColor: look["--accent"] }, horzLine: { color: "rgba(77,106,16,.5)", labelBackgroundColor: look["--accent"] } },
        rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.08, bottom: 0.24 } }, timeScale: { borderVisible: false, timeVisible: true, rightOffset: 3, minBarSpacing: 1.5, tickMarkFormatter: (t: UTCTimestamp, type: number) => type < 3 ? new Date(t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : local(t, false) }, localization: { priceFormatter: small, timeFormatter: (t: UTCTimestamp) => local(t, true) }, handleScroll: { vertTouchDrag: false } });
      const v = c.addSeries(HistogramSeries, { priceScaleId: "", priceFormat: { type: "volume" }, lastValueVisible: false, priceLineVisible: false }); v.priceScale().applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } });
      const k = c.addSeries(CandlestickSeries, { upColor: UP, downColor: DOWN, wickUpColor: UP, wickDownColor: DOWN, borderVisible: false, priceFormat: { type: "custom", formatter: small, minMove: 1e-14 } });
      c.subscribeCrosshairMove((p) => setAt(p.time === undefined ? null : Number(p.time))); chart.current = { c, k, v }; setReady(true);
    }).catch(() => {});
    return () => { gone = true; chart.current?.c.remove(); chart.current = null; };
  }, []);
  useEffect(() => {
    const h = chart.current; if (!ready || !h) return; const key = `${mint} ${step}`;
    h.k.setData((list ?? []).map(([t, open, high, low, close]) => ({ time: t as UTCTimestamp, open, high, low, close }))); h.v.setData((list ?? []).map(([t, open, , , close, value]) => ({ time: t as UTCTimestamp, value, color: close >= open ? "rgba(111,154,12,.32)" : "rgba(238,95,146,.32)" })));
    if (list?.length && shown.current !== key) { shown.current = key; h.k.priceScale().applyOptions({ autoScale: true }); const n = Math.max(24, Math.floor(box.current!.clientWidth / 9)); if (list.length <= n) h.c.timeScale().fitContent(); else h.c.timeScale().setVisibleLogicalRange({ from: list.length - n, to: list.length + 3 }); }
  }, [ready, list, mint, step]);
  const close = list?.at(-1)?.[4], old = !!close && (close / price > 1.25 || close / price < 0.8); useEffect(() => { if (close && !old) onPrice({ mint, price: close }); }, [close, old, mint, onPrice]);
  const c = (at !== null && list?.find((x) => x[0] === at)) || list?.at(-1), up = c ? c[4] >= c[1] : true;
  return <section className="candles" aria-label={`${symbol} price chart`}>
    <div className="candles-top"><div className="tabs mini" role="group" aria-label="Time of one candle">{TIMES.map((t) => <button type="button" key={t} aria-pressed={t === step} onClick={() => setStep(t)}>{t}</button>)}</div>
      <p className="ohlc" data-up={up}>{c ? <><span>Open <b>{small(c[1])}</b></span><span>High <b>{small(c[2])}</b></span><span>Low <b>{small(c[3])}</b></span><span>Close <b>{small(c[4])}</b></span><span>Volume <b>{short(c[5])}</b></span></> : "\u00a0"}</p></div>
    {old && <p className="candles-old" role="status">This chart is behind. Its source stopped at {local(list!.at(-1)![0], true)}. The price above is current.</p>}
    <div className="candles-box" ref={box} onDoubleClick={() => chart.current?.c.timeScale().fitContent()} role="img" aria-label={list?.length ? `${list.length} candles of ${step}. Last price ${small(list.at(-1)![4])}.` : "Price chart"} />
    {!list?.length && <p className="note candles-note" role="status">{error || (list ? "Nobody traded in this time. Try longer candles." : "Loading the chart…")}</p>}
  </section>;
}
