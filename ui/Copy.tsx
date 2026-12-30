"use client";
import { useEffect, useRef, useState } from "react";
/** Copies a text. The label slides away for "Copied" and comes back. The width never changes. */
export function Copy({ text, children, className = "btn small", what = "" }: { text: string; children: React.ReactNode; className?: string; what?: string }) {
  const [ok, setOk] = useState(false), t = useRef<ReturnType<typeof setTimeout>>(undefined); useEffect(() => () => clearTimeout(t.current), []);
  const copy = async () => { try { await navigator.clipboard.writeText(text); setOk(true); clearTimeout(t.current); t.current = setTimeout(() => setOk(false), 1500); } catch { prompt("Copy this text:", text); } };
  return <button type="button" className={`copy ${className}${ok ? " ok" : ""}`} onClick={copy} aria-label={what ? `Copy ${what}` : undefined} title={text}><span className="copy-a" aria-hidden={ok}>{children}</span><span className="copy-b" aria-hidden={!ok} aria-live="polite">Copied</span></button>;
}
