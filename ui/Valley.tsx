"use client";
// Pictures and film of the free design "Petalyx" by MotionSites. The still picture comes first, the film after everything else.
import { useEffect, useRef, useState } from "react";
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Never with reduced motion or on a data saver. It stops while nobody can see it. */
export function Valley() {
  const [src, setSrc] = useState(""), [ready, setReady] = useState(false), film = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (calm() || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    let t: ReturnType<typeof setTimeout>; const go = () => { t = setTimeout(() => setSrc(innerWidth > 860 ? "/art/valley.mp4" : "/art/valley-s.mp4"), 500); };
    if (document.readyState === "complete") go(); else addEventListener("load", go, { once: true }); return () => { clearTimeout(t); removeEventListener("load", go); };
  }, []);
  useEffect(() => { const v = film.current; if (!v) return; const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); }); io.observe(v); return () => io.disconnect(); }, [src]);
  return <div className="valley" aria-hidden="true"><img src="/art/valley.webp" srcSet="/art/valley-s.webp 1100w, /art/valley.webp 1920w" sizes="(max-width: 860px) 200vw, 100vw" width="1920" height="1086" alt="" fetchPriority="high" />
    {src && <video ref={film} src={src} data-ready={ready} onPlaying={() => setReady(true)} muted loop playsInline tabIndex={-1} />}</div>;
}

/** Frosted squares over the valley, as in the design. */
const AT = [[3, 64], [6.5, 73], [10, 73], [3, 82], [86, 58], [86, 67], [82.4, 76], [89.6, 76], [86, 85]];
export const Panes = () => <div className="panes" aria-hidden="true">{AT.map(([x, y], i) => <i key={i} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${(i * 1.7) % 6}s` }} />)}</div>;

/** A headline that comes out of a soft blur, word by word. Read aloud it stays one sentence. */
export const Words = ({ text, strong }: { text: string; strong?: string }) => { const cut = strong ? text.lastIndexOf(strong) : -1, plain = cut < 0 ? text : text.slice(0, cut), list = (s: string, from: number) => s.trim().split(" ").map((w, i) => <span key={i}><span className="w" style={{ animationDelay: `${(from + i) * 55}ms` }}>{w}</span> </span>); const n = plain.trim().split(" ").length;
  return <>{list(plain, 0)}{cut >= 0 && <em>{list(strong!, n)}</em>}</>; };
