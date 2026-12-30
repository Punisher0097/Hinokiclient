import type { Metadata } from "next";
import { coins } from "@/lib/coins.ts";
import { features } from "@/lib/features.ts";
import { site } from "@/site.config.ts";
import { Head } from "@/ui/Head.tsx";
import { List } from "@/ui/coins/List.tsx";
export const metadata: Metadata = { title: "ZEC coins" };
export const dynamic = "force-dynamic";
export default async function Page() {
  const got = await coins().catch(() => null);
  return <div className="page"><Head title="ZEC coins" stage={features.coins}>Coins on Solana with a ZEC pool. Pick one to see its chart and trade it.</Head>
    <p className="note strong">{site.ca ? "Only the coin at the top of this site is ours." : "None of these coins is ours, also not the ones named Hinoki."} We test none of them. Anyone can copy a name, so compare the address.</p>
    {got?.coins.length ? <><List coins={got.coins.map(({ mint, symbol, name, image, price, value, volume, change, born, same, fee }) => ({ mint, symbol, name, image, price, value, volume, change, born, same, fee }))} />
      <p className="note">Up to 80 of the busiest ZEC pools, read through GeckoTerminal at {new Date(got.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC. Volume counts ZEC pools only. Market value is the price times the supply on Solana. We leave out coins whose maker can take, freeze by default or stop the coins of holders.</p></>
      : <section className="card"><h2>No list right now</h2><p role="status">The source does not answer. Try again in a minute.</p></section>}</div>;
}
