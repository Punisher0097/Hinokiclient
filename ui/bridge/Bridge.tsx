"use client";
// The bridge form, and who stands behind the token. If the check at the source fails, there is no form.
import { useEffect, useState } from "react";
import { PAIRS, ZEC_MINT } from "@/lib/assets.ts";
import type { Backing } from "@/lib/bridge.ts";
import { call } from "@/lib/send.ts";
import { Copy } from "@/ui/Copy.tsx";
import { Mark } from "@/ui/Mark.tsx";
import { Swap } from "@/ui/swap/Swap.tsx";
export function Bridge() {
  const [b, setB] = useState<Backing | null>(null), [down, setDown] = useState(false); useEffect(() => { call<Backing>("/api/bridge").then(setB, () => setDown(true)); }, []);
  return <>{b?.ok === false ? <section className="card swap"><div className="status-top"><Mark size={56} state="crack" /><div role="status"><h2>Not available right now</h2><p>{b.why}</p></div></div></section> : <Swap coins={PAIRS.bridge} />}
    <div className="side"><section className="card mint"><h2>Who backs it</h2><p>ZEC on Solana is a token of NEAR&apos;s <a href="https://docs.near.org/chain-abstraction/omnibridge/overview" target="_blank" rel="noreferrer">Omni Bridge</a>. The real ZEC is held on the side of <a href="https://docs.near-intents.org/security-compliance/treasury-addresses" target="_blank" rel="noreferrer">NEAR Intents</a>, not by this site.</p>
      <dl className="lines"><div><dt>On Solana</dt><dd aria-live="polite">{b ? `${Math.round(b.supply).toLocaleString("en-US")} ZEC` : down ? "No answer" : "Asking…"}</dd></div><div><dt>Confirmed by the bridge</dt><dd>{b ? (b.ok ? "Yes, checked now" : "No") : down ? "Could not check" : "Asking…"}</dd></div></dl>
      <Copy text={ZEC_MINT} className="btn" what="the token address">Copy token address</Copy>
      <ul className="plain-list"><li>If the bridge fails or is hacked, the token can lose its value.</li><li>Its owners can change the bridge&apos;s program.</li><li>We cannot prove that every token is backed.</li></ul>
      <p className="note">See the <a href={`https://solscan.io/token/${ZEC_MINT}`} target="_blank" rel="noreferrer">token</a>, the <a href="https://nearblocks.io/address/omni.bridge.near" target="_blank" rel="noreferrer">contract on NEAR</a> and the <a href="https://github.com/Near-One/omni-bridge" target="_blank" rel="noreferrer">code</a>.</p></section></div></>;
}
