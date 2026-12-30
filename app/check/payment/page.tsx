import type { Metadata } from "next";
import { Label } from "@/ui/Head.tsx";
import { Nu9 } from "@/ui/Nu9.tsx";
import { Proof } from "@/ui/Proof.tsx";
export const metadata: Metadata = { title: "Check a payment" };
export const revalidate = 3600;
export default function Page() {
  return <><section className="card"><h2>Waiting for NU9 <Label stage="NOT AVAILABLE YET" /></h2>
    <p>Zcash does not use Hinoki proofs for payments yet, so there is no real payment to check. That needs the upgrade called NU9, and Hinoki must be chosen for it.</p>
    <p>Until then this page runs the official test proof with the original verifier.</p></section>
    <Proof title="Try it with a test proof" /><Nu9 /></>;
}
