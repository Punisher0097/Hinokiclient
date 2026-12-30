"use client";
// What the site does, as wide panels: one is open, the others wait as strips. Point at one, focus it or press it. While the row is held on the screen, scrolling opens one after the other. On a phone all are open.
import { useEffect, useRef, useState } from "react";
import type { Stage } from "@/site.config.ts";
import { Label } from "@/ui/Head.tsx";
import { LIVELY } from "@/ui/Scroll.tsx";
export type Tool = { href: string; name: string; text: string; go: string; stage: Stage; sign: keyof typeof SIGNS };
const SIGNS = {
  trade: <path pathLength="1" d="M10 72 36 46l17 15 37-38M62 23h28v28" />,
  launch: <><path pathLength="1" d="M50 90V24M22 50l28-28 28 28" /><path pathLength="1" d="M22 90h56" /></>,
  swap: <path pathLength="1" d="M12 34h72M62 12l22 22-22 22M88 70H16M38 48 16 70l22 22" />,
  check: <><path pathLength="1" d="M88 42a40 40 0 1 1-20-27" /><path pathLength="1" d="m32 48 17 17 39-42" /></>,
};
export function Tools({ items }: { items: Tool[] }) {
  const [now, setNow] = useState(0), row = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const held = matchMedia(`${LIVELY} and (min-width: 861px)`), walk = row.current!.closest<HTMLElement>("[data-scene]")!; let last = -1;
    const look = () => { if (!held.matches) return; const r = walk.getBoundingClientRect(), p = -r.top / Math.max(1, r.height - innerHeight), i = Math.min(items.length - 1, Math.max(0, Math.floor(p * items.length))); if (i !== last) { last = i; setNow(i); } };
    look(); addEventListener("scroll", look, { passive: true }); return () => removeEventListener("scroll", look);
  }, [items.length]);
  return <ul className="tools-row" ref={row}>{items.map((t, i) => <li key={t.href} data-open={i === now} data-after={i > now} style={{ "--j": i, "--n": items.length } as React.CSSProperties} onPointerEnter={(e) => { if (e.pointerType === "mouse") setNow(i); }}>
    <button aria-label={`Show ${t.name}`} aria-expanded={i === now} aria-controls={`tool-${t.sign}`} onClick={() => setNow(i)} onFocus={() => setNow(i)}><svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{SIGNS[t.sign]}</svg><b>{t.name}</b></button>
    <div className="tool" id={`tool-${t.sign}`}><h3><svg className="sign" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{SIGNS[t.sign]}</svg>{t.name}</h3><p>{t.text}</p><div className="row"><a className="btn main" href={t.href}>{t.go}</a><Label stage={t.stage} /></div></div>
  </li>)}</ul>;
}
