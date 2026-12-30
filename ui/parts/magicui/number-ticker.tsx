"use client";
// Magic UI, Number Ticker, MIT. https://magicui.design/docs/components/number-ticker
// Changed: no library. It starts at the true number, not at 0, and moves only when the number changes.
import { useEffect, useRef } from "react";
export function NumberTicker({ value, decimals = 0, prefix = "", suffix = "" }: { value: number; decimals?: number; prefix?: string; suffix?: string }) {
  const el = useRef<HTMLSpanElement>(null), shown = useRef(value);
  const say = (n: number) => prefix + n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;
  useEffect(() => {
    const from = shown.current, start = performance.now(); let raf = 0;
    if (from === value || matchMedia("(prefers-reduced-motion: reduce)").matches) { shown.current = value; if (el.current) el.current.textContent = say(value); return; }
    const step = (t: number) => { const k = Math.min(1, (t - start) / 700), n = from + (value - from) * (1 - (1 - k) ** 4); shown.current = n; if (el.current) el.current.textContent = say(k === 1 ? value : n); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  });
  return <span ref={el} className="ticker" suppressHydrationWarning>{say(value)}</span>;
}
