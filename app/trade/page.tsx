import type { Metadata } from "next";
import { ZEC_MINT } from "@/lib/assets.ts";
import { features } from "@/lib/features.ts";
import { market } from "@/lib/market.ts";
import { Copy } from "@/ui/Copy.tsx";
import { Head } from "@/ui/Head.tsx";
import { Chart } from "@/ui/trade/Chart.tsx";
import { Meter } from "@/ui/trade/Meter.tsx";
import { Trade } from "@/ui/trade/Trade.tsx";
export const metadata: Metadata = { title: "Trade" };
export const revalidate = 60;
export default async function Page() {
  return <div className="page desk"><Head title="Trade" stage={features.trade}>ZEC on Solana, at the best route Jupiter finds.</Head>
    <div className="desk-main"><Chart /><Meter first={await market()} /></div><div className="desk-side"><Trade />
      <section className="card mint"><h2>Which ZEC is this?</h2><p>A token on Solana, backed by native ZEC through NEAR&apos;s Omni Bridge. To hold native ZEC, use <a href="/swap">Swap</a> or <a href="/bridge">Bridge</a>.</p><code className="addr">{ZEC_MINT}</code><div className="row"><Copy text={ZEC_MINT} what="the token address">Copy token address</Copy></div></section></div></div>;
}
