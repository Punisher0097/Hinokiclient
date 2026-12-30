"use client";
// Leaves one receipt on Solana devnet. The visitor reads the whole text and the fee before the wallet opens.
import { useCallback, useEffect, useRef, useState } from "react";
import { site } from "@/site.config.ts";
import { build, NET, NOTICE, seeTx, write, type Receipt } from "@/lib/receipt.ts";
import type { Cost } from "@/lib/receipts.ts";
import { call, Say, signAndSend, words } from "@/lib/send.ts";
import { cut, useWallet, WalletBox } from "@/ui/wallet.tsx";

const FAUCET = "https://faucet.solana.com", sol = (lamports: number) => (lamports / 1e9).toLocaleString("en-US", { maximumFractionDigits: 9 });
export const share = (r: Receipt, signature: string) => `https://x.com/intent/post?${new URLSearchParams({ text: `I checked a Zcash Hinoki proof in my browser. Result: ${r.verdict}${r.changed === null ? "" : ", after one bit of it was changed as a test"}. The receipt is on Solana devnet. It records my check, Solana did not verify the proof.`, url: `https://${site.domain}/receipts?tx=${signature}` })}`;

/** `same` looks at the proof again right before signing. `stale` is called if it is no longer the one that was checked. */
export function ReceiptBox({ receipt, same, stale }: { receipt: Receipt; same: () => Promise<boolean>; stale: () => void }) {
  const [open, setOpen] = useState(false), [cost, setCost] = useState<Cost | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(""), [end, setEnd] = useState<{ signature: string; state: "confirmed" | "unsure" } | null>(null);
  const me = useWallet(), wallet = me?.account.address, alive = useRef(true), lock = useRef(false), text = write(receipt);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const load = useCallback(async () => { setError(""); setCost(null); try { const c = await call<Cost>(`/api/receipts/prepare${wallet ? `?wallet=${wallet}` : ""}`); if (alive.current) setCost(c); } catch (e) { if (alive.current) setError(words(e)); } }, [wallet]);
  useEffect(() => { if (open && !end) load(); }, [open, load]); // eslint-disable-line react-hooks/exhaustive-deps
  const poor = !!cost && cost.lamports !== null && cost.lamports < cost.fee;

  const go = async () => {
    if (lock.current || !me) return; lock.current = true; setError(""); setBusy("Looking at the proof again"); // the lock also stops a second click in the same moment
    try {
      if (!(await same())) return stale();
      const c = await call<Cost>(`/api/receipts/prepare?wallet=${wallet}`); if (alive.current) setCost(c); if (c.lamports! < c.fee) return;
      const r = await signAndSend({ net: NET, wallet: me.wallet, account: me.account, tx: build(wallet!, c.blockhash, text), last: c.last, say: (s) => alive.current && setBusy(s), alive: () => alive.current }); if (alive.current) setEnd(r);
    } catch (e) { if (alive.current) setError(e instanceof Say && /^(Nothing|The test run)/.test(e.message) ? e.message : words(e)); } finally { lock.current = false; if (alive.current) setBusy(""); }
  };

  if (!open) return <div className="row leave"><button type="button" className="btn" onClick={() => setOpen(true)}>Leave a receipt on Solana</button><span className="stage" data-stage="DEVNET">DEVNET</span></div>;
  return <section className="receipt card" aria-label="Receipt" data-state={end ? end.state : busy ? "busy" : error ? "error" : "review"}>
    <h2>{end?.state === "confirmed" ? "Your receipt is on Solana devnet" : "Leave a receipt on Solana"} <span className="stage" data-stage="DEVNET">DEVNET</span></h2>
    <p><b>{NOTICE}</b></p>
    <div className="memo"><span>The full text</span><code>{text}</code></div>
    {!end && <>
      <dl className="facts">
        <div><dt>Network fee</dt><dd>{cost ? `${sol(cost.fee)} SOL on devnet` : error ? "Not known" : "Asking Solana…"}</dd></div><div><dt>Our fee</dt><dd>None</dd></div>
        <div><dt>Network</dt><dd>Solana devnet. Its SOL has no value</dd></div>
      </dl>
      <p className="warn">Your wallet address and this receipt become public. Nobody can delete them.</p>
      <WalletBox net={NET} why="Choose the wallet that signs. Set it to devnet." />
    </>}
    <p role="status">{busy ? `${busy}…` : end?.state === "unsure" ? <><b>Not sure yet.</b> The receipt was sent, but we have no answer. Look it up before you try again.</> : null}</p>
    {error && <p className="bad" role="alert">{error}</p>}
    {end ? <div className="row"><a className="btn main" href={seeTx(end.signature)} target="_blank" rel="noreferrer">See it on Solscan</a>{end.state === "confirmed" ? <><a className="btn" href={share(receipt, end.signature)} target="_blank" rel="noreferrer">Share on X</a><a className="btn" href={`/receipts?tx=${end.signature}`}>Your receipt</a></> : <a className="btn" href={`/receipts?tx=${end.signature}`}>Look it up</a>}</div>
      : poor ? <><p>The wallet {cut(wallet!)} has too little devnet SOL for the fee. You can get some for free.</p><div className="row"><a className="btn main" href={FAUCET} target="_blank" rel="noreferrer">Get devnet SOL</a><button type="button" className="btn" onClick={load}>Look again</button></div></>
      : !cost && error ? <div className="row"><button type="button" className="btn" onClick={load}>Try again</button></div>
      : me && <div className="row"><button type="button" className="btn main" disabled={!!busy || !cost} onClick={go}>Sign receipt</button>{!busy && <button type="button" className="btn" onClick={() => setOpen(false)}>Not now</button>}</div>}
  </section>;
}
