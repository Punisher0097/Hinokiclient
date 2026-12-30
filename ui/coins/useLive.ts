"use client";
import { useEffect, useState } from "react";
import { call, words } from "@/lib/send.ts";
/** `near` asks the source from this browser; if that fails, our server is asked. Asks again and again while the page is visible. An answer only counts for the question it belongs to, so no number stands under the wrong coin. */
export function useLive<T>(url: string, every: number, first: T | null = null, near?: () => Promise<T>) {
  const [a, setA] = useState<{ url: string; data: T | null; error: string }>({ url, data: first, error: "" });
  useEffect(() => { let live = true, t: ReturnType<typeof setTimeout>; const ask = async () => { if (!document.hidden) try { const data = near ? await near().catch(() => call<T>(url)) : await call<T>(url); if (live) setA({ url, data, error: "" }); } catch (e) { if (live) setA((old) => ({ url, data: old.url === url ? old.data : null, error: words(e) })); } if (live) t = setTimeout(ask, every); }; if (first && a.url === url && a.data === first) t = setTimeout(ask, every); else ask(); return () => { live = false; clearTimeout(t); }; }, [url, every]); // eslint-disable-line react-hooks/exhaustive-deps
  return a.url === url ? a : { url, data: null, error: "" };
}
