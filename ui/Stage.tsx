"use client";
// The scene of the start page: coins roll over a clear rail into the verifier. Our own 3D model (scripts/art/scene.py), rendered in Blender. The still picture comes first, the film after everything else.
import { useEffect, useRef, useState } from "react";
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** No film with reduced motion or on a data saver. It stops while nobody can see it. */
export function Stage() {
  const [src, setSrc] = useState(""), [ready, setReady] = useState(false), film = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (calm() || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    let t: ReturnType<typeof setTimeout>; const go = () => { t = setTimeout(() => setSrc(innerWidth > 860 ? "/art/stage.mp4" : "/art/stage-s.mp4"), 400); };
    if (document.readyState === "complete") go(); else addEventListener("load", go, { once: true }); return () => { clearTimeout(t); removeEventListener("load", go); };
  }, []);
  useEffect(() => { const v = film.current; if (!v) return; const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); }); io.observe(v); return () => io.disconnect(); }, [src]);
  return <div className="stage-3d" aria-hidden="true"><img src="/art/stage.webp" srcSet="/art/stage-s.webp 1100w, /art/stage.webp 1920w" sizes="(max-width: 860px) 230vw, 100vw" width="1920" height="1080" alt="" fetchPriority="high" />
    {src && <video ref={film} src={src} data-ready={ready} onPlaying={() => setReady(true)} muted loop playsInline tabIndex={-1} />}</div>;
}

/** A headline that comes out of a soft blur, word by word. Read aloud it stays one sentence. */
export const Words = ({ text }: { text: string }) => <>{text.trim().split(" ").map((w, i) => <span key={i}><span className="w" style={{ animationDelay: `${i * 55}ms` }}>{w}</span> </span>)}</>;
