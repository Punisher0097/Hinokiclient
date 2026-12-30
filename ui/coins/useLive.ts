"use client";
import { useEffect, useState } from "react";
import { call, words } from "@/lib/send.ts";
/** Answers of the last minute, so that going back to a coin shows it at once and asks nobody. */
const kept = new Map<string, { at: number; data: unknown }>();
/** `near` asks the source from this browser; if that fails, our server is asked. Asks again and again while the page is visible. An answer only counts for the question it belongs to, so no number stands under the wrong coin. */
export function useLive<T>(url: string, every: number, first: T | null = null, near?: () => Promise<T>) {
  const [a, setA] = useState<{ url: string; data: T | null; error: string }>({ url, data: first, error: "" });
  useEffect(() => { let live = true, t: ReturnType<typeof setTimeout>; const ask = async () => { let wait = every; if (!document.hidden) try { const data = near ? await near().catch(() => call<T>(url)) : await call<T>(url); if (near) { if (kept.size > 60) kept.clear(); kept.set(url, { at: Date.now(), data }); } if (live) setA({ url, data, error: "" }); } catch (e) { wait = Math.min(every, 6000); if (live) setA((old) => ({ url, data: old.url === url ? old.data : null, error: words(e) })); } if (live) t = setTimeout(ask, wait); }; if (first && a.url === url && a.data === first) t = setTimeout(ask, every); else { const k = near ? kept.get(url) : null, old = k ? Date.now() - k.at : Infinity; if (k && old < 60_000) { setA({ url, data: k.data as T, error: "" }); t = setTimeout(ask, Math.max(0, every - old)); } else ask(); } return () => { live = false; clearTimeout(t); }; }, [url, every]); // eslint-disable-line react-hooks/exhaustive-deps
  return a.url === url ? a : { url, data: null, error: "" };
}
