"use client";
import { useCallback, useEffect, useState } from "react";
import { known, type Receipt } from "@/lib/receipt.ts";
import { verifier } from "@/lib/verifier.ts";
import { Empty } from "@/ui/parts.tsx";
import { seeTx } from "@/ui/Receipt.tsx";

type Row = { signature: string; time: number | null; wallet: string; receipt: Receipt };
const cut = (s: string) => `${s.slice(0, 6)}…${s.slice(-6)}`, KIND = ["Key switch", "Payment"], SHOW = ["All", "Valid", "Invalid"] as const;
const when = (t: number | null) => t ? new Date(t * 1000).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "Time unknown";
export function Receipts() {
  const [rows, setRows] = useState<Row[] | null>(null), [error, setError] = useState(""), [only, setOnly] = useState<(typeof SHOW)[number]>("All"), [text, setText] = useState("");
  const load = useCallback(async () => {
    setError(""); const r = await fetch("/api/receipts", { signal: AbortSignal.timeout(30_000) }).catch(() => null), body = await r?.json().catch(() => null);
    if (r?.ok && Array.isArray(body?.rows)) setRows(body.rows); else setError(body?.error ?? "The connection was lost.");
  }, []);
  useEffect(() => { load(); }, [load]);
  const q = text.trim().toLowerCase(), shown = rows?.filter(({ wallet, signature, receipt: r }) => (only === "All" || r.verdict === only.toUpperCase()) && (!q || [wallet, signature, r.proof, r.publicData, known(r)?.name ?? ""].some((s) => s.toLowerCase().includes(q))));
  return <div className="receipts">
    <div className="filter" role="group" aria-label="Filter">
      <div className="only">{SHOW.map((s) => <button key={s} aria-pressed={only === s} onClick={() => setOnly(s)}>{s}</button>)}</div>
      <input type="search" aria-label="Search by wallet, proof or transaction" placeholder="Wallet, proof or transaction" value={text} maxLength={100} autoCapitalize="none" autoCorrect="off" onChange={(e) => setText(e.target.value)} />
    </div>
    <div className="list" role="status" aria-busy={!rows && !error}>
      {error ? <div className="empty"><h2>Could not load receipts</h2><p>{error}</p><button className="btn" onClick={load}>Try again</button></div>
        : !rows ? <Empty title="Loading receipts…" text="Reading from Solana devnet." />
        : !rows.length ? <Empty title="No receipts yet" text="Check a proof and save the first one." />
        : !shown!.length ? <Empty title="Nothing found" text="No receipt fits this filter." />
        : <ul>{shown!.map(({ signature, time, wallet, receipt: r }) => { const k = known(r); return <li key={signature} data-verdict={r.verdict}>
            <b>{r.verdict === "VALID" ? "Valid" : "Invalid"}</b>
            <span><span>{KIND[r.kind]}, {k ? k.name.toLowerCase() : "unknown proof"}</span><small>Proof <code>{cut(r.proof)}</code>{r.verifier !== verifier.sha256 && ". Made with another verifier"}{k && r.verdict === "INVALID" && ". Our own check says valid"}</small></span>
            <span><span>Wallet <code>{cut(wallet)}</code></span><small>{when(time)}</small></span>
            <a href={seeTx(signature)} target="_blank" rel="noreferrer">Transaction</a></li>; })}</ul>}
    </div>
  </div>;
}
