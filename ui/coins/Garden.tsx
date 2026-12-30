"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { short, small } from "@/lib/amount.ts";
import type { Coin } from "@/lib/coins.ts";
import { checks, garden, thick } from "@/lib/garden.ts";
import { Change } from "@/ui/coins/bits.tsx";
import { Flower } from "@/ui/coins/Flower.tsx";
import type { Tree } from "@/ui/coins/tree.ts";
export function Garden({ coins, pick }: { coins: Coin[]; pick: (e: React.MouseEvent, mint: string) => void }) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLDivElement>(null), links = useRef<(HTMLAnchorElement | null)[]>([]), tree = useRef<Tree | null>(null), [s, setS] = useState<[number, number] | null>(null), [look, setLook] = useState<"wait" | "deep" | "flat">("wait");
  useEffect(() => { const o = new ResizeObserver(([e]) => setS([Math.round(e.contentRect.width), Math.round(e.contentRect.height)])); o.observe(box.current!); return () => o.disconnect(); }, []);
  const g = useMemo(() => s && s[0] > 0 ? garden(coins, s[0], s[1]) : null, [coins, s]), latest = useRef(g); latest.current = g;
  const fill = (t: Tree) => { const n = latest.current; if (n && s) t.set(n.blooms.map((b) => ({ x: b.x, y: b.y, size: b.size, root: b.root, ok: checks(b.coin).map((c) => c.ok) })), n.line, (x) => thick(x, s[0])); };
  // A new size gets a new canvas; new numbers only move what is there.
  useEffect(() => {
    if (!s || !s[0]) return; let gone = false; const slow = setTimeout(() => setLook((l) => l === "wait" ? "flat" : l), 3000), el = document.createElement("canvas"); canvas.current!.replaceChildren(el);
    import("@/ui/coins/tree.ts").then(({ plant }) => { if (gone) return; const t = plant(el, s[0], s[1], matchMedia("(prefers-reduced-motion: reduce)").matches, (at) => at.forEach(([x, y], i) => { const a = links.current[i]; if (a) a.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px)`; })); el.addEventListener("webglcontextlost", () => { if (!gone) setLook("flat"); }); tree.current = t; fill(t); setLook("deep"); }).catch(() => { if (!gone) setLook("flat"); });
    return () => { gone = true; clearTimeout(slow); tree.current?.stop(); tree.current = null; };
  }, [s]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (tree.current) fill(tree.current); }, [g]); // eslint-disable-line react-hooks/exhaustive-deps
  const move = (e: React.PointerEvent) => { if (e.pointerType !== "mouse" || !s) return; const b = box.current!.getBoundingClientRect(); tree.current?.tilt(((e.clientX - b.left) / b.width) * 2 - 1, ((e.clientY - b.top) / b.height) * 2 - 1); };
  const wood = g && s ? (() => { const n = 40, at = Array.from({ length: n + 1 }, (_, i) => (i / n) * (s[0] - 8)), t = (x: number) => thick(x, s[0]) * 0.8; return `M${at.map((x) => `${x.toFixed(1)} ${(g.line(x) - t(x)).toFixed(1)}`).join("L")}L${[...at].reverse().map((x) => `${x.toFixed(1)} ${(g.line(x) + t(x)).toFixed(1)}`).join("L")}Z`; })() : "";
  return <section className="card garden" data-look={look} aria-label="All coins as a garden" onPointerMove={move} onPointerLeave={() => tree.current?.tilt(0, 0)}>
    <div className="garden-top"><h2>Every coin is a blossom</h2><ul><li>Above the branch: up in 24 hours. Below: down</li><li>Larger: more volume. Left: older, right: newer</li><li><svg viewBox="-22 -51 44 40" width="15" height="14" aria-hidden="true"><path d="M0-13C-17-20-22-39-8-49L0-42 8-49C22-39 17-20 0-13Z" data-ok="false" /></svg>Empty petal: a check on Solana it does not pass</li></ul></div>
    <div className="garden-box" ref={box}><div className="deep" ref={canvas} aria-hidden="true" />{g && s && <>{look === "flat" && <svg className="wood" width={s[0]} height={s[1]} aria-hidden="true"><path className="trunk" d={wood} />{g.blooms.map((b) => { const y = g.line(b.root); return <path key={b.coin.mint} className="twig" d={`M${b.root.toFixed(1)} ${y.toFixed(1)}Q${(b.x - 4).toFixed(1)} ${(y + (b.y - y) * 0.35).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`} strokeWidth={1.6 + b.size / 42} />; })}</svg>}
      {g.blooms.map(({ coin: c, x, y, size, up }, i) => { const ok = checks(c).filter((k) => k.ok).length, on = () => tree.current?.hover(i), off = () => tree.current?.hover(-1); return <a key={c.mint} ref={(e) => { links.current[i] = e; }} className="bloom" data-up={up} href={`/coins/${c.mint}`} onClick={(e) => pick(e, c.mint)} onPointerEnter={(e) => { if (e.pointerType === "mouse") on(); }} onPointerLeave={off} onFocus={on} onBlur={off} style={{ left: x, top: y - size / 2, "--i": i } as React.CSSProperties} aria-label={`${c.symbol}, ${small(c.price)}, ${c.moves!.change.h24}% in 24 hours, volume ${short(c.volume)}, ${ok} of 5 checks passed`}><Flower coin={c} size={size} /><b>{c.symbol}</b><Change n={c.moves!.change.h24} /></a>; })}</>}
      {!coins.length && <p className="note">No list right now. Try again in a minute.</p>}</div></section>;
}
