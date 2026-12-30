"use client";
// Mounted once in the root layout: background, menu, X button and CA stay while pages change.
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLight } from "@/lib/light.ts";
import { site } from "@/site.config.ts";
import { Copy } from "@/ui/Copy.tsx";
import { Mark } from "@/ui/Mark.tsx";

const OUT_MS = 110;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Chrome({ children }: { children: React.ReactNode }) {
  const path = usePathname(), router = useRouter(), links = useRef<HTMLDivElement>(null), hi = useRef<HTMLSpanElement>(null), menu = useRef<HTMLDivElement>(null), light = useLight();
  const [going, setGoing] = useState<string | null>(null), [open, setOpen] = useState(false);
  const active = going ?? path, on = (href: string) => active === href || active.startsWith(`${href}/`), inMore = site.more.some((m) => on(m.href));

  useEffect(() => { setGoing(null); setOpen(false); }, [path]);
  useEffect(() => { for (const n of [...site.nav, ...site.more]) router.prefetch(n.href); }, [router]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!menu.current?.contains(e.target as Node)) setOpen(false); }, key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); menu.current?.querySelector("button")?.focus(); } };
    addEventListener("pointerdown", away); addEventListener("keydown", key); return () => { removeEventListener("pointerdown", away); removeEventListener("keydown", key); };
  }, [open]);
  // Every plain internal link gets the same page change. New tabs, downloads and files keep their normal behaviour.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>, back: ReturnType<typeof setTimeout>;
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.("a"); if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const u = new URL(a.href, location.href); if (u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
      setOpen(false);
      if (u.pathname === location.pathname) { if (!u.search && !u.hash) { e.preventDefault(); scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" }); } return; }
      e.preventDefault(); clearTimeout(t); clearTimeout(back); setGoing(u.pathname);
      t = setTimeout(() => router.push(u.pathname + u.search + u.hash), calm() ? 0 : OUT_MS);
      back = setTimeout(() => setGoing(null), 6000); // never leave the page invisible if loading fails
    };
    document.addEventListener("click", click);
    return () => { document.removeEventListener("click", click); clearTimeout(t); clearTimeout(back); };
  }, [router]);
  // One highlight layer; only its clip moves.
  useLayoutEffect(() => {
    const place = () => {
      const p = links.current!, h = hi.current!, a = p.querySelector<HTMLElement>("[data-here=true]");
      if (!a) { h.style.opacity = "0"; return; }
      h.style.opacity = "1"; h.style.clipPath = `inset(0 ${p.clientWidth - a.offsetLeft - a.offsetWidth}px 0 ${a.offsetLeft}px round 999px)`;
    };
    place(); const o = new ResizeObserver(place); for (const el of [links.current!, ...links.current!.querySelectorAll("[data-here]")]) o.observe(el); document.fonts?.ready.then(place); return () => o.disconnect();
  }, [active]);

  return (
    <>
      <div className="sky" data-home={active === "/"} aria-hidden="true"><img className="cloud-a" src="/art/cloud-a.webp" width="800" height="314" alt="" /><img className="cloud-b" src="/art/cloud-b.webp" width="800" height="326" alt="" /></div>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <a className="brand" href="/" aria-label={`${site.name}, start page`}><Mark state={light} /><span>{site.name}</span></a>
        <div className="tools">
          {site.ca ? <Copy text={site.ca} className="ca" what="the CA">CA {site.ca.slice(0, 4)}…{site.ca.slice(-4)}</Copy> : <span className="ca off">CA soon</span>}
          {site.github && <a className="x" href={site.github} target="_blank" rel="noreferrer" aria-label={`${site.name} on GitHub`}><svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1.5a10.5 10.5 0 0 0-3.32 20.46c.53.1.72-.23.72-.5v-1.8c-2.92.63-3.54-1.4-3.54-1.4-.48-1.22-1.17-1.54-1.17-1.54-.95-.65.07-.64.07-.64 1.06.07 1.61 1.08 1.61 1.08.94 1.61 2.47 1.15 3.07.88.1-.68.37-1.15.67-1.41-2.33-.27-4.78-1.17-4.78-5.19 0-1.15.41-2.08 1.08-2.82-.1-.26-.47-1.33.1-2.78 0 0 .89-.28 2.9 1.08a10 10 0 0 1 5.28 0c2.01-1.36 2.9-1.08 2.9-1.08.57 1.45.2 2.52.1 2.78.67.74 1.08 1.67 1.08 2.82 0 4.03-2.46 4.92-4.8 5.18.38.33.71.97.71 1.95v2.89c0 .28.19.61.73.5A10.5 10.5 0 0 0 12 1.5z" /></svg></a>}
          <a className="x" href={site.x} target="_blank" rel="noreferrer" aria-label={`${site.name} on X`}><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.2 2h3.4l-7.4 8.5L23 22h-6.8l-5.3-7-6.1 7H1.4l7.9-9.1L1 2h7l4.8 6.4L18.2 2zm-1.2 18h1.9L7.1 3.9h-2L17 20z" /></svg></a>
        </div>
      </header>
      <nav className="links" aria-label="Pages"><div className="track" ref={links}>
        <span className="hi" ref={hi} aria-hidden="true" />
        {site.nav.map((n) => <a key={n.href} href={n.href} data-here={on(n.href)} aria-current={on(n.href) ? "page" : undefined}>{n.label}</a>)}
        <div className="more" ref={menu} data-here={inMore}>
          <button aria-expanded={open} aria-controls="more" data-open={open} onClick={() => setOpen(!open)}>More<svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="m2 3.5 3 3 3-3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
          <div className="menu" id="more" data-open={open} inert={!open}>{site.more.map((m) => <a key={m.href} href={m.href} aria-current={on(m.href) ? "page" : undefined}><b>{m.label}</b><small>{m.note}</small></a>)}</div>
        </div>
      </div></nav>
      <div key={path.startsWith("/coins") ? "/coins" : path} className={`view${going && going !== path ? " leaving" : ""}`}><main id="main">{children}</main><Foot /></div>
    </>
  );
}

const Foot = () => <footer className="foot"><Mark size={52} /><p>{site.disclaimer}</p><p><a href="/docs">Docs</a> <a href="/receipts">Receipts</a> <a href="/status">Status</a> <a href={site.x} target="_blank" rel="noreferrer">X</a></p></footer>;
