import type { Metadata } from "next";
import { PAIRS } from "@/lib/assets.ts";
import { features } from "@/lib/features.ts";
import { INTENTS_DOCS } from "@/lib/sources.ts";
import { Head } from "@/ui/Head.tsx";
import { Swap } from "@/ui/swap/Swap.tsx";
export const metadata: Metadata = { title: "Swap" };
export default function Page() {
  return <div className="page two"><Head title="Swap" stage={features.swap}>Bitcoin, Ethereum, Solana and more to native ZEC, and back.</Head><Swap coins={PAIRS.swap} />
    <aside className="side"><section className="card"><h2>How it works</h2><ol className="plain"><li>You get a price and a one-time deposit address.</li><li>You send the exact amount from your own wallet.</li><li>A market maker pays you on the other chain. If that fails, you get a refund.</li></ol>
      <p className="note">The route is <a href={INTENTS_DOCS} target="_blank" rel="noreferrer">NEAR Intents</a>, run by others. While the swap runs you rely on them. This site never holds your coins.</p></section></aside></div>;
}
