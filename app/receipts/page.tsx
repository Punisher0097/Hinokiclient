import type { Metadata } from "next";
import { features } from "@/lib/features.ts";
import { NOTICE } from "@/lib/receipt.ts";
import { Head } from "@/ui/Head.tsx";
import { Receipts } from "@/ui/Receipts.tsx";
export const metadata: Metadata = { title: "Receipts" };
export default function Page() {
  return <div className="page"><Head title="Receipts" stage={features.receipts}>Check in your browser. Leave the receipt on Solana.</Head>
    <p>{NOTICE} Anyone can write such a text by hand, so read it as a claim of its signer. You can <a href="/check">run the check</a> yourself.</p>
    <Receipts />
    <p className="note">Read from Solana devnet, a test network. Devnet can be reset, and then its receipts are gone.</p>
  </div>;
}
