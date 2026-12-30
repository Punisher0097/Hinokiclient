"use client";
// Receipts read from Solana: those of one wallet, or one transaction. Every line of them is a claim of its signer.
import { useCallback, useEffect, useRef, useState } from "react";
import { NET, NOTICE, seeTx, target, TYPES } from "@/lib/receipt.ts";
import type { Found, List, Row } from "@/lib/receipts.ts";
import { call, words } from "@/lib/send.ts";
import { verifier } from "@/lib/verifier.ts";
import { Empty } from "@/ui/parts.tsx";
import { cut, useWallet, WalletBox } from "@/ui/wallet.tsx";

const NAME = { "key-switch": "Key switch", "payment-2x2": "Payment, 2 inputs and 2 outputs" };
const when = (t: number | null) => t ? `${new Date(t * 1000).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}` : "Time unknown";
const NOT: Record<Exclude<Found["state"], "receipt">, [string, string]> = {
  missing: ["No such transaction", "Solana devnet does not know this transaction. It may be on another network, or too new. Devnet can also be reset."],
  failed: ["This transaction failed", "Solana did not accept it, so it holds no receipt."],
  other: ["Not a receipt", "This transaction has no signed text in the exact form of our receipts."],
};
export const ReceiptCard = ({ row: { signature, time, wallet, receipt: r }, again = true }: { row: Row; again?: boolean }) => <article className="card claim" data-verdict={r.verdict}>
  <header><h2>{r.verdict === "valid" ? "Valid" : "Rejected"}</h2><span className="by">Claimed by the signer</span></header>
  <dl className="facts">
    <div><dt>Signed by</dt><dd><code>{wallet}</code></dd></div><div><dt>When</dt><dd>{when(time)}</dd></div>
    <div><dt>Proof type</dt><dd>{NAME[TYPES[r.kind]]}</dd></div><div><dt>SHA-256 of the proof</dt><dd><code>{r.proof}</code></dd></div>
    {r.changed !== null && <div><dt>Test</dt><dd>1 bit changed, byte {r.changed}</dd></div>}
    <div><dt>Verifier commit</dt><dd><code>{r.verifier.slice(0, 12)}</code>{r.verifier === verifier.commit ? ", the one this site uses" : ", not the one this site uses"}</dd></div>
  </dl>
  <p className="note">{NOTICE}</p>
  <div className="row">{again && <a className="btn small main" href={`/check?again=${signature}`}>Run this check again</a>}<a className="btn small" href={seeTx(signature)} target="_blank" rel="noreferrer">Solscan</a></div>
</article>;

type Show = { is: "none" } | { is: "wait" } | { is: "bad"; text: string } | { is: "one"; found: Found } | { is: "list"; wallet: string; list: List };
export function Receipts() {
  const me = useWallet(), mine = me?.account.address, [text, setText] = useState(""), [show, setShow] = useState<Show>({ is: "none" }), run = useRef(0), asked = useRef("");
  const ask = useCallback(async (raw: string) => {
    const n = ++run.current, t = target(raw), set = (s: Show) => { if (run.current === n) setShow(s); }; asked.current = raw;
    if (!t) return set({ is: "bad", text: "Paste a link to a transaction, its signature, or a wallet address." });
    set({ is: "wait" }); const q = "tx" in t ? `tx=${t.tx}` : `wallet=${t.wallet}`; history.replaceState(null, "", `/receipts?${q}`);
    try { if ("tx" in t) set({ is: "one", found: await call<Found>(`/api/receipts/tx?signature=${t.tx}`) }); else set({ is: "list", wallet: t.wallet, list: await call<List>(`/api/receipts?wallet=${t.wallet}`, undefined, 30_000) }); } catch (e) { set({ is: "bad", text: words(e) }); }
  }, []);
  useEffect(() => { const q = new URLSearchParams(location.search), first = q.get("tx") ?? q.get("wallet"); if (first) { setText(first.slice(0, 600)); ask(first); } return () => { run.current++; }; }, [ask]);
  useEffect(() => { if (mine && !asked.current) ask(mine); }, [mine, ask]);
  return <div className="receipts">
    <form className="filter" onSubmit={(e) => { e.preventDefault(); ask(text); }}><input type="search" aria-label="Transaction link, signature or wallet address" placeholder="Transaction link or wallet address" value={text} maxLength={600} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" onChange={(e) => setText(e.target.value)} /><button className="btn small" disabled={!text.trim()}>Look up</button></form>
    <div className="mine"><WalletBox net={NET} why="Or connect your wallet to see your own receipts." />{mine && <button type="button" className="btn small" onClick={() => { setText(""); ask(mine); }}>My receipts</button>}</div>
    <div className="found" role="status" aria-busy={show.is === "wait"}>
      {show.is === "none" ? <Empty title="Nothing to show yet" text="Look up a receipt, or connect your wallet." /> : show.is === "wait" ? <Empty title="Reading from Solana devnet…" text="This can take a few seconds." />
        : show.is === "bad" ? <div className="empty"><h2>Could not look it up</h2><p>{show.text}</p>{target(asked.current) && <button type="button" className="btn" onClick={() => ask(asked.current)}>Try again</button>}</div>
        : show.is === "one" ? show.found.state === "receipt" ? <ReceiptCard row={show.found.row} /> : <Empty title={NOT[show.found.state][0]} text={NOT[show.found.state][1]} />
        : <><p className="note">Receipts of <code>{cut(show.wallet, 6)}</code>, newest first.{show.list.more && " This wallet has more transactions than we look at. Older receipts can still be found by their link."}</p>{show.list.rows.length ? show.list.rows.map((r) => <ReceiptCard key={r.signature} row={r} />) : <Empty title="No receipts" text={show.wallet === mine ? "Check a proof and leave the first one." : "This wallet has left no receipt."} />}</>}
    </div>
  </div>;
}
