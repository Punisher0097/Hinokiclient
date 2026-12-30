"use client";
// Writes one receipt to Solana devnet. The visitor sees every part of it before the wallet asks.
import { useEffect, useRef, useState } from "react";
import { build, DEVNET, find, NOTICE, open, write, type Receipt } from "@/lib/receipt.ts";
import { connect, sign, watchWallets, type Account, type Wallet } from "@/lib/wallets.ts";

const FAUCET = "https://faucet.solana.com", cut = (s: string) => `${s.slice(0, 6)}…${s.slice(-6)}`;
// Phones have no wallet in their normal browser. https://docs.phantom.com/phantom-deeplinks/other-methods/browse
const inPhantom = () => `https://phantom.com/ul/browse/${encodeURIComponent(`${location.origin}/check`)}?ref=${encodeURIComponent(location.origin)}`;
export const seeTx = (signature: string) => `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
class Say extends Error { constructor(text: string, readonly refused = false) { super(text); } }
const ask = async (url: string, init?: RequestInit) => {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) }).catch(() => null), body = await r?.json().catch(() => null);
  if (!r?.ok || !body) throw new Say(body?.error ?? "The connection was lost.", r?.status === 422 || r?.status === 400); return body;
};
type Now = { is: "start" } | { is: "wait"; text: string } | { is: "review"; wallet: Wallet; account: Account; lamports: number } | { is: "error"; text: string } | { is: "done" | "unsure"; signature: string };

export function ReceiptBox({ receipt }: { receipt: Receipt }) {
  const [wallets, setWallets] = useState<Wallet[] | null>(null), [now, setNow] = useState<Now>({ is: "start" }), alive = useRef(true);
  useEffect(() => { alive.current = true; const stop = watchWallets(setWallets); return () => { alive.current = false; stop(); }; }, []);
  const show = (n: Now) => { if (alive.current) setNow(n); };
  const fail = (e: unknown) => show({ is: "error", text: e instanceof Say ? e.message : /reject|denied|declin|cancel/i.test(String((e as Error)?.message)) || (e as { code?: number })?.code === 4001 ? "You closed the request. Nothing was sent." : "The wallet did not finish. Nothing was sent." });

  const choose = async (wallet: Wallet) => {
    show({ is: "wait", text: `Waiting for ${wallet.name}` });
    try { const account = await connect(wallet), { lamports } = await ask(`/api/receipts/prepare?wallet=${account.address}`); show({ is: "review", wallet, account, lamports }); } catch (e) { fail(e); }
  };
  const go = async ({ wallet, account }: { wallet: Wallet; account: Account }) => {
    show({ is: "wait", text: `Confirm in ${wallet.name}` });
    let signature = "", refusedOnly = false; // refused every time means it was never passed on
    try {
      const { blockhash, last } = await ask(`/api/receipts/prepare?wallet=${account.address}`), memo = write(receipt);
      const signed = await sign(wallet, account, build(account.address, blockhash, memo));
      // Wallets may add a fee setting. The receipt itself and its signer must be unchanged.
      let tx; try { tx = open(signed); } catch { throw new Say("The wallet returned a damaged receipt. Nothing was sent."); }
      const hit = find(tx); if (!tx.signed || hit?.wallet !== account.address || write(hit.receipt) !== memo) throw new Say("The wallet changed the receipt. Nothing was sent.");
      show({ is: "wait", text: "Writing to Solana devnet" });
      const body = JSON.stringify({ tx: btoa(String.fromCharCode(...signed)), last }), until = Date.now() + 90_000; let lost = 0, sent = false;
      signature = tx.signature;
      while (alive.current && Date.now() < until) { // the same signed text again and again: it can only count once
        const r = await ask("/api/receipts", { method: "POST", headers: { "content-type": "application/json" }, body }).catch((e: Say) => { if (!e.refused) sent = true; if (++lost > 4) { refusedOnly = !sent; throw e; } return null; });
        if (r) { sent = true; lost = 0; }
        if (r?.state === "confirmed") return show({ is: "done", signature });
        if (r?.state === "failed") return show({ is: "error", text: "Solana refused the receipt. Nothing was recorded." });
        if (r?.state === "expired") return show({ is: "error", text: "The receipt came too late and expired. Nothing was recorded. Please try again." });
        await new Promise((r) => setTimeout(r, 2000));
      }
      show({ is: "unsure", signature });
    } catch (e) { if (signature && refusedOnly) fail(new Say("Solana refused the receipt. Nothing was recorded.")); else if (signature) show({ is: "unsure", signature }); else fail(e); }
  };

  return <section className="receipt card" aria-label="Receipt" data-state={now.is}>
    <h2>Save a receipt <span className="stage">DEVNET</span></h2><p className="note">{NOTICE}</p>
    <div role="status">{now.is === "wait" ? <p>{now.text}…</p> : now.is === "error" ? <p>{now.text}</p> : now.is === "done" ? <p><b>Receipt saved.</b> It is public on Solana devnet.</p> : now.is === "unsure" ? <p><b>Not sure yet.</b> The receipt was sent, but we have no answer. Look it up before you try again.</p> : null}</div>
    {now.is === "start" && (wallets === null ? <p>Looking for wallets…</p> : wallets.length ? <><p>Optional. Pick a wallet to see what would be written.</p><div className="row">{wallets.map((w) => <button key={w.name} className="btn" onClick={() => choose(w)}>{/^data:image\/(png|svg\+xml|webp|jpeg|gif);base64,/.test(w.icon) && <img src={w.icon} width="22" height="22" alt="" />}<span className="name">{w.name}</span></button>)}</div></>
      : <><p>No Solana wallet found in this browser. On a phone, open this site inside your wallet app and check the proof again there. Checking works without one.</p><div className="row phone"><a className="btn" href={inPhantom()}>Open in Phantom</a></div></>)}
    {now.is === "review" && <>
      <dl className="facts">
        <div><dt>You write</dt><dd>&quot;{receipt.verdict}&quot;, with the fingerprints of the proof, its public data and the verifier</dd></div>
        <div><dt>Who can see it</dt><dd>Everyone, together with your wallet address <code>{cut(now.account.address)}</code>. You cannot delete it</dd></div>
        <div><dt>Network</dt><dd>Solana devnet, a test network. Its SOL has no value</dd></div>
        <div><dt>Cost</dt><dd>About {DEVNET.feeLamports / 1e9} devnet SOL. Nothing else leaves your wallet. A transfer of 0 SOL puts the receipt on our public list</dd></div>
      </dl>
      {now.lamports < DEVNET.feeLamports ? <><p>This wallet has no devnet SOL. You can get some for free. Your wallet may need its test network setting switched on.</p><div className="row"><a className="btn main" href={FAUCET} target="_blank" rel="noreferrer">Get devnet SOL</a><button className="btn" onClick={() => choose(now.wallet)}>Look again</button></div></>
        : <div className="row"><button className="btn main" onClick={() => go(now)}>Sign receipt</button><button className="btn" onClick={() => setNow({ is: "start" })}>Cancel</button></div>}
    </>}
    {now.is === "error" && <button className="btn" onClick={() => setNow({ is: "start" })}>Try again</button>}
    {(now.is === "done" || now.is === "unsure") && <div className="row"><a className="btn main" href={seeTx(now.signature)} target="_blank" rel="noreferrer">See transaction</a><a className="btn" href="/receipts">All receipts</a></div>}
  </section>;
}
