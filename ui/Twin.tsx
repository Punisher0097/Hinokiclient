"use client";
import { useEffect, useRef, useState } from "react";
import { useShine } from "@/lib/light.ts";
import { call, words } from "@/lib/send.ts";
import type { Found } from "@/lib/twins.ts";
import { StatusMark } from "@/ui/parts/reactbits/StatusMark.tsx";
/** Our first note, written on 30 December 2026. It names an address without a coin, so it cannot be a full match. */
export const FIRST = "30bbf51adcb4eb4941a059e5f8e145d33242fac7e630b599371bec4dc048d737";
export function Twin() {
  const [tx, setTx] = useState(""), [found, setFound] = useState<{ f: Found; tx: string } | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(""), alive = useRef(true); useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const f = found?.f, full = !!f && f.blocks > 0 && f.locked && !!f.coin && f.back === "yes"; useShine(busy ? "busy" : error ? "crack" : full ? "closed" : "open");
  const look = async (id: string) => { const t = id.trim(); setTx(t); setBusy(true); setError(""); setFound(null); try { const r = await call<Found>(`/api/twin?tx=${encodeURIComponent(t)}`); if (alive.current) setFound({ f: r, tx: t }); } catch (e) { if (alive.current) setError(words(e)); } finally { if (alive.current) setBusy(false); } };
  const steps: [string, "done" | "failed" | "pending"][] = f ? [[f.blocks ? `The note is on the Zcash testnet, ${f.blocks.toLocaleString("en-US")} block${f.blocks === 1 ? "" : "s"} deep` : "The note is not in a block yet", f.blocks ? "done" : "pending"], [f.locked ? "Its text is locked by the script" : "Its text is not locked, so it could have been changed on the way", f.locked ? "done" : "failed"], [f.coin ? `The coin exists on Solana${f.coin.name ? `: ${f.coin.name}` : ""}` : "There is no coin at this Solana address", f.coin ? "done" : "failed"], [f.back === "yes" ? "The coin names the writer of the note back" : f.back === "no" ? "The coin does not name the writer back. Anybody could have written this note" : "Nothing names the writer back", f.back === "yes" ? "done" : f.back === "no" ? "failed" : "pending"]] : [];
  return <><form className="card form" onSubmit={(e) => { e.preventDefault(); if (tx.trim() && !busy) look(tx); }}>
      <label className="field"><span>Zcash testnet transaction</span><input value={tx} onChange={(e) => setTx(e.target.value.trim().slice(0, 80))} placeholder="64 letters and digits" spellCheck={false} autoCapitalize="none" autoCorrect="off" autoComplete="off" /></label>
      <div className="row"><button className="btn main" disabled={busy || !tx.trim()}>{busy ? "Looking…" : "Check the note"}</button><button type="button" className="btn" disabled={busy} onClick={() => look(FIRST)}>Use our test note</button></div>{error && <p className="bad" role="alert">{error}</p>}</form>
    {f && <section className="card" role="status" data-full={full}><h2>{full ? "These two belong together" : "Not a full match"}</h2><ol className="progress">{steps.map(([t, m]) => <li key={t} data-mark={m}><StatusMark status={m} /><span>{t}</span></li>)}</ol>
      <dl className="lines"><div><dt>Ticker</dt><dd>{f.note.tick}</dd></div><div><dt>Coin on Solana</dt><dd><code className="addr">{f.note.sol}</code></dd></div><div><dt>Written by</dt><dd><code className="addr">{f.by}</code></dd></div></dl><a className="btn" href={`https://testnet.zecblock.com/tx/${found!.tx}`} target="_blank" rel="noreferrer">See transaction</a></section>}</>;
}
