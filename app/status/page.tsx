import type { Metadata } from "next";
import { Features } from "@/ui/Features.tsx";
import { Head } from "@/ui/Head.tsx";
import { Nu9 } from "@/ui/Nu9.tsx";
import { VerifierFacts } from "@/ui/parts.tsx";
import { Status } from "@/ui/Status.tsx";
export const metadata: Metadata = { title: "Status" };
export const revalidate = 3600;
export default function Page() {
  return <div className="page"><Head title="Status">What answers right now, and what is real.</Head><Status />
    <h2>What runs where</h2><Features /><p className="note">LIVE runs on the real networks. DEVNET is a test network of Solana and TESTNET one of Zcash, both without real money. There is no token yet, and no burn.</p>
    <h2>Version</h2><VerifierFacts /><Nu9 /></div>;
}
