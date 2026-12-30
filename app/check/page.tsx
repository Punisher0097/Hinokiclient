import type { Metadata } from "next";
import { Check } from "@/ui/Check.tsx";
import { VerifierFacts } from "@/ui/parts.tsx";
export const metadata: Metadata = { title: "Check a proof" };
export default function Page() {
  return <><Check /><p className="note">Valid means that the proof fits its public data. It does not mean that a payment is on the Zcash chain. The two test proofs are not real payments. <a href="/receipts">Look up a receipt</a> <a href="/byte">Pick a byte and test it with others</a></p><h2>The verifier</h2><VerifierFacts /></>;
}
