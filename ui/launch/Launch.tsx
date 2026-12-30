"use client";
// Launch a coin on pump.fun: form, review with every cost, then each step with its real state on Solana. The coin's own key is made in this browser and signs once.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Keypair } from "@solana/web3.js";
import { pretty, toUnits } from "@/lib/amount.ts";
import { ASSETS } from "@/lib/assets.ts";
import { EMPTY, LIMITS, MOST, problems, type Form, type Gate, type Pair, type Step } from "@/lib/coin.ts";
import { keepCoin } from "@/lib/device.ts";
import { useShine } from "@/lib/light.ts";
import type { Purse } from "@/lib/rpc.ts";
import { call, fromText, purseOf, Say, signAndSend, words } from "@/lib/send.ts";
import { Copy } from "@/ui/Copy.tsx";
import { CoinShare } from "@/ui/launch/CoinShare.tsx";
import { Mark } from "@/ui/Mark.tsx";
import { StatusMark } from "@/ui/parts/reactbits/StatusMark.tsx";
import { useWallet, WalletBox } from "@/ui/wallet.tsx";
type Key = keyof Form | "image" | "buy"; type Line = { name: string; mark: "pending" | "running" | "done" | "failed"; note?: string; signature?: string };
type Ready = { step: Step; key: Keypair; uri: string; at: number };
const tx = (s: string) => `https://explorer.solana.com/tx/${s}`, FEE_SPARE = 12_000_000n, SAY_MOST = { ZECSOL: "0.5 ZEC", SOL: "5 SOL" } as const;
export function Launch() {
  const me = useWallet(), wallet = me?.account.address ?? "", [form, setForm] = useState<Form>(EMPTY), [image, setImage] = useState<{ file: File; url: string } | null>(null), [pair, setPair] = useState<Pair>("ZECSOL"), [first, setFirst] = useState(""), [holders, setHolders] = useState(false), [seen, setSeen] = useState<Partial<Record<Key, boolean>>>({});
  const [gate, setGate] = useState<Gate | null>(null), [purse, setPurse] = useState<Purse | null>(null), [ready, setReady] = useState<Ready | null>(null), [agreed, setAgreed] = useState(false), [lines, setLines] = useState<Line[]>([]), [coin, setCoin] = useState(""), [busy, setBusy] = useState(""), [error, setError] = useState(""), alive = useRef(true), top = useRef<HTMLDivElement>(null);
  const A = ASSETS[pair], buy = first.trim() ? toUnits(first, A.decimals) : 0n, failed = lines.some((l) => l.mark === "failed"), running = lines.some((l) => l.mark === "running");
  const bad: Partial<Record<Key, string>> = { ...problems(form), ...(image ? {} : { image: "Choose a picture." }), ...(buy === null ? { buy: "Enter a number." } : buy > MOST[pair] ? { buy: `${SAY_MOST[pair]} at most.` } : {}) };
  const held = purse ? pair === "SOL" ? BigInt(purse.lamports) : BigInt(purse.tokens[A.mint!]?.units ?? 0) : null, sol = BigInt(purse?.lamports ?? 0), short = held !== null && (pair === "SOL" ? sol < (buy ?? 0n) + FEE_SPARE : sol < FEE_SPARE || held < (buy ?? 0n));
  useShine(failed ? "crack" : running || busy ? "busy" : coin ? "closed" : error ? "crack" : "open");
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { call<Gate>(`/api/launch/open${wallet ? `?wallet=${wallet}` : ""}`).then((g) => alive.current && setGate(g), (e) => alive.current && setGate({ open: false, reason: words(e) })); if (!wallet) setPurse(null); else purseOf("mainnet", wallet).then((p) => alive.current && setPurse(p), () => alive.current && setPurse(null)); }, [wallet]);
  useEffect(() => { if (!running) return; const stop = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", stop); return () => removeEventListener("beforeunload", stop); }, [running]);
  const stage = lines.length ? 2 : ready ? 1 : 0; useLayoutEffect(() => { if ((top.current?.getBoundingClientRect().top ?? 0) < 0) top.current?.scrollIntoView({ block: "start", behavior: "instant" }); }, [stage]); // before the browser draws, so nothing jumps
  const pick = (f?: File) => { setSeen((s) => ({ ...s, image: true })); if (!f) return; if (f.size > LIMITS.imageBytes || !/^image\/(png|jpeg|gif|webp)$/.test(f.type)) { setError(f.size > LIMITS.imageBytes ? "The picture is larger than 4 MB." : "Use a PNG, JPG, GIF or WebP picture."); return; } setError(""); if (image) URL.revokeObjectURL(image.url); setImage({ file: f, url: URL.createObjectURL(f) }); };
  const build = (mint: string, uri: string) => call<Step>("/api/launch/build", { kind: "create", wallet, mint, name: form.name, symbol: form.symbol, uri, pair, buy: String(buy ?? 0n), holders }, 40_000);
  const review = async () => {
    setSeen({ name: true, symbol: true, description: true, twitter: true, telegram: true, website: true, image: true, buy: true }); setError("");
    if (Object.keys(bad).length) { requestAnimationFrame(() => { const e = top.current?.querySelector<HTMLElement>("[aria-invalid=true]"); e?.focus(); }); return; }
    try {
      setBusy("Storing the picture and texts"); const f = new FormData(); f.append("wallet", wallet); f.append("image", image!.file); for (const [k, v] of Object.entries(form)) f.append(k, v);
      const r = await fetch("/api/launch/upload", { method: "POST", body: f, signal: AbortSignal.timeout(55_000) }).catch(() => null), out = await r?.json().catch(() => null); if (!r?.ok || !out?.uri) throw new Say(out?.error ?? "The connection was lost. Please try again.");
      setBusy("Testing the launch on Solana"); const { Keypair } = await import("@solana/web3.js"), key = Keypair.generate(), step = await build(key.publicKey.toBase58(), out.uri); if (alive.current) { setReady({ step, key, uri: out.uri, at: Date.now() }); setAgreed(false); }
    } catch (e) { if (alive.current) setError(words(e)); } finally { if (alive.current) setBusy(""); }
  };
  const list = useRef<Line[]>([]), mark = (i: number, l: Partial<Line>) => { list.current = list.current.map((x, j) => (j === i ? { ...x, ...l } : x)); if (alive.current) setLines(list.current); };
  const send = async (i: number, step: Step, key?: Keypair) => {
    const { VersionedTransaction } = await import("@solana/web3.js"), also = key ? (b: Uint8Array) => { const t = VersionedTransaction.deserialize(b); t.sign([key]); return t.serialize(); } : undefined;
    const r = await signAndSend({ net: "mainnet", wallet: me!.wallet, account: me!.account, tx: fromText(step.tx), last: step.last, also, say: (note) => mark(i, { note }) }); mark(i, { signature: r.signature }); if (r.state === "unsure") throw new Say("Sent, but not confirmed yet. Look at the transaction before you try again."); mark(i, { mark: "done", note: "" });
  };
  const buyNow = async (i: number, mint: string) => { mark(i, { mark: "running", note: "Building your first buy" }); try { await send(i, await call<Step>("/api/launch/build", { kind: "buy", wallet, mint, buy: String(buy) }, 40_000)); } catch (e) { mark(i, { mark: "failed", note: words(e) }); } };
  const launch = async (r: Ready) => {
    const mint = r.key.publicKey.toBase58(), two = !!buy && !r.step.joined; list.current = [{ name: r.step.joined ? "Create the coin and buy" : "Create the coin", mark: "running" }, ...(two ? [{ name: "Your first buy", mark: "pending" as const }] : [])]; setLines(list.current); setError("");
    try { const step = Date.now() - r.at > 30_000 ? await build(mint, r.uri) : r.step; await send(0, step, r.key); if (!holders) keepCoin({ mint, name: form.name, symbol: form.symbol, pair, wallet }); if (alive.current) setCoin(mint); }
    catch (e) { mark(0, { mark: "failed", note: words(e) }); return; }
    if (two) await buyNow(1, mint);
  };
  const again = () => { setLines([]); setReady(null); setCoin(""); setForm(EMPTY); setImage(null); setFirst(""); setHolders(false); setSeen({}); setError(""); };
  const why = !gate ? "One moment" : !wallet ? "Connect your wallet" : !gate.open ? "Not open yet" : short ? sol < FEE_SPARE ? "Not enough SOL for the fees" : `Not enough ${A.symbol}` : "";
  const field = (k: keyof Form, name: string, o: { note?: string; area?: boolean; max: number; ph?: string; link?: boolean }) => { const wrong = seen[k] ? bad[k] : undefined, p = { value: form[k], maxLength: o.max, placeholder: o.ph, "aria-invalid": !!wrong, "aria-describedby": `n-${k}`, spellCheck: !o.link, autoComplete: "off", ...(o.link ? { type: "url", autoCapitalize: "none" } : {}), onBlur: () => form[k] && setSeen((s) => ({ ...s, [k]: true })), onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { const v = k === "symbol" ? e.target.value.toUpperCase() : e.target.value; setForm((f) => ({ ...f, [k]: v })); } };
    return <label className="field" key={k}><span>{name}</span>{o.area ? <textarea rows={3} {...p} /> : <input {...p} />}<small id={`n-${k}`} className={wrong ? "bad" : ""}>{wrong ?? o.note ?? ""}</small></label>; };

  if (lines.length) return <div className="flow-box" ref={top}><section className="card swap launch" data-state={failed ? "failed" : running ? "running" : "done"} aria-label="Launch progress">
    <div className="status-top"><Mark size={56} state={failed ? "crack" : running ? "busy" : "closed"} /><div role="status"><h2>{coin ? failed ? "Your coin is live, the buy is missing" : running ? "Your coin is live" : `${form.name} is live` : failed ? "Not launched" : "Launching"}</h2><p>{coin ? "It is on Solana now and cannot be undone." : failed ? "No coin was made, unless the transaction below says otherwise." : "Keep this page open."}</p></div></div>
    <ol className="progress">{lines.map((l) => <li key={l.name} data-mark={l.mark}><StatusMark status={l.mark} /><span>{l.name}{l.note && <small>{l.note}</small>}</span>{l.signature && <a href={tx(l.signature)} target="_blank" rel="noreferrer">Transaction</a>}</li>)}</ol>
    {coin && <div className="deposit"><small>Coin address</small><code className="addr">{coin}</code></div>}
    {coin && <CoinShare coin={{ mint: coin, name: form.name, symbol: form.symbol }} />}
    {!running && <div className="stack">{coin && <a className="btn main" href={`https://pump.fun/coin/${coin}`} target="_blank" rel="noreferrer">See it on pump.fun</a>}{coin && failed && <button type="button" className="btn" onClick={() => buyNow(1, coin)}>Try the first buy again</button>}{coin && <Copy text={coin} className="btn" what="the coin address">Copy coin address</Copy>}
      <button type="button" className="link" onClick={coin ? again : () => { setLines([]); }}>{coin ? "Launch another coin" : "Back to the review"}</button></div>}</section></div>;
  if (ready) return <div className="flow-box" ref={top}><section className="card swap launch" aria-label="Review"><div className="status-top"><img className="coin-pic" src={image!.url} alt="" width="72" height="72" /><div><h2>{form.name}</h2><p>${form.symbol}</p></div></div>
    <dl className="lines"><div><dt>Paired with</dt><dd>{pair === "SOL" ? "SOL" : "ZEC on Solana"}</dd></div>
      <div><dt>{ready.step.joined ? "Making the coin, first buy and network fee" : "Making the coin and network fee"}</dt><dd>{pretty(ready.step.sol, 9)} SOL{ready.step.joined && pair !== "SOL" ? ` and ${pretty(BigInt(ready.step.got!) * -1n, A.decimals)} ZEC` : ""}</dd></div>
      {!!buy && !ready.step.joined && <div><dt>Your first buy</dt><dd>{pretty(buy, A.decimals)} {A.symbol} at most, plus about 0.004 SOL for new accounts</dd></div>}<div><dt>Our fee</dt><dd>None</dd></div><div><dt>Creator fees</dt><dd>{holders ? "Go to the people who hold the coin, for good. You get none" : <>Go to your wallet {pair === "SOL" ? "in SOL" : "in ZEC on Solana"}</>}</dd></div></dl>
    <p className="note">{!!buy && !ready.step.joined ? "You sign two transactions. Your first buy comes second, so somebody else can buy before you." : "You sign one transaction."} We ran it on Solana without sending it.</p>
    <label className="tick"><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /><span>I know that this coin can lose all value and that a launch cannot be undone.</span></label>
    <button type="button" className="btn main" disabled={!agreed} onClick={() => launch(ready)}>Launch {form.symbol}</button><button type="button" className="link" onClick={() => setReady(null)}>Back</button></section></div>;
  return <div className="flow-box" ref={top}><form className="card swap launch" aria-label="Launch form" noValidate onSubmit={(e) => { e.preventDefault(); if (!why && !busy) review(); }}>
    <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}><input type="file" accept="image/png,image/jpeg,image/gif,image/webp" aria-invalid={!!(seen.image && bad.image)} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />{image ? <img className="coin-pic" src={image.url} alt="Your picture" width="72" height="72" /> : <i aria-hidden="true">+</i>}<span><b>{image ? "Change the picture" : "Choose a picture"}</b><small className={seen.image && bad.image ? "bad" : ""}>{seen.image && bad.image ? bad.image : "PNG, JPG, GIF or WebP, up to 4 MB"}</small></span></label>
    <div className="pairs">{field("name", "Name", { max: LIMITS.name })}{field("symbol", "Ticker", { max: LIMITS.symbol })}</div>{field("description", "Description", { area: true, max: LIMITS.description, note: "Optional" })}
    <details className="how"><summary>Links</summary><div className="stack">{field("twitter", "X", { max: LIMITS.link, link: true, ph: "https://x.com/name" })}{field("telegram", "Telegram", { max: LIMITS.link, link: true, ph: "https://t.me/name" })}{field("website", "Website", { max: LIMITS.link, link: true, ph: "https://" })}</div></details>
    <fieldset className="pick two-up"><legend>Pair with</legend>{([["ZECSOL", "ZEC", "Creator fees arrive in ZEC on Solana"], ["SOL", "SOL", "Creator fees arrive in SOL"]] as const).map(([id, name, note]) => <label key={id}><input type="radio" name="pair" checked={pair === id} onChange={() => { setPair(id); setFirst(""); }} /><span><b>{name}</b><small>{note}</small></span></label>)}</fieldset>
    <label className="tick"><input type="checkbox" checked={holders} onChange={(e) => setHolders(e.target.checked)} /><span><b>Holder rewards</b><small>Every creator fee goes to the people who hold the coin. pump.fun pays them out. You get none, and this can never be changed.</small></span></label>
    <label className="field"><span>Your first buy, in {A.symbol}</span><input inputMode="decimal" value={first} placeholder="0" autoComplete="off" aria-invalid={!!(seen.buy && bad.buy)} aria-describedby="n-buy" onChange={(e) => setFirst(e.target.value.replace(",", ".").replace(/[^\d.]/g, "").slice(0, 20))} onBlur={() => setSeen((s) => ({ ...s, buy: true }))} /><small id="n-buy" className={seen.buy && bad.buy ? "bad" : ""}>{(seen.buy && bad.buy) || `Optional. ${SAY_MOST[pair]} at most.${held !== null ? ` You have ${pretty(held, A.decimals, 5)}.` : ""}`}</small></label>
    <WalletBox why="Connect the wallet you launch with." />{gate && !gate.open && <p className="note" role="status">{gate.reason} You can already try the form.</p>}
    <button type="submit" className="btn main" disabled={!!why || !!busy}>{busy ? `${busy}…` : why || "Review launch"}</button>{error && <p className="bad" role="alert">{error}</p>}</form></div>;
}
