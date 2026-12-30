"use client";
// For the operator, once: makes the lookup table that lets a coin and its first buy fit into one transaction.
import { useState } from "react";
import { pretty } from "@/lib/amount.ts";
import type { Step } from "@/lib/coin.ts";
import { call, fromText, signAndSend, words } from "@/lib/send.ts";
import { Copy } from "@/ui/Copy.tsx";
import { useWallet, WalletBox } from "@/ui/wallet.tsx";
export function Setup() {
  const me = useWallet(), [step, setStep] = useState<Step | null>(null), [ok, setOk] = useState(false), [busy, setBusy] = useState(""), [error, setError] = useState("");
  const run = async () => { setError(""); setBusy("One moment"); try { const s = await call<Step>("/api/launch/build", { kind: "table", wallet: me!.account.address }, 40_000); if (!step || BigInt(s.sol) > BigInt(step.sol)) { setStep(s); return; } setStep(s); const r = await signAndSend({ net: "mainnet", wallet: me!.wallet, account: me!.account, tx: fromText(s.tx), last: s.last, say: setBusy }); if (r.state === "confirmed") setOk(true); else setError("Sent, but not confirmed yet."); } catch (e) { setError(words(e)); } finally { setBusy(""); } };
  return <section className="card swap" aria-label="Lookup table"><WalletBox why="Connect a wallet from LAUNCH_ALLOWED_WALLETS." />{step && !ok && <p>This writes a list of pump.fun&apos;s fixed addresses to Solana. It costs <b>{pretty(step.sol, 9)} SOL</b>.</p>}
    {ok ? <><p role="status">Done. Set this as LAUNCH_LOOKUP_TABLE and deploy again:</p><code className="addr">{step!.table}</code><Copy text={step!.table!} className="btn">Copy</Copy></> : <button type="button" className="btn main" disabled={!me || !!busy} onClick={run}>{busy ? `${busy}…` : step ? "Sign and make the table" : "Show the cost"}</button>}{error && <p className="bad" role="alert">{error}</p>}</section>;
}
