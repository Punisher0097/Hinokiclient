import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { coin } from "@/lib/coins.ts";
import { features } from "@/lib/features.ts";
import { isKey } from "@/lib/receipt.ts";
import { Copy } from "@/ui/Copy.tsx";
import { Head } from "@/ui/Head.tsx";
import { short, small } from "@/lib/amount.ts";
import { Change, Pic } from "@/ui/coins/List.tsx";
import { Chart } from "@/ui/trade/Chart.tsx";
import { Trade } from "@/ui/trade/Trade.tsx";
type Props = { params: Promise<{ mint: string }> }; const read = cache((mint: string) => coin(mint).catch(() => undefined));
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { mint } = await params, c = isKey(mint) ? await read(mint) : null; return { title: c?.symbol ?? "Coin", robots: { index: false } }; }
export default async function Page({ params }: Props) {
  const { mint } = await params; if (!isKey(mint)) notFound(); const c = await read(mint); if (c === null) notFound();
  if (!c) return <div className="page"><Head title="Coin" /><section className="card"><h2>No data right now</h2><p>The source does not answer. Try again in a minute.</p><a className="btn" href="/coins">All ZEC coins</a></section></div>;
  const token = { mint: c.mint, symbol: c.symbol, decimals: c.decimals, program: c.program };
  return <div className="page desk"><Head title={c.symbol} stage={features.coins}>{c.name}</Head>
    <div className="desk-main"><Chart token={{ mint: c.mint, symbol: c.symbol }} />
      <section className="card about"><div className="status-top"><Pic coin={c} size={56} /><div><h2>{c.name}</h2><p>Made by others. We did not test it.</p></div></div>
        <dl className="lines"><div><dt>Price</dt><dd>{small(c.price)} <Change n={c.change} /></dd></div><div><dt>Market value</dt><dd>{short(c.value)}</dd></div><div><dt>24 h volume</dt><dd>{short(c.volume)} in ZEC pools</dd></div><div><dt>In the deepest pool</dt><dd>{c.liquidity ? short(c.liquidity) : "Not known"}</dd></div>
          {!!c.same && <div><dt>Same ticker</dt><dd className="bad">{c.same} other coin{c.same > 1 ? "s use" : " uses"} it. Compare the address</dd></div>}{!!c.fee && <div><dt>Transfer fee</dt><dd className="bad">{c.fee}% each time it moves{c.feeMoves ? ". Its maker can change this" : ""}</dd></div>}{c.freeze && <div><dt>Freeze</dt><dd className="bad">Its maker can freeze the coin in your wallet</dd></div>}</dl>
        <code className="addr">{c.mint}</code><div className="row"><Copy text={c.mint} what="the coin address">Copy address</Copy><a className="btn small" href={`https://explorer.solana.com/address/${c.mint}`} target="_blank" rel="noreferrer">Explorer</a><a className="btn small" href="/coins">All ZEC coins</a></div></section></div>
    <div className="desk-side">{c.why ? <section className="card trade"><h2>Not offered here</h2><p>{c.why}</p></section> : <Trade token={token} />}</div></div>;
}
