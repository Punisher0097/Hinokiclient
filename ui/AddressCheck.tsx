"use client";
// Decodes a Zcash address on this device. There is no request in this file, on purpose.
import { useState } from "react";
import { has, readAddress, whyNotSwap, type Address, type Kind, type Type } from "@/lib/address.ts";
import { useShine } from "@/lib/light.ts";

const TYPE: Record<Type, string> = { t1: "Transparent address (t1)", t3: "Transparent script address (t3)", tex: "Transparent only address (tex)", zs: "Sapling address (zs)", zc: "Sprout address (zc)", u1: "Unified address (u1)", zu1: "Shielded unified address (zu)", tu1: "Unified address with a public part (tu)" };
const PART: Record<Kind, [string, string]> = {
  p2pkh: ["Transparent", "Public. Everyone can see amounts and the balance."], p2sh: ["Transparent script", "Public. Often shared by several people."], sapling: ["Sapling", "Shielded, but this pool takes no new funds since NU8."],
  orchard: ["Orchard", "Shielded. Orchard and the newer Ironwood pool use this kind of receiver."], pq: ["Post-quantum transparent", "Public, with a signature that quantum computers should not break."], unknown: ["Unknown part", "This page does not know this part."],
};
function meaning(a: Address) {
  const pub = has(a, "p2pkh") || has(a, "p2sh") || has(a, "pq"), shield = has(a, "orchard");
  if (a.type === "zc") return "Sprout is the oldest pool. It cannot receive any more.";
  if (a.type === "zs") return "Payments to it were shielded. New payments are not possible, because the Sapling pool is closed for new funds.";
  if (pub && shield) return "It has a public and a shielded part. The sender's wallet decides which one it uses, so a payment can still end up public.";
  if (pub) return "Every payment to this address is public forever, with its amount.";
  if (shield) return "Payments to it are shielded. Amount, sender and memo are not visible on the Zcash chain.";
  return "It has no part that can receive a shielded payment today.";
}
export function AddressCheck() {
  const [text, setText] = useState(""), [warn, setWarn] = useState(""), a = text.trim() ? readAddress(text) : null;
  useShine(!a ? "open" : a.ok ? "closed" : "crack");
  const type = (value: string) => { const r = readAddress(value); if (!r.ok && r.secret) { setText(""); setWarn(r.error); } else { setText(value.slice(0, 2100)); setWarn(""); } };
  const swap = a?.ok ? whyNotSwap(a) : null, late = a?.ok && a.expires.time && a.expires.time * 1000 < Date.now();
  return <><section className="card form">
      <label className="field"><span>Zcash address</span><textarea rows={3} value={text} onChange={(e) => type(e.target.value)} placeholder="u1…, t1… or zs…" spellCheck={false} autoCapitalize="none" autoCorrect="off" autoComplete="off" aria-describedby="address-note" /></label>
      <p className="note" id="address-note">It is decoded on this device and never sent. Do not paste seed phrases, private keys or viewing keys.</p>
    </section>
    <section className="card answer" role="status">
      {warn ? <><h2>Not an address</h2><p className="bad">{warn}</p></> : !a ? <><h2>No address yet</h2><p>You will see its type, its parts and what that means for privacy.</p></>
      : !a.ok ? <><h2>Not a valid address</h2><p className="bad">{a.error}</p></>
      : <><h2>{TYPE[a.type]}</h2>{a.network === "test" && <p className="bad">This is a testnet address. Never send real ZEC to it.</p>}{late && <p className="bad">This address has expired. Ask for a new one.</p>}
          <p>{meaning(a)}</p>
          {!!a.receivers.length && <ul className="receivers">{a.receivers.map((r) => <li key={r.typecode}><b>{PART[r.kind][0]}</b><span>{PART[r.kind][1]}</span></li>)}</ul>}
          {(a.expires.height || a.expires.time) && !late ? <p className="note">It expires{a.expires.height ? ` after block ${a.expires.height.toLocaleString("en-US")}` : ""}{a.expires.time ? ` on ${new Date(a.expires.time * 1000).toLocaleDateString("en-GB", { dateStyle: "long" })}` : ""}.</p> : null}
          {has(a, "orchard") && <p className="note">Addresses of one account usually share one viewing key. If one of them becomes public, a future quantum computer could in theory read what the account received. <a href="/how#guard">Why this matters for swaps</a></p>}
          <p className="note">{swap ? `Not usable for a swap here. ${swap}` : "Can be used for a swap here."}</p></>}
    </section></>;
}
