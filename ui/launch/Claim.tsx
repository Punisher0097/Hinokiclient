"use client";
// Creator fees: look what is waiting, claim it, then turn it into native ZEC. Every step is signed by the visitor.
import { useEffect, useRef, useState } from "react";
import { fromUnits, pretty } from "@/lib/amount.ts";
import { ASSETS } from "@/lib/assets.ts";
import type { Step } from "@/lib/coin.ts";
import { coins, watchCoins, type Coin } from "@/lib/device.ts";
import { useShine } from "@/lib/light.ts";
import { call, fromText, signAndSend, words } from "@/lib/send.ts";
import { Label } from "@/ui/Head.tsx";
import { cut, useWallet, WalletBox } from "@/ui/wallet.tsx";
export function Claim() {
  const me = useWallet(), wallet = me?.account.address ?? "", [mint, setMint] = useState(""), [mine, setMine] = useState<Coin[]>([]), [found, setFound] = useState<{ step: Step; at: number } | null>(null), [done, setDone] = useState<{ step: Step; signature: string; sure: boolean } | null>(null), [busy, setBusy] = useState(""), [error, setError] = useState(""), alive = useRef(true);
  useShine(busy ? "busy" : done?.sure ? "closed" : "open"); useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []); useEffect(() => { const list = () => setMine(coins().filter((c) => !wallet || c.wallet === wallet)); list(); setFound(null); return watchCoins(list); }, [wallet]);
  const look = () => call<Step>("/api/launch/build", { kind: "claim", wallet, mint: mint.trim() }, 40_000), say = (s: Step) => `${pretty(s.got!, ASSETS[s.pair].decimals, 8)} ${ASSETS[s.pair].symbol}${s.pair === "ZECSOL" ? " on Solana" : ""}`;
  const act = async (what: string, f: () => Promise<void>) => { setBusy(what); setError(""); try { await f(); } catch (e) { if (alive.current) { setFound(null); setError(words(e)); } } finally { if (alive.current) setBusy(""); } };
  const find = () => act("Looking on Solana", async () => { setDone(null); const step = await look(); if (alive.current) setFound({ step, at: Date.now() }); });
  const claim = () => act("Claiming", async () => { const step = Date.now() - found!.at > 30_000 ? await look() : found!.step, r = await signAndSend({ net: "mainnet", wallet: me!.wallet, account: me!.account, tx: fromText(step.tx), last: step.last, say: (t) => alive.current && setBusy(t) }); if (alive.current) { setDone({ step, signature: r.signature, sure: r.state === "confirmed" }); setFound(null); } });
  const next = (s: Step) => { const all = BigInt(s.got!), a = fromUnits(all, ASSETS[s.pair].decimals); return s.pair === "SOL" ? `/swap#from=SOL&to=ZEC&amount=${a}` : `/bridge#from=ZECSOL&to=ZEC&amount=${a}`; };
  return <section className="card claim" aria-label="Creator fees"><h2>Your creator fees <Label stage="LIVE" /></h2><p>Claim them, then turn them into native ZEC. You sign each step.</p>
    {!!mine.length && <div className="row" role="group" aria-label="Your coins on this device">{mine.map((c) => <button type="button" key={c.mint} className="btn small" aria-pressed={mint === c.mint} onClick={() => { setMint(c.mint); setFound(null); setError(""); }}>{c.symbol}</button>)}</div>}
    <label className="field"><span>Coin address</span><input value={mint} onChange={(e) => { setMint(e.target.value.trim().slice(0, 60)); setFound(null); setError(""); }} placeholder="Of a coin you launched on pump.fun" spellCheck={false} autoCapitalize="none" autoComplete="off" /></label>
    {!me && <WalletBox why="Connect the wallet that launched it." />}
    {found && <p role="status"><b>{say(found.step)}</b> {found.step.pair === "SOL" ? "is waiting, after the network fee." : `is waiting. The claim costs about ${pretty(found.step.sol, 9)} SOL.`}</p>}
    {done && <p role="status"><b>{done.sure ? `${say(done.step)} claimed.` : "Sent, but not confirmed yet."}</b> <a href={`https://explorer.solana.com/tx/${done.signature}`} target="_blank" rel="noreferrer">Transaction {cut(done.signature)}</a></p>}
    {done?.sure ? <a className="btn main" href={next(done.step)}>Swap to native ZEC</a> : <button type="button" className={found ? "btn main" : "btn"} disabled={!!busy || !me || !mint} onClick={found ? claim : find}>{busy ? `${busy}…` : !me ? "Connect your wallet" : found ? "Claim fees" : "Look for fees"}</button>}
    {error && <p className="bad" role="alert">{error}</p>}</section>;
}
