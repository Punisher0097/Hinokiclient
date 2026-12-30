"use client";
// Trades on Solana through Jupiter. The order is shown in plain words before the wallet opens.
import { useCallback, useEffect, useRef, useState } from "react";
import { fromUnits, pretty, rough, toUnits, usd } from "@/lib/amount.ts";
import { about, learn, PAIRS, USDC_MINT, ZEC_MINT } from "@/lib/assets.ts";
import { useShine } from "@/lib/light.ts";
import { open } from "@/lib/receipt.ts";
import type { Purse } from "@/lib/rpc.ts";
import { call, fromText, purseOf, Say, toText, unchanged, words } from "@/lib/send.ts";
import { type Done, ORDER_SECONDS, type Order } from "@/lib/trade.ts";
import { sign } from "@/lib/wallets.ts";
import { Mark } from "@/ui/Mark.tsx";
import { Tiles, useAsk } from "@/ui/swap/Tiles.tsx";
import { useWallet, WalletBox } from "@/ui/wallet.tsx";
const SPARE = 10_000_000n, see = (s: string) => `https://explorer.solana.com/tx/${s}`;
export type Token = { mint: string; symbol: string; decimals: number; program: string };
const COIN_PAIRS = ["ZECSOL", "SOL", "USDC"] as const;
/** Without a token this is ZEC against SOL or USDC. */
export function Trade({ token }: { token?: Token }) {
  if (token) learn(token.mint, token); const base = token?.mint ?? "ZECSOL";
  const me = useWallet(), wallet = me?.account.address ?? "", [coin, setCoin] = useState<string>(token ? "ZECSOL" : "SOL"), [buy, setBuy] = useState(true), [amount, setAmount] = useState(""), [purse, setPurse] = useState<Purse | null>(null), [order, setOrder] = useState<Order | null>(null), [left, setLeft] = useState(0), [busy, setBusy] = useState(""), [error, setError] = useState(""), [done, setDone] = useState<Done | null>(null), alive = useRef(true);
  const from = buy ? coin : base, to = buy ? base : coin, F = about(from), T = about(to), units = toUnits(amount, F.decimals), price = useAsk<Order>(units && !order && !done ? `${from} ${to} ${units}` : "", () => call("/api/trade/order", { from, to, amount: String(units) }), 12_000);
  const held = purse ? F.mint ? BigInt(purse.tokens[F.mint]?.units ?? 0) : BigInt(purse.lamports) : null, spare = F.mint ? 0n : SPARE, short = !!units && held !== null && units + spare > held;
  useShine(busy ? "busy" : done ? done.state === "confirmed" ? "closed" : done.state === "failed" ? "crack" : "busy" : error ? "crack" : "open");
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const load = useCallback(() => { if (!wallet) setPurse(null); else purseOf("mainnet", wallet, token && [USDC_MINT, ZEC_MINT, token.mint]).then((p) => alive.current && setPurse(p), () => alive.current && setPurse(null)); }, [wallet, token?.mint]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); setOrder(null); }, [load]);
  useEffect(() => { if (!order) return; const end = Date.now() + ORDER_SECONDS * 1000, tick = () => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))); tick(); const t = setInterval(tick, 500); return () => clearInterval(t); }, [order]);
  const why = !units ? "Enter an amount" : price.error && !price.quote ? "Try another amount" : !wallet ? "Connect your wallet" : short ? `Not enough ${F.symbol}` : !price.quote ? "Getting a price" : "";
  const ask = async () => { setBusy("Building your order and testing it on Solana"); setError(""); try { const o = await call<Order>("/api/trade/order", { from, to, amount: String(units), wallet }, 30_000); if (alive.current) setOrder(o); } catch (e) { if (alive.current) { setOrder(null); setError(words(e)); } } finally { if (alive.current) setBusy(""); } };
  const go = async (o: Order) => {
    if (!me || !o.tx) return; setError(""); setBusy(`Confirm in ${me.wallet.name}`); let sent = "";
    try {
      const asked = fromText(o.tx), signed = await sign(me.wallet, me.account, asked, "mainnet"); let m, same = false; try { m = open(signed); same = unchanged(asked, signed) && toText(signed.slice(1, 1 + 64 * m.signers)) !== toText(asked.slice(1, 1 + 64 * m.signers)); } catch { throw new Say("The wallet returned a damaged transaction. Nothing was sent."); } if (!same) throw new Say("The wallet changed the transaction. Nothing was sent.");
      setBusy("Trading"); const body = { tx: toText(signed), id: o.id, last: o.last }; let out: Done | null = null; // the same signed order can only count once, so asking again is safe
      for (let i = 0; i < 4 && !out && alive.current; i++) { try { out = await call<Done>("/api/trade/execute", body, 60_000); } catch (e) { const s = (e as Say).status; if (s >= 400 && s < 500 && s !== 429 && !sent) throw e; sent = m.signature; await new Promise((r) => setTimeout(r, 2500)); } }
      if (alive.current) { setDone(out ?? { state: "unsure", signature: sent && m.signers === 1 ? sent : null, paid: null, got: null, why: null }); load(); }
    } catch (e) { if (alive.current) setError(words(e)); } finally { if (alive.current) setBusy(""); }
  };
  const again = () => { setOrder(null); setDone(null); setAmount(""); setError(""); };
  if (done) return <section className="card swap trade" data-state={done.state} aria-label="Trade result"><div className="status-top"><Mark size={56} state={done.state === "confirmed" ? "closed" : done.state === "failed" ? "crack" : "busy"} /><div role="status"><h2>{done.state === "confirmed" ? "Trade done" : done.state === "failed" ? "Trade failed" : "Not sure yet"}</h2>
      <p>{done.state === "confirmed" ? done.paid && done.got ? `You paid ${pretty(done.paid, F.decimals, 9)} ${F.symbol} and got ${pretty(done.got, T.decimals, 9)} ${T.symbol}.` : "Solana confirmed it." : done.state === "failed" ? done.why : "The order was sent, but we have no answer. Look at your wallet before you try again."}</p></div></div>
    {done.signature && <a className="btn" href={see(done.signature)} target="_blank" rel="noreferrer">See transaction</a>}<button type="button" className="btn main" onClick={again}>New trade</button></section>;
  if (order) return <section className="card swap trade" aria-label="Your order"><h2>{left ? "Check your order" : "This order has expired"}</h2>
    <dl className="lines"><div className="lead"><dt>You pay</dt><dd>{pretty(order.amountIn, F.decimals, 9)} {F.symbol} <small>{usd(order.usdIn)}</small></dd></div><div className="lead"><dt>You get, about</dt><dd>{pretty(order.amountOut, T.decimals, 8)} {T.symbol} <small>{usd(order.usdOut)}</small></dd></div>
      <div><dt>At least</dt><dd>{pretty(order.minOut, T.decimals, 8)} {T.symbol}, or nothing happens</dd></div><div><dt>Jupiter&apos;s fee</dt><dd>{(order.feeBps / 100).toFixed(2)}%, already included. We take nothing</dd></div><div><dt>Price impact</dt><dd className={order.impact > 0.05 ? "bad" : ""}>{(order.impact * 100).toFixed(2)}%{order.impact > 0.05 ? ". This order is large for the pool" : ""}</dd></div><div><dt>Network fee</dt><dd>Extra, below 0.01 SOL</dd></div>{!!order.venues.length && <div><dt>Route</dt><dd>{order.venues.join(", ")}</dd></div>}<div><dt>Good for</dt><dd>{left} seconds</dd></div></dl>
    <p className="note">We ran this order on Solana without sending it. It pays and gets what you see here.</p>
    {left || busy ? <button type="button" className="btn main" disabled={!!busy} onClick={() => go(order)}>{busy ? `${busy}…` : "Sign in your wallet"}</button> : <button type="button" className="btn main" onClick={ask}>Get a new order</button>}
    {error && <p className="bad" role="alert">{error}</p>}{!busy && <button type="button" className="link" onClick={() => { setOrder(null); setError(""); }}>Back</button>}</section>;
  return <section className="card swap trade" aria-label="Trade form"><Tiles {...{ from, to, amount, price }} onAmount={setAmount} onFlip={() => { setBuy(!buy); setAmount(price.quote ? fromUnits(price.quote.amountOut, T.decimals, 6) : ""); }} coins={(token ? COIN_PAIRS : PAIRS.trade) as readonly string[]} onCoin={setCoin} balance={held !== null ? pretty(held, F.decimals, 5) : null} onMax={held !== null && held > spare ? () => setAmount(fromUnits(held - spare, F.decimals)) : undefined} />
    <WalletBox why="Connect the wallet you trade with." /><p className="note line" role="status">{price.error || (price.quote ? `${price.quote.minOut === price.quote.amountOut ? "The least you get is in the order." : `At least ${rough(price.quote.minOut, T.decimals)} ${T.symbol}.`} All fees but the network fee are included.` : price.busy ? "Getting a live price…" : token ? "The ZEC here is ZEC on Solana, not native ZEC." : "This is ZEC on Solana, not native ZEC.")}</p>
    <button type="button" className="btn main" disabled={!!why || !!busy} onClick={ask}>{busy ? "Testing your order…" : why || "Review order"}</button>{error && <p className="bad" role="alert">{error}</p>}</section>;
}
