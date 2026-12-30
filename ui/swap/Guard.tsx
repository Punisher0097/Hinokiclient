"use client";
// The Quantum Privacy Guard. It asks one question before an address becomes public, and claims nothing it cannot know.
import { useEffect, useState } from "react";
import { has, readAddress } from "@/lib/address.ts";
import { wasUsed } from "@/lib/device.ts";
import { ZAKURA_POST } from "@/lib/sources.ts";
export function Guard({ address, role, onOther, onGo }: { address: string; role: "receiving" | "refund"; onOther: () => void; onGo: () => void }) {
  const [used, setUsed] = useState(false), a = readAddress(address), open = a.ok && !has(a, "orchard");
  useEffect(() => { wasUsed(address).then(setUsed).catch(() => {}); }, [address]);
  return <section className="guard" aria-labelledby="guard"><p className="eyebrow">Quantum Privacy Guard</p>
    <h2 id="guard">This address becomes public forever. Is it your main account?</h2>
    <code className="addr">{address}</code>
    {used && <p className="warn" role="alert"><b>You used this address before on this device.</b> Two swaps with one address can be linked by anyone.</p>}
    <p>The swap route writes your {role} address to NEAR&apos;s public chain, even when the swap works.{open ? " This is a transparent address, so its payments are public on Zcash too." : " One day a quantum computer could in theory use it to read the amounts and memos your account received. It could not spend your ZEC."}</p>
    {!open && <p>A new address from the same account does not help, because the addresses of one account usually share one viewing key. An address from a separate account does.</p>}
    <details className="how"><summary>How to make a separate account</summary><ul className="plain">
      <li><b>Zkool:</b> press the plus button, choose New Account, give it a name and save. It gets its own seed.</li>
      <li><b>Vizor:</b> add another account with its own recovery phrase. Vizor on the computer (from version 0.0.65) can also use one-time addresses: switch on &quot;Enhance swap privacy&quot; when you swap inside Vizor.</li>
      <li>Other wallets may offer this too. We name only those whose own pages we have read.</li></ul></details>
    <div className="stack"><button type="button" className="btn main" onClick={onGo}>It is a separate account</button><button type="button" className="btn" onClick={onOther}>Use another address</button><button type="button" className="link" onClick={onGo}>Continue anyway with this one</button></div>
    <p className="note">We cannot know if an address is really fresh. <a href={ZAKURA_POST} target="_blank" rel="noreferrer">Read the research by Zakura</a></p>
  </section>;
}
