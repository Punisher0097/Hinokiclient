import type { Metadata } from "next";
import { LIST, NOTICE } from "@/lib/receipt.ts";
import { Head } from "@/ui/Head.tsx";
import { Receipts } from "@/ui/Receipts.tsx";
export const metadata: Metadata = { title: "Receipts" };
export default function Page() {
  return <div className="page"><Head title="Receipts" stage="DEVNET" />
    <p className="intro">{NOTICE} Anyone can write one, so read it as a claim by that wallet. You can always check the proof yourself.</p>
    <Receipts />
    <p className="note">Up to 40 of the newest receipts, read from Solana devnet, a test network. Devnet can be reset, and then they are gone. <a href={`https://explorer.solana.com/address/${LIST}?cluster=devnet`} target="_blank" rel="noreferrer">See the full list on Solana Explorer</a></p>
  </div>;
}
