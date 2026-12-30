// Server only. Talks to Solana devnet and refuses any other network.
import { DEVNET, find, LIST, open, unbase58, type Receipt } from "./receipt.ts";

export class NotReady extends Error {}
const url = () => process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com";
async function send(body: unknown) {
  const r = await fetch(url(), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000), cache: "no-store" }).catch(() => null);
  if (!r?.ok) throw new NotReady("Solana devnet does not answer right now."); // never pass the address on: it may hold a key
  return r.json().catch(() => { throw new NotReady("Solana devnet does not answer right now."); });
}
let right: Promise<void> | undefined;
const devnetOnly = () => right ??= send({ jsonrpc: "2.0", id: 1, method: "getGenesisHash" }).then((r) => { if (r.result !== DEVNET.genesis) throw new NotReady("Receipts are switched off: this is not Solana devnet."); }).catch((e) => { right = undefined; throw e; });
export class Refused extends Error {}
class Odd extends Error {}
async function rpc(method: string, params: unknown[]) {
  await devnetOnly(); const r = await send({ jsonrpc: "2.0", id: 1, method, params });
  if (r.error && method === "getTransaction" && [-32015, -32602].includes(r.error.code)) throw new Odd("Not readable"); // a newer kind of transaction
  if (r.error) throw r.error.code === -32002 ? new Refused("Solana refused the receipt.") : new NotReady("Solana devnet does not answer right now.");
  return r.result;
}

export async function prepare(wallet: string) {
  const [hash, balance] = await Promise.all([rpc("getLatestBlockhash", [{ commitment: "confirmed" }]), rpc("getBalance", [wallet, { commitment: "confirmed" }])]);
  return { blockhash: hash.value.blockhash as string, last: hash.value.lastValidBlockHeight as number, lamports: balance.value as number };
}

export type State = "confirmed" | "failed" | "expired" | "waiting";
/** Sends a signed receipt, or sends it again, and says where it stands. */
export async function submit(tx: Uint8Array, last: number): Promise<{ signature: string; state: State }> {
  const message = open(tx), { signature } = message;
  if (!message.signed || !find(message)) throw new TypeError("Not a receipt");
  const status = async () => (await rpc("getSignatureStatuses", [[signature]])).value[0];
  const read = (s: { err: unknown; confirmationStatus: string } | null): State | null => !s ? null : s.err ? "failed" : s.confirmationStatus === "processed" ? "waiting" : "confirmed";
  const before = read(await status()); if (before) return { signature, state: before };
  if ((await rpc("getBlockHeight", [{ commitment: "confirmed" }])) > last) return { signature, state: read(await status()) ?? "expired" };
  try { await rpc("sendTransaction", [Buffer.from(tx).toString("base64"), { encoding: "base64", preflightCommitment: "confirmed", maxRetries: 0 }]); }
  catch (e) { const now = read(await status()); if (!now) throw e; return { signature, state: now }; } // refused because it is already in
  return { signature, state: read(await status()) ?? "waiting" };
}

export type Row = { signature: string; time: number | null; wallet: string; receipt: Receipt };
const SHOWN = 40, seen = new Map<string, Row | null>(); // a confirmed transaction never changes, so each is read once
async function row({ signature, blockTime }: { signature: string; blockTime: number | null }) {
  if (seen.has(signature)) return seen.get(signature)!;
  let t; try { t = await rpc("getTransaction", [signature, { encoding: "json", commitment: "confirmed", maxSupportedTransactionVersion: 0 }]); } catch (e) { if (!(e instanceof Odd)) throw e; seen.set(signature, null); return null; }
  if (!t) return null;
  const m = t.transaction.message, keys: string[] = m.accountKeys;
  const hit = t.meta?.err ? null : find({ signers: m.header.numRequiredSignatures, keys, instructions: m.instructions.map((i: { programIdIndex: number; accounts: number[]; data: string }) => ({ program: keys[i.programIdIndex], accounts: i.accounts, data: unbase58(i.data) })) });
  const out = hit && { signature, time: blockTime, ...hit }; if (seen.size > 2000) seen.clear(); seen.set(signature, out); return out;
}
let list: { at: number; rows: Row[] } | undefined, busy: Promise<Row[]> | undefined;
/** The newest receipts. At most one look every ten seconds, however many people ask. */
export async function latest(): Promise<Row[]> {
  if (list && Date.now() - list.at < 10_000) return list.rows; const old = list;
  return busy ??= (async () => {
    const found: { signature: string; blockTime: number | null; err: unknown; memo: string | null }[] = await rpc("getSignaturesForAddress", [LIST, { limit: 1000, commitment: "confirmed" }]), rows: Row[] = [];
    // Anyone can write to this address. Only what looks like a receipt is read further, and other things cannot push receipts off the list.
    for (const f of found.filter((f) => !f.err && f.memo?.includes("Hinoki Client receipt 1 | ")).slice(0, 2 * SHOWN)) { const r = await row(f); if (r) rows.push(r); if (rows.length === SHOWN) break; }
    list = { at: Date.now(), rows }; return rows;
  })().catch((e) => { if (old && Date.now() - old.at < 600_000) return old.rows; throw e; }).finally(() => { busy = undefined; });
}
