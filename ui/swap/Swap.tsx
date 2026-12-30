"use client";
// Swap and Bridge. Form, then the Privacy Guard, then the exact terms, then the wallet, then the live status.
import { useCallback, useEffect, useRef, useState } from "react";
import { renderSVG } from "uqr";
import { fromUnits, pretty, toUnits, usd } from "@/lib/amount.ts";
import { ASSETS, isAsset, isPair, type Asset } from "@/lib/assets.ts";
import { isEvm, payLink } from "@/lib/chains.ts";
import { clearAll, keep, markUsed, past, usedCount, type Past } from "@/lib/device.ts";
import { useShine } from "@/lib/light.ts";
import type { Purse } from "@/lib/rpc.ts";
import { call, purseOf, Say, signAndSend, words } from "@/lib/send.ts";
import { isDeposit, SLIPPAGE, wrongAddress, zcashLink, type Quote } from "@/lib/swap.ts";
import { Copy } from "@/ui/Copy.tsx";
import { Guard } from "@/ui/swap/Guard.tsx";
import { Status } from "@/ui/swap/Status.tsx";
import { Tiles, usePrice } from "@/ui/swap/Tiles.tsx";
import { useWallet, WalletBox } from "@/ui/wallet.tsx";

const SPARE = 3_000_000n; // lamports that stay in the wallet: network fee, and opening the token account at the deposit address
type Step = "form" | "guard" | "review" | "status" | "reopen";
const minutes = (s: number) => s < 90 ? "about a minute" : `about ${Math.round(s / 60)} minutes`, clock = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export function Swap({ coins }: { coins: readonly Asset[] }) {
  const me = useWallet(), wallet = me?.account.address ?? "";
  const [step, setStep] = useState<Step>("form"), [coin, setCoin] = useState<Asset>(coins[0]), [toZec, setToZec] = useState(true), [amount, setAmount] = useState(""), [zcash, setZcash] = useState(""), [there, setThere] = useState(""), [slippage, setSlippage] = useState(100);
  const [quote, setQuote] = useState<Quote | null>(null), [deposit, setDeposit] = useState(""), [purse, setPurse] = useState<Purse | null>(null), [busy, setBusy] = useState(""), [error, setError] = useState(""), [secret, setSecret] = useState(false), [now, setNow] = useState(0), [mine, setMine] = useState<Past[]>([]), [used, setUsed] = useState(0);
  const alive = useRef(true), top = useRef<HTMLDivElement>(null), field = useRef<HTMLTextAreaElement>(null);
  const from: Asset = toZec ? coin : "ZEC", to: Asset = toZec ? "ZEC" : coin, F = ASSETS[from], T = ASSETS[to], units = toUnits(amount, F.decimals), price = usePrice(from, to, units, slippage, step === "form");
  const C = ASSETS[coin], onSol = C.chain === "sol"; // coins on Solana are paid in the wallet, all others by scanning or copying
  const other = onSol ? toZec ? wallet : there || wallet : there, wrongZ = zcash.trim() ? wrongAddress("ZEC", zcash) : null, wrongT = !(toZec && onSol) && other.trim() ? wrongAddress(coin, other.trim()) : null;
  const held = purse && toZec && onSol ? (F.mint ? BigInt(purse.tokens[F.mint]?.units ?? 0) : BigInt(purse.lamports)) : null, spare = F.mint ? 0n : SPARE;
  const short = !!units && held !== null && (units + spare > held || (!!F.mint && BigInt(purse!.lamports) < SPARE)), late = !!quote?.deadline && now > Date.parse(quote.deadline) - 90_000;
  useShine(busy ? "busy" : error ? "crack" : "open");

  const go = (s: Step) => { setStep(s); setError(""); requestAnimationFrame(() => { const y = top.current?.getBoundingClientRect().top ?? 0; if (y < 0) top.current?.scrollIntoView({ block: "start" }); }); };
  const open = useCallback((d: string) => { setDeposit(d); setStep("status"); history.replaceState(null, "", `#deposit=${encodeURIComponent(d)}`); }, []);
  useEffect(() => { alive.current = true; setMine(past()); setUsed(usedCount());
    const h = new URLSearchParams(location.hash.slice(1)), d = h.get("deposit"), a = h.get("from"), b = h.get("to"); // after the #, so that this server never sees it
    if (d && isDeposit(d)) open(d); else if (isAsset(a) && isAsset(b) && isPair(a, b)) { const c = a === "ZEC" ? b : a; if (coins.includes(c)) { setCoin(c); setToZec(b === "ZEC"); setAmount((h.get("amount") ?? "").replace(/[^\d.]/g, "").slice(0, 24)); } }
    return () => { alive.current = false; }; }, [coins, open]);
  const load = useCallback(async () => { if (!wallet) return setPurse(null); try { const p = await purseOf("mainnet", wallet); if (alive.current) setPurse(p); } catch { if (alive.current) setPurse(null); } }, [wallet]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (step !== "review") return; setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [step]);

  const flip = () => { setToZec(!toZec); setAmount(price.quote ? fromUnits(price.quote.amountOut, T.decimals, 6) : ""); };
  const paste = (value: string) => { const bad = value.trim() ? wrongAddress("ZEC", value) : null; if (bad?.includes("looks like a secret")) { setZcash(""); setSecret(true); } else { setSecret(false); setZcash(value.slice(0, 2100)); } };
  const why = !amount || !units ? "Enter an amount" : price.error && !price.quote ? "Try another amount" : toZec && onSol && !wallet ? "Connect your wallet" : short ? (F.mint && held! >= units ? "Not enough SOL for the fee" : `Not enough ${F.symbol}`) : !zcash.trim() ? "Enter your Zcash address" : wrongZ ? "Check the Zcash address" : !other.trim() ? `Enter your ${C.place} address` : wrongT ? `Check the ${C.place} address` : !price.quote ? "Getting a price" : "";
  const terms = async () => {
    setBusy("Getting your quote"); setError("");
    try {
      const q = await call<Quote>("/api/swap/quote", { dry: false, from, to, amount: String(units), recipient: toZec ? zcash : other.trim(), refund: toZec ? other.trim() : zcash, slippage }, 25_000); if (!alive.current) return;
      setQuote(q); markUsed(zcash).then(() => setUsed(usedCount())); go("review");
    } catch (e) { if (alive.current) setError(words(e)); } finally { if (alive.current) setBusy(""); }
  };
  const link = (q: Quote) => (F.chain === "zec" ? zcashLink : (a: string, n: string) => payLink(F.chain, a, n))(q.deposit!, fromUnits(q.amountIn, F.decimals));
  const started = (q: Quote) => { const p = { deposit: q.deposit!, text: `${pretty(q.amountIn, F.decimals)} ${F.symbol} to ${T.symbol}`, at: Date.now() }; keep(p); setMine(past()); open(q.deposit!); };
  const pay = async (q: Quote) => {
    if (!me) return; setError(""); setBusy("Preparing the payment");
    try {
      const p = await purseOf("mainnet", wallet), t = F.mint ? p.tokens[F.mint] : null; setPurse(p);
      if (F.mint ? !t || BigInt(t.units) < BigInt(q.amountIn) : BigInt(p.lamports) < BigInt(q.amountIn) + 10_000n) throw new Say(`There is not enough ${F.symbol} in this wallet. Nothing was sent.`);
      const { payment } = await import("@/lib/pay.ts"), tx = payment({ wallet, to: q.deposit!, units: BigInt(q.amountIn), blockhash: p.blockhash, token: F.mint ? { mint: F.mint, account: t!.account, decimals: F.decimals } : undefined });
      const r = await signAndSend({ net: "mainnet", wallet: me.wallet, account: me.account, tx, last: p.last, say: (s) => alive.current && setBusy(s), alive: () => alive.current });
      call("/api/swap/sent", { deposit: q.deposit, tx: r.signature }).catch(() => {}); if (alive.current) started(q);
    } catch (e) { if (alive.current) setError(words(e)); } finally { if (alive.current) setBusy(""); }
  };

  if (step === "status") return <div ref={top} className="flow-box"><Status key={deposit} deposit={deposit} record={quote?.deposit === deposit ? quote.record : undefined} onNew={() => { history.replaceState(null, "", location.pathname); setQuote(null); setAmount(""); go("form"); load(); }} /></div>;
  const list = !!(mine.length || used) && <details className="card past"><summary>On this device</summary>
    {mine.length ? <ul>{mine.map((m) => <li key={m.deposit}><button type="button" className="link" onClick={() => open(m.deposit)}>{m.text}</button><small>{new Date(m.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small></li>)}</ul> : null}
    <p className="note">Kept only here: your swaps, and salted hashes of {used} used Zcash address{used === 1 ? "" : "es"}, to warn you before you use one twice.</p><button type="button" className="btn small" onClick={() => { clearAll(); setMine([]); setUsed(0); }}>Clear</button></details>;

  return <div ref={top} className="flow-box">
    {step === "form" && <section className="card swap" aria-label="Swap form">
      <Tiles {...{ from, to, amount, price }} onAmount={setAmount} onFlip={flip} coins={coins} onCoin={(c) => { if (ASSETS[c].chain !== C.chain && !(isEvm(ASSETS[c].chain) && isEvm(C.chain))) setThere(""); setCoin(c); }} balance={held !== null ? pretty(held, F.decimals, 5) : null} onMax={held !== null && held > spare ? () => setAmount(fromUnits(held - spare, F.decimals)) : undefined} />
      <label className="field"><span>{toZec ? "Your Zcash address, to receive" : "Your Zcash address, for a refund"}</span><textarea ref={field} rows={2} value={zcash} onChange={(e) => paste(e.target.value)} aria-invalid={!!wrongZ} placeholder="u1…, t1… or t3…" spellCheck={false} autoCapitalize="none" autoCorrect="off" autoComplete="off" /></label>
      {(wrongZ || secret) && <p className="bad" role="alert">{secret ? "That looks like a secret or a viewing key. We removed it. Never type one into a website." : wrongZ}</p>}
      {!(toZec && onSol) && <><label className="field"><span>Your {C.place} address, {toZec ? "for a refund" : "to receive"}</span><input value={there} onChange={(e) => setThere(e.target.value.trim().slice(0, 100))} placeholder={onSol ? wallet || "Paste it, or connect a wallet" : isEvm(C.chain) ? "0x…" : "Paste it"} aria-invalid={!!wrongT} spellCheck={false} autoCapitalize="none" autoCorrect="off" autoComplete="off" /></label>{wrongT && <p className="bad" role="alert">{wrongT}</p>}</>}
      {onSol && <WalletBox why={toZec ? `Connect the wallet you pay with. A refund goes back to it.` : "Optional. Connect a wallet to receive there."} />}
      <div className="slip"><span id="slip">Price may move by</span><div className="tabs mini" role="group" aria-labelledby="slip">{SLIPPAGE.map((s) => <button type="button" key={s} aria-pressed={slippage === s} onClick={() => setSlippage(s)}>{s / 100}%</button>)}</div></div>
      <p className="note line" role="status">{price.error || (price.quote ? <>At least {pretty(price.quote.minOut, T.decimals)} {T.symbol}. Usually {minutes(price.quote.seconds)}. All costs are included.</> : price.busy ? "Getting a live price…" : "We take no fee. We never hold your coins.")}</p>
      <button type="button" className="btn main" disabled={!!why} onClick={() => go("guard")}>{why || "Continue"}</button>
      <button type="button" className="link" onClick={() => go("reopen")}>Open an earlier swap</button>
    </section>}
    {step === "guard" && <div className="card swap"><Guard address={zcash.trim()} role={toZec ? "receiving" : "refund"} onOther={() => { setZcash(""); go("form"); setTimeout(() => field.current?.focus(), 50); }} onGo={terms} />
      <p className="note line" role="status">{busy ? `${busy}…` : ""}</p>{error && <p className="bad" role="alert">{error}</p>}</div>}
    {step === "review" && quote && <section className="card swap" aria-label="Your swap">
      <h2>{late ? "This quote has expired" : "Check everything before you pay"}</h2>
      <dl className="lines">
        <div className="lead"><dt>You send exactly</dt><dd>{pretty(quote.amountIn, F.decimals, 18)} {F.symbol} <small>on {F.place}</small></dd></div>
        {F.contract && <div><dt>Token</dt><dd><code className="addr">{F.contract}</code></dd></div>}<div><dt>To this address</dt><dd><code className="addr">{quote.deposit}</code></dd></div>
        <div className="lead"><dt>You receive, about</dt><dd>{pretty(quote.amountOut, T.decimals, 8)} {T.symbol} <small>on {T.place}</small></dd></div>
        <div><dt>At least</dt><dd>{pretty(quote.minOut, T.decimals, 8)} {T.symbol}, or you get a refund</dd></div>
        <div><dt>Goes to</dt><dd><code className="addr">{quote.recipient}</code></dd></div>
        <div><dt>All costs together</dt><dd>{quote.usdIn > 0 && quote.usdOut > 0 ? `${usd(Math.max(0, quote.usdIn - quote.usdOut))} (${Math.max(0, 100 - quote.usdOut / quote.usdIn * 100).toFixed(2)}%)` : "Not known"}{quote.withdrawFee && `, with a payout fee of ${pretty(quote.withdrawFee, T.decimals, 8)} ${T.symbol}`}. Your network fee is extra. We take nothing</dd></div>
        <div><dt>Send before</dt><dd>{clock(quote.deadline!)}. Later deposits can be lost</dd></div>
        <div><dt>If it fails</dt><dd>The {F.symbol} goes back to <code className="addr">{quote.refund}</code>{quote.refundFee && ` minus ${pretty(quote.refundFee, F.decimals, 12)} ${F.symbol}`}</dd></div>
      </dl>
      {late ? <button type="button" className="btn main" onClick={terms} disabled={!!busy}>Get a new quote</button>
        : toZec && onSol ? <button type="button" className="btn main" onClick={() => pay(quote)} disabled={!!busy || !wallet || wallet !== quote.refund}>{busy ? `${busy}…` : `Pay ${pretty(quote.amountIn, F.decimals, 6)} ${F.symbol}`}</button>
        : <div className="zpay"><div className="qr" role="img" aria-label={`Payment code for your ${F.place} wallet`} dangerouslySetInnerHTML={{ __html: renderSVG(link(quote), { border: 2, blackColor: "#0b080d", whiteColor: "#fff3ec" }) }} />
            <div className="stack">{toZec ? <p><b>Send only {F.symbol} on {F.place}.</b> Another coin or network is lost. Pay the fee of your wallet or exchange on top, so that the exact amount arrives.</p> : <p>Scan this with your Zcash wallet, or copy both. Send it in one payment.</p>}<Copy text={fromUnits(quote.amountIn, F.decimals)}>Copy amount</Copy><Copy text={quote.deposit!}>Copy address</Copy>{!isEvm(F.chain) && <a className="btn small phone" href={link(quote)}>Open wallet</a>}<button type="button" className="btn main" onClick={() => started(quote)}>I have sent it</button></div></div>}
      {toZec && onSol && !late && wallet !== quote.refund && <p className="bad">The wallet has changed. Go back and start again.</p>}
      {error && <p className="bad" role="alert">{error}</p>}
      {!busy && <button type="button" className="link" onClick={() => go("form")}>Back</button>}
    </section>}
    {step === "reopen" && <Reopen onOpen={open} onBack={() => go("form")} />}
    {(step === "form" || step === "reopen") && list}
  </div>;
}
function Reopen({ onOpen, onBack }: { onOpen: (d: string) => void; onBack: () => void }) {
  const [text, setText] = useState(""), ok = isDeposit(text.trim());
  return <form className="card swap" onSubmit={(e) => { e.preventDefault(); if (ok) onOpen(text.trim()); }}><h2>Open an earlier swap</h2>
    <label className="field"><span>Deposit address of the swap</span><textarea rows={2} value={text} onChange={(e) => setText(e.target.value.slice(0, 500))} spellCheck={false} autoCapitalize="none" autoCorrect="off" autoComplete="off" /></label>
    {text.trim() && !ok && <p className="bad">This is not a deposit address.</p>}
    <button className="btn main" disabled={!ok}>Show status</button><button type="button" className="link" onClick={onBack}>Back</button></form>;
}
