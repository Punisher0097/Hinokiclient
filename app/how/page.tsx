import type { Metadata } from "next";
import { NEWS_POST, ZAKURA_POST } from "@/lib/sources.ts";
import { Head } from "@/ui/Head.tsx";
import { Faq, Mechanic, Steps } from "@/ui/parts.tsx";
export const metadata: Metadata = { title: "How Hinoki works" };
const items = [
  { q: "Is Hinoki live on Zcash?", a: "No. It is a candidate for a future upgrade, and the design is not final." },
  { q: "Is ZEC safe against quantum computers?", a: "Not completely. Hinoki is about quantum-safe proofs. The encryption of notes in Zcash still uses elliptic curves." },
  { q: "What does a valid proof mean?", a: "The proof fits its public data. It does not mean that a payment is on the Zcash chain." },
  { q: "Do I need a wallet?", a: "For checking, no. To pay, yes: your own. Never enter a seed phrase, a private key or a viewing key on this site." },
  { q: "Who holds my coins during a swap?", a: "Not this site. You send them to a deposit address of NEAR Intents, and a market maker there pays you on the other chain. For those minutes you rely on that service." },
  { q: "What if a swap fails?", a: "The coins go back to your refund address, minus a refund fee. You see both before you pay." },
];
export default function How() {
  return <div className="page"><Head title="How Hinoki works">Shielded ZEC moves with proofs. Hinoki is a new kind of proof, made to stand up to quantum computers. It is a candidate for a future Zcash upgrade.</Head>
    <Mechanic /><Steps />
    <section className="card" id="guard"><h2>Quantum Privacy Guard</h2>
      <p>A swap needs one of your Zcash addresses, to receive or for a refund. NEAR Intents writes it to a public chain, even when the swap works. A future quantum computer could in theory turn one address into the viewing key of the whole account and read the amounts and memos it received. It could not spend the ZEC.</p>
      <p>A fresh address from the same account does not change that. An address from a separate account does. So we ask before anything becomes public.</p>
      <p className="note">The idea and the research: <a href={ZAKURA_POST} target="_blank" rel="noreferrer">Zakura</a>. A summary: <a href={NEWS_POST} target="_blank" rel="noreferrer">crypto.news</a></p></section>
    <h2>The tools for ZEC</h2>
    <section className="card"><h2>Swap and Bridge</h2><p>You get a price and a one-time deposit address, and you send the exact amount from your own wallet. The other side is paid on the other chain. If that fails, you get a refund.</p></section>
    <section className="card"><h2>Trade, Launch and OTC</h2><p>Trade swaps coins on Solana through Jupiter. Launch creates your own coin on pump.fun with your wallet. OTC is a direct deal between two people, on a test network for now.</p></section>
    <h2>Questions</h2><Faq items={items} /></div>;
}
