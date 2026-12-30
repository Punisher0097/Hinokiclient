"use client";
// The start page as one walk. Every part with data-scene gets --p, from 0 to 1, and the styles do the rest, so nothing here touches layout.
//   pin  = the part stays on the screen while you scroll through it      enter = the part comes in from below
// Smooth wheel by Lenis (MIT), desktop only: phones already scroll smoothly by themselves. With reduced motion nothing of this runs.
import { useEffect } from "react";
export const LIVELY = "(prefers-reduced-motion: no-preference) and (min-height: 560px)";

export function Scroll() {
  useEffect(() => {
    const words = new IntersectionObserver((all) => { for (const e of all) if (e.isIntersecting) { e.target.setAttribute("data-seen", ""); words.unobserve(e.target); } }, { threshold: 0.4 });
    for (const e of document.querySelectorAll("[data-words],.tools-row li")) words.observe(e);
    const mq = matchMedia(LIVELY); let stop = () => {};
    const start = () => { stop(); stop = mq.matches ? walk() : () => {}; }; start(); mq.addEventListener("change", start);
    return () => { words.disconnect(); mq.removeEventListener("change", start); stop(); };
  }, []);
  return null;
}

function walk() {
  const scenes = [...document.querySelectorAll<HTMLElement>("[data-scene]")]; let gone = false, raf = 0, asked = 0, lenis: import("lenis").default | null = null;
  const place = () => { asked = 0; for (const s of scenes) { const r = s.getBoundingClientRect(), p = s.dataset.scene === "pin" ? -r.top / Math.max(1, r.height - innerHeight) : (innerHeight - r.top) / innerHeight, v = Math.min(1, Math.max(0, p)).toFixed(4); if (s.dataset.p !== v) { s.dataset.p = v; s.style.setProperty("--p", v); if (s.dataset.scene === "pin") s.toggleAttribute("data-past", +v > 0.32); } } };
  const ask = () => { asked ||= requestAnimationFrame(place); }, loop = (now: number) => { raf = requestAnimationFrame(loop); lenis?.raf(now); };
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) import("lenis").then(({ default: Lenis }) => { if (gone) return; lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.95 }); raf = requestAnimationFrame(loop); }).catch(() => {});
  place(); addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask);
  return () => { gone = true; cancelAnimationFrame(raf); cancelAnimationFrame(asked); lenis?.destroy(); removeEventListener("scroll", ask); removeEventListener("resize", ask); for (const s of scenes) { s.style.removeProperty("--p"); delete s.dataset.p; s.removeAttribute("data-past"); } };
}
