// The page's side of a payment on Solana: test run, signature in the visitor's wallet, sending, waiting. Never sends without a signature.
import { base58, open, type Message } from "./receipt.ts";
import { NoText, sign, WrongNetwork, type Account, type Net, type Wallet } from "./wallets.ts";
import type { Purse, Sent } from "./rpc.ts";

export class Say extends Error { readonly status: number; constructor(text: string, status = 0) { super(text); this.status = status; } }
export async function call<T>(url: string, body?: unknown, ms = 20_000): Promise<T> {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), ...(body === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) }).catch(() => null), out = await r?.json().catch(() => null);
  if (!r?.ok || !out) throw new Say(out?.error ?? "The connection was lost. Please try again.", r?.status ?? 0); return out;
}
/** What went wrong, in words. Anything unknown stays unknown. */
export const words = (e: unknown) => e instanceof Say || e instanceof WrongNetwork || e instanceof NoText ? e.message : /reject|denied|declin|cancel/i.test(String((e as Error)?.message)) || (e as { code?: number })?.code === 4001 ? "You closed the request in your wallet. Nothing was sent." : "The wallet did not finish. Nothing was sent.";
export const purseOf = (net: Net, wallet: string, mints?: string[]) => call<Purse>(`/api/solana/purse?net=${net}&wallet=${wallet}${mints ? `&mints=${mints.join(",")}` : ""}`);
export const toText = (b: Uint8Array) => btoa(String.fromCharCode(...b));
export const fromText = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

const HELPERS = new Set(["ComputeBudget111111111111111111111111111111", "L2TExMFKdjpN9kozasaurPirfHy9P8sbXoAN1qA3S95"]); // fee settings, and Phantom's own safety check
const plain = (m: Message) => m.instructions.map((i) => `${i.program} ${i.accounts.map((a) => m.keys[a] ?? `#${a - m.keys.length}`).join(",")} ${base58(i.data)}`);
/** Wallets may add a fee setting. What we asked for has to be in there, unchanged, and nothing else. */
export function unchanged(asked: Uint8Array, signed: Uint8Array): boolean {
  const a = open(asked), b = open(signed), want = plain(a), got = plain(b).filter((_, i) => !HELPERS.has(b.instructions[i].program)), core = want.filter((_, i) => !HELPERS.has(a.instructions[i].program));
  return a.keys[0] === b.keys[0] && a.tables.join() === b.tables.join() && core.length === got.length && core.every((x, i) => x === got[i]);
}
export type Paid = { signature: string; state: "confirmed" | "unsure" };
export async function signAndSend({ net, wallet, account, tx, last, say, also, alive = () => true }: { net: Net; wallet: Wallet; account: Account; tx: Uint8Array; last: number; say: (text: string) => void; also?: (signed: Uint8Array) => Uint8Array; alive?: () => boolean }): Promise<Paid> {
  say("Test run on Solana"); const test = await call<{ ok: boolean; why: string | null }>("/api/solana/simulate", { net, tx: toText(tx) }); if (!test.ok) throw new Say(test.why ?? "The test run failed. Nothing was sent.");
  say(`Confirm in ${wallet.name}`); let signed: Uint8Array = await sign(wallet, account, tx, net);
  let m: Message, same = false; try { same = unchanged(tx, signed); if (same && also) signed = also(signed); m = open(signed); } catch { throw new Say("The wallet returned a damaged transaction. Nothing was sent."); } if (!same || !m.signed) throw new Say("The wallet changed the transaction. Nothing was sent.");
  say("Sending"); const until = Date.now() + 90_000, body = { net, tx: toText(signed), last }; let maybe = false, lost = 0;
  while (alive() && Date.now() < until) {
    try {
      const r = await call<Sent>("/api/solana/send", body); maybe = true; lost = 0;
      if (r.state === "confirmed") return { signature: m.signature, state: "confirmed" }; if (r.state === "failed") throw new Say("Solana ran the transaction and it failed. Only the network fee was used.", -1); if (r.state === "expired") throw new Say("The transaction came too late and expired. Nothing was sent.", -1);
    } catch (e) { const s = (e as Say).status; if (s === -1) throw e; if (s === 0 || s >= 500) maybe = true; if (++lost > 4 || (!maybe && s >= 400 && s < 500 && s !== 429)) { if (!maybe) throw e; break; } }
    await new Promise((r) => setTimeout(r, 2000));
  }
  return { signature: m.signature, state: "unsure" };
}
