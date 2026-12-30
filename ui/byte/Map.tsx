"use client";
// All 55,350 bytes of the test proof as one picture. Every cell has the tone of its real byte, and tested bytes bloom in pink.
// The light under the pointer follows React Bits, CursorGrid (smooth falloff, hold, fade), rewritten for a plain canvas. https://reactbits.dev
import { useEffect, useRef, useState } from "react";
import { hex, isLit, num, TOTAL } from "@/lib/byte.ts";
const PINK = "#ee5f92", OLIVE = "77,106,16", REACH = 6, HOLD = 90, FADE = 520, NEAR = 15;
type Props = { proof: Uint8Array | null; lit: Uint8Array | null; at: number | null; flash: { n: number; ok: boolean; key: number } | null; onPick: (n: number, lit: boolean) => void };

export function ByteMap({ proof, lit, at, flash, onPick }: Props) {
  const box = useRef<HTMLDivElement>(null), base = useRef<HTMLCanvasElement>(null), top = useRef<HTMLCanvasElement>(null), tip = useRef<HTMLDivElement>(null), size = useRef({ w: 0, h: 0, cols: 270, cell: 0 }), [cols, setCols] = useState(0);
  const now = useRef({ proof, lit, at }); now.current = { proof, lit, at }; const wake = useRef<() => void>(() => {}), rings = useRef<{ n: number; ok: boolean; t: number }[]>([]);
  const cellAt = (n: number) => { const { cols, cell } = size.current; return { x: ((n - 1) % cols + 0.5) * cell, y: (Math.floor((n - 1) / cols) + 0.5) * cell }; };
  const byteAt = (e: { clientX: number; clientY: number }) => { const r = top.current!.getBoundingClientRect(), { cols, cell } = size.current, x = Math.floor((e.clientX - r.left) / cell), y = Math.floor((e.clientY - r.top) / cell), n = y * cols + x + 1; return x < 0 || y < 0 || x >= cols || n < 1 || n > TOTAL ? null : n; };
  /** The nearest lit byte within a fingertip. */
  const litNear = (n: number, reach: number) => { const { cols, cell } = size.current, k = Math.ceil(reach / cell), cx = (n - 1) % cols, cy = Math.floor((n - 1) / cols); let best: number | null = null, d = reach / cell; for (let y = -k; y <= k; y++) for (let x = -k; x <= k; x++) { const q = (cy + y) * cols + cx + x + 1, m = Math.hypot(x, y); if (cx + x >= 0 && cx + x < cols && q >= 1 && q <= TOTAL && m <= d && isLit(now.current.lit, q)) { best = q; d = m; } } return best; };

  useEffect(() => { // the size of the picture, and its two layers
    const el = box.current!, fit = () => {
      const w = el.clientWidth, h = el.clientHeight, cols = w > h ? 270 : 205, cell = w / cols, px = Math.min(6, Math.max(2, Math.ceil(cell * Math.min(3, devicePixelRatio)))); size.current = { w, h, cols, cell };
      base.current!.width = cols * px; base.current!.height = (TOTAL / cols) * px; const d = Math.min(2, devicePixelRatio); top.current!.width = w * d; top.current!.height = h * d; top.current!.getContext("2d")!.setTransform(d, 0, 0, d, 0, 0); setCols(cols + px / 10); wake.current();
    }; const o = new ResizeObserver(fit); o.observe(el); return () => o.disconnect();
  }, []);
  useEffect(() => { // the still layer: drawn once, and again only when somebody lights a new byte
    if (!cols) return; const c = base.current!, g = c.getContext("2d")!, k = size.current.cols, px = c.width / k; g.clearRect(0, 0, c.width, c.height);
    if (proof) { for (let v = 0; v < 16; v++) { g.fillStyle = `rgba(${OLIVE},${0.05 + v * 0.034})`; g.beginPath(); for (let i = 0; i < TOTAL; i++) if (proof[i] >> 4 === v) g.rect((i % k) * px, Math.floor(i / k) * px, px - 1, px - 1); g.fill(); } }
    if (lit) { const r = Math.max(px * 1.15, 2.4 * (c.width / size.current.w)), many = lit.reduce((s, b) => s + (b ? 1 : 0), 0) > 1500; for (const soft of many ? [false] : [true, false]) { g.fillStyle = soft ? "rgba(238,95,146,.2)" : PINK; g.beginPath(); for (let n = 1; n <= TOTAL; n++) if (isLit(lit, n)) { const x = ((n - 1) % k + 0.5) * px, y = (Math.floor((n - 1) / k) + 0.5) * px, q = many ? px * 0.62 : soft ? r * 2.3 : r; g.moveTo(x + q, y); g.arc(x, y, q, 0, 7); } g.fill(); } }
  }, [proof, lit, cols]);
  useEffect(() => { // the moving layer: runs only while something moves
    const c = top.current!, g = c.getContext("2d")!, still = matchMedia("(prefers-reduced-motion: reduce)").matches, glow = new Map<number, { v: number; t: number }>(); let raf = 0, last = 0;
    const draw = (t: number) => {
      raf = 0; const { w, h, cell, cols } = size.current, dt = Math.min(50, t - last); last = t; g.clearRect(0, 0, w, h); let more = false;
      for (const [n, s] of glow) { if (t - s.t > HOLD) s.v -= dt / FADE; if (s.v <= 0) { glow.delete(n); continue; } more = true; const p = cellAt(n), e = s.v * s.v * (3 - 2 * s.v); g.fillStyle = `rgba(${OLIVE},${(e * 0.75).toFixed(3)})`; g.fillRect(p.x - cell / 2, p.y - cell / 2, cell, cell); }
      rings.current = rings.current.filter((r) => t - r.t < 900); for (const r of rings.current) { more = true; const k = Math.max(0, (t - r.t) / 900), e = 1 - (1 - k) ** 3, p = cellAt(r.n); g.strokeStyle = r.ok ? `rgba(111,154,12,${1 - k})` : `rgba(238,95,146,${1 - k})`; g.lineWidth = 3 * (1 - k) + 0.5; g.beginPath(); g.arc(p.x, p.y, 6 + e * 90, 0, 7); g.stroke(); }
      const n = now.current.at; if (n) { const p = cellAt(n), s = Math.max(5, cell * 1.6); g.lineWidth = 1; g.strokeStyle = `rgba(${OLIVE},.28)`; g.beginPath(); g.moveTo(0, p.y); g.lineTo(p.x - s, p.y); g.moveTo(p.x + s, p.y); g.lineTo(w, p.y); g.moveTo(p.x, 0); g.lineTo(p.x, p.y - s); g.moveTo(p.x, p.y + s); g.lineTo(p.x, h); g.stroke(); g.lineWidth = 2; g.strokeStyle = "#121410"; g.strokeRect(p.x - s, p.y - s, 2 * s, 2 * s); }
      if (more) raf = requestAnimationFrame(draw); void cols;
    };
    wake.current = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(draw); } };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return; const n = byteAt(e), el = tip.current!, { cols, cell, w } = size.current; if (!n) { el.style.opacity = "0"; return; }
      if (!still) { const t = performance.now(), cx = (n - 1) % cols, cy = Math.floor((n - 1) / cols), R = Math.max(2, Math.round((REACH * 3) / Math.max(1.5, cell))); for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const q = (cy + y) * cols + cx + x + 1, k = 1 - Math.hypot(x, y) / (R + 0.5); if (k > 0 && cx + x >= 0 && cx + x < cols && q >= 1 && q <= TOTAL) { const s = glow.get(q), v = k * k * (3 - 2 * k); if (!s || s.v < v) glow.set(q, { v, t }); else s.t = t; } } wake.current(); }
      const near = litNear(n, 7), p = cellAt(near ?? n), b = now.current.proof; el.textContent = near ? `Byte ${num(near)}, tested` : `Byte ${num(n)}${b ? `, value ${hex(b[n - 1])}` : ""}`; el.style.opacity = "1"; el.style.transform = `translate(${Math.min(w - el.offsetWidth - 4, Math.max(4, p.x - el.offsetWidth / 2))}px,${p.y < 46 ? p.y + 16 : p.y - 42}px)`; c.style.cursor = near ? "pointer" : "crosshair";
    }, out = () => { tip.current!.style.opacity = "0"; };
    c.addEventListener("pointermove", move); c.addEventListener("pointerleave", out); wake.current(); return () => { cancelAnimationFrame(raf); wake.current = () => {}; c.removeEventListener("pointermove", move); c.removeEventListener("pointerleave", out); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => wake.current(), [at, cols]);
  useEffect(() => { if (flash && !matchMedia("(prefers-reduced-motion: reduce)").matches) { rings.current.push({ n: flash.n, ok: flash.ok, t: performance.now() }); wake.current(); } }, [flash]);

  const tap = (e: React.MouseEvent) => { const n = byteAt(e); if (!n) return; const near = litNear(n, NEAR); onPick(near ?? n, !!near); };
  const key = (e: React.KeyboardEvent) => { const { cols } = size.current, n = at ?? 1, go = { ArrowLeft: n - 1, ArrowRight: n + 1, ArrowUp: n - cols, ArrowDown: n + cols, PageUp: n - 10 * cols, PageDown: n + 10 * cols, Home: 1, End: TOTAL }[e.key]; if (go !== undefined) { e.preventDefault(); const to = Math.min(TOTAL, Math.max(1, go)); onPick(to, isLit(lit, to)); } };
  return <div className="byte-map" ref={box}><canvas ref={base} aria-hidden="true" /><canvas ref={top} tabIndex={0} role="slider" aria-label="Map of all bytes. Arrow keys choose a byte." aria-valuemin={1} aria-valuemax={TOTAL} aria-valuenow={at ?? 1} aria-valuetext={at ? `Byte ${num(at)}, ${isLit(lit, at) ? "tested" : "not tested yet"}` : "No byte chosen"} onClick={tap} onKeyDown={key} /><div className="byte-tip" ref={tip} aria-hidden="true" /></div>;
}
