import type { Metadata } from "next"; import { Byte } from "@/ui/byte/Byte.tsx"; import { Head } from "@/ui/Head.tsx";
export const metadata: Metadata = { title: "Pick your byte", description: "Flip one bit in a real Hinoki proof and let the original verifier answer. 55,350 bytes, tested together." };
export default function Page() {
  return <div className="page desk byte-page"><Head title="Pick your byte">A Hinoki test proof has 55,350 bytes. Pick one, flip a single bit, and see if the original verifier still says yes.</Head><Byte />
    <p className="note byte-foot">We check the official test proof for a key switch authorization, not live payments. Hinoki is planned for NU9 and not active on Zcash mainnet yet. Audits are still running, and the code is experimental. To get on the board you sign a text. We keep your name, your wallet address and your entries. We keep a salted hash of your internet address for seven days, against abuse. <a href="/nu9">What is NU9?</a></p></div>;
}
