import type { Metadata } from "next";
import { features } from "@/lib/features.ts";
import { Head } from "@/ui/Head.tsx";
import { Twin } from "@/ui/Twin.tsx";
export const metadata: Metadata = { title: "Zcash Twin" };
export default function Page() {
  return <div className="page two"><Head title="Zcash Twin" stage={features.twin}>A note on Zcash that belongs to one coin on Solana, and that anybody can check.</Head><div className="stack-cards"><Twin /></div>
    <aside className="side"><section className="card"><h2>How it works</h2><ol className="plain"><li>A note on Zcash holds the ticker and the address of the coin on Solana.</li><li>The coin&apos;s own texts name the Zcash address that wrote the note.</li><li>Only when both point at each other, they belong together.</li></ol>
      <p className="note">This is an experiment on the Zcash testnet. You cannot launch a Twin here yet. The note is public, not shielded. Holders of the coin get nothing on Zcash from it. The format is that of ZRC-20, a private standard that is not part of Zcash.</p></section></aside></div>;
}
