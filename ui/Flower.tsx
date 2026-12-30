"use client";
// The logo as the answer of a check. Open: the flower waits. Valid: a green ring closes around it. Invalid: the glass breaks.
// It shows only the start and the result. The verifier reports no steps, so none are shown.
import { useEffect, useRef } from "react";
export type Look = "open" | "valid" | "invalid";
// Where the six petals meet, traced on the logo, in percent. The far point keeps the whole petal inside its piece.
const MID = [49.8, 49.8], CUTS = [[36.5, 10.7], [76.7, 18.3], [91.6, 55.9], [66.8, 89.2], [24.4, 82.5], [9.8, 43.2]];
const far = ([x, y]: number[], k: number) => `${(MID[0] + (x - MID[0]) * k).toFixed(1)}% ${(MID[1] + (y - MID[1]) * k).toFixed(1)}%`;
const PIECES = CUTS.map((a, i) => { const b = CUTS[(i + 1) % 6], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dx = mid[0] - MID[0], dy = mid[1] - MID[1], n = Math.hypot(dx, dy), go = [9, 13, 8, 12, 10, 14][i];
  return { clip: `polygon(${MID[0]}% ${MID[1]}%,${far(a, 1.7)},${far(mid, 3)},${far(b, 1.7)})`, x: `${((dx / n) * go).toFixed(1)}%`, y: `${((dy / n) * go).toFixed(1)}%`, r: `${[-9, 7, -6, 11, -8, 6][i]}deg` }; });

export function Flower({ look, still = false }: { look: Look; still?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  // It leans a little towards the mouse, the Z more than the petals.
  useEffect(() => {
    if (still || !matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return; const el = box.current!; let raf = 0, x = 0, y = 0;
    const move = (e: PointerEvent) => { x = (e.clientX / innerWidth) * 2 - 1; y = (e.clientY / innerHeight) * 2 - 1; raf ||= requestAnimationFrame(() => { raf = 0; el.style.setProperty("--x", x.toFixed(3)); el.style.setProperty("--y", y.toFixed(3)); }); };
    addEventListener("pointermove", move, { passive: true }); return () => { removeEventListener("pointermove", move); cancelAnimationFrame(raf); };
  }, [still]);
  return <div ref={box} className="flower" data-look={look} data-still={still} aria-hidden="true"><div className="lean">
    <img className="whole" src="/art/logo-petals.webp" width="720" height="720" alt="" loading="lazy" />
    {PIECES.map((p, i) => <img key={i} className="piece" src="/art/logo-petals.webp" width="720" height="720" alt="" loading="lazy" style={{ clipPath: p.clip, "--tx": p.x, "--ty": p.y, "--tr": p.r } as React.CSSProperties} />)}
    <img className="z" src="/art/logo-z.webp" width="720" height="720" alt="" loading="lazy" /></div>
    <svg viewBox="0 0 100 100" fill="none"><circle cx="50" cy="50" r="48" pathLength="1" /></svg></div>;
}
