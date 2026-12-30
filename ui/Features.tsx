import { features } from "@/lib/features.ts";
import { Label } from "@/ui/Head.tsx";
const NAMES: Record<keyof typeof features, [string, string]> = {
  swap: ["Swap", "Native ZEC with BTC, ETH, SOL and more, through NEAR Intents"], trade: ["Trade", "ZEC on Solana, through Jupiter"], coins: ["ZEC coins", "Coins with a ZEC pool on Solana, through Jupiter"], network: ["Network", "Pools, futures and ZEC on Solana, only to read"], bridge: ["Bridge", "Native ZEC and ZEC on Solana, through NEAR Intents"], launch: ["Launch", "Your own coin on pump.fun"],
  otc: ["OTC", "A direct deal between two wallets"], twin: ["Zcash Twin", "A note on Zcash that names a coin on Solana"], check: ["Check", "The original verifier, in your browser"], byte: ["Pick your byte", "The public board. Testing a byte works without it"], receipts: ["Receipts", "A public note that you made a check"],
};
/** What runs where, read from the same place as the labels on the pages. */
export const Features = () => <ul className="feats card">{(Object.keys(NAMES) as (keyof typeof features)[]).map((k) => <li key={k}><a href={`/${k}`}>{NAMES[k][0]}</a><span>{NAMES[k][1]}</span><Label stage={features[k]} /></li>)}</ul>;
