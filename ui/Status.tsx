"use client";
import { useEffect, useState } from "react";
import { call, purseOf, words } from "@/lib/send.ts";
import { PREVIEW } from "@/lib/swap.ts";
import { verifier } from "@/lib/verifier.ts";
type State = { ok: boolean | null; text: string };
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
/** Looks for itself, in the visitor's browser, each time the page opens. */
export function Status() {
  const none: State = { ok: null, text: "" }, [file, setFile] = useState(none), [list, setList] = useState(none), [route, setRoute] = useState(none), [chain, setChain] = useState(none), [bridge, setBridge] = useState(none), [trade, setTrade] = useState(none);
  useEffect(() => {
    fetch(verifier.file).then(async (r) => { if (!r.ok) throw 0; const ok = hex(await crypto.subtle.digest("SHA-256", await r.arrayBuffer())) === verifier.sha256; setFile({ ok, text: ok ? "Loaded. Its SHA-256 is the pinned one." : "The file is not the pinned one. Checks are blocked." }); }).catch(() => setFile({ ok: false, text: "Could not be loaded." }));
    fetch("/api/receipts/prepare").then(async (r) => { const b = await r.json(); setList({ ok: r.ok, text: r.ok ? "Solana devnet answers." : b.error }); }).catch(() => setList({ ok: false, text: "No answer." }));
    call("/api/swap/quote", { dry: true, from: "SOL", to: "ZEC", amount: "1000000000", recipient: PREVIEW.zec, refund: PREVIEW.sol }).then(() => setRoute({ ok: true, text: "NEAR Intents gives a price." })).catch((e) => setRoute({ ok: false, text: words(e) }));
    purseOf("mainnet", PREVIEW.sol).then(() => setChain({ ok: true, text: "Solana answers." })).catch((e) => setChain({ ok: false, text: words(e) }));
    call<{ ok: boolean; why: string | null }>("/api/bridge").then((b) => setBridge({ ok: b.ok, text: b.why ?? "The bridge names our ZEC token." })).catch((e) => setBridge({ ok: false, text: words(e) }));
    call("/api/trade/order", { from: "SOL", to: "ZECSOL", amount: "1000000000" }).then(() => setTrade({ ok: true, text: "Jupiter gives a price." })).catch((e) => setTrade({ ok: false, text: words(e) }));
  }, []);
  return <dl className="facts card">{([["Verifier file", file], ["Swap route", route], ["Trade route", trade], ["Bridge token", bridge], ["Solana", chain], ["Receipts", list]] as const).map(([name, s]) => <div key={name}><dt>{name}</dt><dd><b data-ok={s.ok}>{s.ok === null ? "Looking…" : s.ok ? "Works" : "Problem"}</b> {s.text}</dd></div>)}</dl>;
}
