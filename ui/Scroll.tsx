"use client";
// The start page as one walk. Every part with data-scene gets --p, from 0 to 1, and the styles do the rest, so nothing here touches layout.
//   pin  = the part stays on the screen while you scroll through it      enter = the part comes in from below
// Smooth wheel by Lenis (MIT), desktop only: phones already scroll smoothly by themselves. With reduced motion nothing of this runs.
import { useEffect, useRef } from "react";
export const LIVELY = "(prefers-reduced-motion: no-preference) and (min-height: 560px)";

export function Scroll() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const words = new IntersectionObserver((all) => { for (const e of all) if (e.isIntersecting) { e.target.setAttribute("data-seen", ""); words.unobserve(e.target); } }, { threshold: 0.4 });
    for (const e of document.querySelectorAll("[data-words],.tools-row li")) words.observe(e);
    const mq = matchMedia(LIVELY); let stop = () => {};
    const start = () => { stop(); stop = mq.matches ? walk(canvas.current!) : () => {}; }; start(); mq.addEventListener("change", start);
    return () => { words.disconnect(); mq.removeEventListener("change", start); stop(); };
  }, []);
  return <canvas ref={canvas} className="wind" aria-hidden="true" />;
}

function walk(c: HTMLCanvasElement) {
  const scenes = [...document.querySelectorAll<HTMLElement>("[data-scene]")], clouds = [...document.querySelectorAll<HTMLElement>(".sky img")]; let gone = false, raf = 0, y = scrollY, push = 0, lenis: import("lenis").default | null = null, last = performance.now();
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) import("lenis").then(({ default: Lenis }) => { if (!gone) lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.95 }); }).catch(() => {});
  const place = () => {
    for (const s of scenes) { const r = s.getBoundingClientRect(), p = s.dataset.scene === "pin" ? -r.top / Math.max(1, r.height - innerHeight) : (innerHeight - r.top) / innerHeight, v = Math.min(1, Math.max(0, p)).toFixed(4); if (s.dataset.p !== v) { s.dataset.p = v; s.style.setProperty("--p", v); if (s.dataset.scene === "pin") s.toggleAttribute("data-past", +v > 0.32); } }
    const out = Math.min(1, scrollY / innerHeight); clouds.forEach((k, i) => { k.style.transition = "opacity 460ms ease"; k.style.transform = `translate3d(${(i ? 1 : -1) * out * 34}vw,${-out * 10}vh,0) scale(${1 + out * 0.25})`; });
  };
  // Petals in the wind. Scrolling pushes them, the mouse makes room.
  const g = c.getContext("2d")!, dots: { x: number; y: number; s: number; r: number; w: number; f: number; vx: number; vy: number; col: string }[] = []; let w = 0, h = 0, mx = -999, my = -999;
  const size = () => { const d = Math.min(devicePixelRatio, 1.75); w = innerWidth; h = innerHeight; c.width = w * d; c.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); const n = w > 860 ? 26 : 13; while (dots.length < n) { const f = Math.random(); dots.push({ x: Math.random() * w, y: Math.random() * h, s: 4 + Math.random() * 6, r: f * 6, w: (Math.random() - 0.5) * 2, f, vx: 0, vy: 0, col: ["#f6b9cf", "#fbd3e0", "#ef9dbb"][dots.length % 3] }); } dots.length = n; place(); };
  const mouse = (e: PointerEvent) => { if (e.pointerType === "mouse") { mx = e.clientX; my = e.clientY; } };
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop); const dt = Math.min(0.04, (now - last) / 1000); last = now; lenis?.raf(now);
    const moved = scrollY - y; y = scrollY; push += (moved - push) * 0.12; if (moved) place();
    g.clearRect(0, 0, w, h);
    for (const d of dots) {
      const dx = d.x - mx, dy = d.y - my, near = Math.max(0, 1 - Math.hypot(dx, dy) / 130); d.vx += dx * near * 1.6 * dt * 6; d.vy += dy * near * 1.6 * dt * 6; d.vx *= 0.94; d.vy *= 0.94;
      const depth = d.s / 10; d.x += (16 + Math.sin(now / 1400 + d.f * 9) * 26 * depth + d.vx + push * depth * 5) * dt; d.y += (26 * depth + 14 + d.vy) * dt - push * depth * 0.55; d.r += (d.w * 0.6 + push * 0.05 * (d.f - 0.5)) * dt * 3;
      if (d.y > h + 14) { d.y = -12; d.x = Math.random() * w; } else if (d.y < -14) { d.y = h + 12; d.x = Math.random() * w; } if (d.x > w + 14) d.x = -12; else if (d.x < -14) d.x = w + 12;
      g.save(); g.translate(d.x, d.y); g.rotate(d.r); g.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(now / 900 + d.f * 20))); g.globalAlpha = 0.85; g.fillStyle = d.col; g.beginPath(); g.moveTo(0, -d.s); g.bezierCurveTo(d.s, -d.s * 0.7, d.s * 0.8, d.s * 0.7, 0, d.s); g.bezierCurveTo(-d.s * 0.8, d.s * 0.7, -d.s, -d.s * 0.7, 0, -d.s); g.fill(); g.restore();
    }
  };
  const seen = () => { cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  size(); seen(); addEventListener("resize", size); addEventListener("pointermove", mouse, { passive: true }); document.addEventListener("visibilitychange", seen);
  return () => { gone = true; cancelAnimationFrame(raf); lenis?.destroy(); removeEventListener("resize", size); removeEventListener("pointermove", mouse); document.removeEventListener("visibilitychange", seen); g.clearRect(0, 0, w, h); for (const s of scenes) { s.style.removeProperty("--p"); delete s.dataset.p; s.removeAttribute("data-past"); } for (const k of clouds) { k.style.transform = ""; k.style.transition = ""; } };
}
