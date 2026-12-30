// Server only. Reads offers and tokens on Solana devnet.
import { PublicKey } from "@solana/web3.js";
import { Down } from "./get.ts";
import { DVP, readOffer, WSOL } from "./otc.ts";
import type { MintFacts, State } from "./otc-state.ts";
import { holder, TOKEN } from "./pay.ts";
import { unbase58 } from "./receipt.ts";
import { rpc } from "./rpc.ts";
type A = { owner: string; lamports: number; data: [string, string] } | null;
const many = async (keys: string[]): Promise<A[]> => (await rpc("devnet", "getMultipleAccounts", [keys, { encoding: "base64", commitment: "confirmed" }])).value, bytes = (a: A) => new Uint8Array(Buffer.from(a?.data[0] ?? "", "base64"));
function facts(a: A): MintFacts { const d = bytes(a); if (!a) throw new Down("There is no token with this address on devnet.", 404); if (a.owner !== TOKEN.toBase58() || d.length !== 82 || d[45] !== 1) throw new Down("Only normal tokens of Solana's token program work here.", 422); return { decimals: d[44], frozen: d[46] === 1 }; }
export const mintFacts = async (mint: string) => facts((await many([mint]))[0]);
const units = (a: A) => { const d = bytes(a); return a?.owner === TOKEN.toBase58() && d.length === 165 ? new DataView(d.buffer).getBigUint64(64, true) : 0n; };
export async function offer(id: string): Promise<State> {
  const [a] = await many([id]), now = Math.floor(Date.now() / 1000), none = { owner: "", data: "", giveDecimals: 0, wantDecimals: 0, giveIn: "0", wantIn: "0", deposits: 0, now, signature: null };
  if (!a) { // it is closed, or never was: the last transaction says which
    const list = (await rpc<{ signature: string; err: unknown }[]>("devnet", "getSignaturesForAddress", [id, { limit: 10, commitment: "confirmed" }])).filter((x) => !x.err); if (!list.length) return { ...none, state: "none" };
    const t = await rpc("devnet", "getTransaction", [list[0].signature, { encoding: "json", commitment: "confirmed", maxSupportedTransactionVersion: 0 }]), m = t?.transaction?.message, kind = (m?.instructions ?? []).filter((i: { programIdIndex: number }) => m.accountKeys[i.programIdIndex] === DVP).map((i: { data: string }) => unbase58(i.data)[0]).at(-1);
    return { ...none, state: kind === 2 ? "done" : kind === 3 || kind === 4 ? "cancelled" : "closed", signature: list[0].signature };
  }
  const t = readOffer(id, a.owner, bytes(a)); if (!t) throw new Down("This is not an offer from this site.", 422); const place = new PublicKey(id);
  const [ma, mb, ea, eb] = await many([t.give, t.want, holder(place, new PublicKey(t.give)).toBase58(), holder(place, new PublicKey(t.want)).toBase58()]);
  const own = (x: A, mint: string) => (mint === WSOL ? BigInt((x?.lamports ?? 0) - rentOf(x)) : units(x)); // SOL that was sent in counts, even before the program has looked
  return { state: "open", owner: a.owner, data: a.data[0], giveDecimals: facts(ma).decimals, wantDecimals: facts(mb).decimals, giveIn: String(own(ea, t.give)), wantIn: String(own(eb, t.want)), deposits: a.lamports + rentOf(ea) + rentOf(eb), now, signature: null };
}
/** The deposit inside a token account. For wrapped SOL the account itself says which part is the deposit. */
function rentOf(a: A) { if (!a) return 0; const d = bytes(a); return d.length === 165 && d[109] === 1 ? Number(new DataView(d.buffer).getBigUint64(113, true)) : a.lamports; }
