// Name, links, texts and states. Everything else reads from here.
/** What a feature really does today. LIVE = real networks, DEVNET = Solana's test network, TESTNET = the one of Zcash. */
export type Stage = "LIVE" | "DEVNET" | "TESTNET" | "NOT AVAILABLE YET";
export const site = {
  name: "Hinoki Client",
  ticker: null as string | null,          // null = placeholder. Fill in only when the coin exists.
  headline: "Quantum-safe proofs for Zcash, checked by you.",
  strong: "checked by you.",                 // the end of the headline, in olive
  subline: "Hinoki is a candidate for quantum-safe proofs in Zcash. Run its original verifier in your browser.",
  domain: "www.hinokiclient.xyz",         // the address without www leads here
  ca: "7cyMu1VKSct1HD6fZEZQgHn9TGFV9PDmv9RKjoThpump" as string | null, // null = "CA soon" everywhere. Never put a placeholder address here.
  x: "https://x.com/HinokiClient",
  github: "https://github.com/Punisher0097/hinokiclient" as string | null,          // null = no button. Only a link that everybody can open: a private repository answers 404.
  launched: true,                         // false = search engines are told to stay away
  // Hinoki and the proofs come first. The tools for ZEC support them.
  nav: [
    { href: "/check", label: "Check" }, { href: "/how", label: "Hinoki" }, { href: "/swap", label: "Swap" }, { href: "/trade", label: "Trade" }, { href: "/launch", label: "Launch" },
  ],
  more: [
    { href: "/byte", label: "Pick your byte", note: "Break one bit of a proof, together" }, { href: "/nu9", label: "NU9 tracker", note: "What is planned, and what changed" },
    { href: "/network", label: "Network", note: "Pools, futures and ZEC on Solana" }, { href: "/coins", label: "ZEC coins", note: "Coins of others with a ZEC pool" }, { href: "/bridge", label: "Bridge", note: "ZEC between Zcash and Solana" },
    { href: "/twin", label: "Zcash Twin", note: "One coin, named on both chains" }, { href: "/otc", label: "OTC", note: "Trade between two wallets, test coins" }, { href: "/docs", label: "Docs", note: "Fees, limits and sources" },
  ],
  steps: [
    { title: "Pick a proof", text: "Use a test proof or open a proof file. It stays on your device." },
    { title: "Your browser checks it", text: "The original Hinoki verifier runs on your device and answers valid or rejected." },
    { title: "Change one bit", text: "Break the proof yourself and check it again. The verifier has to reject it." },
  ],
  disclaimer: "Independent project. Not affiliated with Zcash or Zakura. Experimental software, not audited.",
};
