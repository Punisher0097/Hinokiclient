"use client";
// Where a swap stands. Works with nothing but the deposit address, so anybody can open their swap again later.
import { useCallback, useEffect, useRef, useState } from "react";
import { pretty } from "@/lib/amount.ts";
import { ASSETS } from "@/lib/assets.ts";
import { useShine } from "@/lib/light.ts";
import { call, Say, words } from "@/lib/send.ts";
import { INTENTS_EXPLORER } from "@/lib/sources.ts";
import { look, type Progress } from "@/lib/swap.ts";
import { Copy } from "@/ui/Copy.tsx";
import { Mark } from "@/ui/Mark.tsx";
import { AnimatedBeam } from "@/ui/parts/magicui/animated-beam.tsx";
import { StatusMark } from "@/ui/parts/reactbits/StatusMark.tsx";
import { Coin } from "@/ui/swap/Tiles.tsx";

const clock = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export function Status({ deposit, record, onNew }: { deposit: string; record?: unknown; onNew: () => void }) {
  const [p, setP] = useState<Progress | null>(null), [error, setError] = useState(""), [missing, setMissing] = useState(false), t = useRef<ReturnType<typeof setTimeout>>(undefined), alive = useRef(true);
  const ask = useCallback(async () => {
    clearTimeout(t.current); let wait = 6000;
    if (!document.hidden) try { const next = await call<Progress>(`/api/swap/status?deposit=${encodeURIComponent(deposit)}`); if (!alive.current) return; setP(next); setError(""); setMissing(false); if (look(next).over && next.state !== "PENDING_DEPOSIT") return; }
      catch (e) { if (!alive.current) return; if (e instanceof Say && e.status === 404) { setMissing(true); wait = 15_000; } else { setError(words(e)); wait = 12_000; } }
    t.current = setTimeout(ask, wait);
  }, [deposit]);
  useEffect(() => { alive.current = true; ask(); return () => { alive.current = false; clearTimeout(t.current); }; }, [ask]);
  const l = p && look(p); useShine(l?.light ?? (missing ? "crack" : "busy"));
  const save = () => { const a = document.createElement("a"), u = URL.createObjectURL(new Blob([JSON.stringify(record ?? { deposit, status: p }, null, 2)], { type: "application/json" })); a.href = u; a.download = `swap-${deposit.slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
  return <section className="card swap status" data-state={p?.state ?? (missing ? "missing" : "loading")} aria-label="Swap status">
    <div className="status-top"><Mark size={56} state={l?.light ?? (missing ? "crack" : "busy")} /><div role="status"><h2>{l?.title ?? (missing ? "No swap found" : "Looking for your swap")}</h2><p>{l?.text ?? (missing ? "The route does not know this deposit address. Check it for a missing letter." : "This takes a moment.")}</p></div></div>
    {p && l && <>
      <div className="route"><span><Coin asset={p.from} />{ASSETS[p.from].place}</span><AnimatedBeam moving={l.light === "busy"} /><span><Coin asset={p.to} />{ASSETS[p.to].place}</span></div>
      <ol className="progress">{l.steps.map((s) => <li key={s.name} data-mark={s.mark}><StatusMark status={s.mark} /><span>{s.name}</span></li>)}</ol>
      <dl className="lines">
        <div><dt>{["PENDING_DEPOSIT", "INCOMPLETE_DEPOSIT"].includes(p.state) ? "To send" : "You sent"}</dt><dd>{pretty(p.amountIn, ASSETS[p.from].decimals, 12)} {ASSETS[p.from].symbol}</dd></div>
        {p.arrived && p.arrived !== "0" && <div><dt>Arrived</dt><dd>{pretty(p.arrived, ASSETS[p.from].decimals, 12)} {ASSETS[p.from].symbol}</dd></div>}
        {!["REFUNDED", "FAILED"].includes(p.state) && <div><dt>{p.state === "SUCCESS" && p.paid ? "You received" : "You receive at least"}</dt><dd>{pretty(p.state === "SUCCESS" && p.paid ? p.paid : p.minOut, ASSETS[p.to].decimals, 12)} {ASSETS[p.to].symbol}</dd></div>}
        {p.refunded && p.refunded !== "0" && <div><dt>Sent back</dt><dd>{pretty(p.refunded, ASSETS[p.from].decimals, 12)} {ASSETS[p.from].symbol}</dd></div>}
        {p.deadline && !l.over && <div><dt>Deposit before</dt><dd>{clock(p.deadline)}</dd></div>}
        {p.links.map((x) => <div key={x.url}><dt>{x.what}</dt><dd><a href={x.url} target="_blank" rel="noreferrer">See transaction</a></dd></div>)}
      </dl></>}
    <div className="deposit"><small>Deposit address of this swap</small><code className="addr">{deposit}</code></div>
    {error && <p className="note" role="alert">{error} We keep trying.</p>}
    <div className="row"><Copy text={deposit} what="the deposit address">Copy address</Copy><button type="button" className="btn small" onClick={save}>Save swap record</button><a className="btn small" href={INTENTS_EXPLORER} target="_blank" rel="noreferrer">Explorer</a></div>
    <button type="button" className="link" onClick={onNew}>Start a new swap</button>
  </section>;
}
