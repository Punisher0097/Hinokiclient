import type { Metadata } from "next";
import { features } from "@/lib/features.ts";
import { DVP } from "@/lib/otc.ts";
import { Head, Label } from "@/ui/Head.tsx";
import { Otc } from "@/ui/otc/Otc.tsx";
export const metadata: Metadata = { title: "OTC" };
export default function Page() { return <div className="page two"><Head title="OTC" stage={features.otc}>A fixed trade between two people, in one step.</Head><Otc /><div className="side">
  <section className="card mint"><h2>How it works</h2><ol className="plain-list"><li>You pay in and get a link.</li><li>The other side pays. Both get their coins in the same moment.</li><li>Nobody came? Take your coins back at any time.</li></ol><p>The coins wait in the <a href="https://github.com/solana-foundation/dvp" target="_blank" rel="noreferrer">Solana Foundation&apos;s trade program</a>, not with us. Test coins: <a href="https://faucet.solana.com" target="_blank" rel="noreferrer">SOL</a>, <a href="https://faucet.circle.com" target="_blank" rel="noreferrer">USDC</a>.</p><a className="note" href={`https://explorer.solana.com/address/${DVP}?cluster=devnet`} target="_blank" rel="noreferrer">See the program on Solana</a></section>
  <section className="card mint"><h2>Native ZEC <Label stage="NOT AVAILABLE YET" /></h2><p>Solana cannot see a Zcash payment by itself. It would need a proof of the payment, and that is still research.</p><a href="/docs#otc">What is missing</a></section></div></div>; }
