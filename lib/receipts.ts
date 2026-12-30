// Server only. Reads receipts from Solana and tells what a new one costs. Signed receipts go through lib/rpc.ts like every other transaction.
import { Down } from "./get.ts";
import { base58, build, find, isKey, NET, START, unbase58, type Receipt } from "./receipt.ts";
import { b64, rpc, RpcError } from "./rpc.ts";

export type Row = { signature: string; time: number | null; wallet: string; receipt: Receipt };
export type Found = { state: "receipt"; row: Row } | { state: "missing" | "failed" | "other" };
export type Cost = { fee: number; blockhash: string; last: number; lamports: number | null };
const now = { commitment: "confirmed" }, ANYONE = base58(new Uint8Array(32).fill(7));

/** The network fee, as Solana itself names it, and what the wallet has. */
export async function cost(wallet?: string): Promise<Cost> {
  const [hash, balance] = await Promise.all([rpc(NET, "getLatestBlockhash", [now]), wallet ? rpc(NET, "getBalance", [wallet, now]) : null]), { blockhash, lastValidBlockHeight: last } = hash.value;
  const fee = await rpc(NET, "getFeeForMessage", [b64(build(wallet ?? ANYONE, blockhash, START).slice(65)), now]);
  if (!Number.isSafeInteger(fee?.value) || !Number.isSafeInteger(last) || !isKey(blockhash)) throw new Down("Solana devnet gave no usable answer."); return { fee: fee.value, blockhash, last, lamports: balance?.value ?? null };
}

const seen = new Map<string, Found>(); // a confirmed transaction never changes, so each is read once
/** One transaction. Says what it is; never guesses. */
export async function look(signature: string): Promise<Found> {
  const known = seen.get(signature); if (known) return known;
  const keep = (f: Found) => { if (seen.size > 3000) seen.clear(); seen.set(signature, f); return f; };
  let t; try { t = await rpc(NET, "getTransaction", [signature, { ...now, encoding: "json", maxSupportedTransactionVersion: 1 }]); } catch (e) {
    if (e instanceof RpcError && [-32015, -32602].includes(e.code)) return keep({ state: "other" }); // a newer kind of transaction
    throw e instanceof RpcError ? new Down("Solana devnet does not answer right now.") : e; }
  if (!t) return { state: "missing" }; if (!t.meta || t.meta.err) return keep({ state: "failed" });
  const m = t.transaction.message, keys: string[] = m.accountKeys;
  const hit = find({ signers: m.header.numRequiredSignatures, keys, instructions: m.instructions.map((i: { programIdIndex: number; accounts: number[]; data: string }) => ({ program: keys[i.programIdIndex], accounts: i.accounts, data: unbase58(i.data) })) });
  return keep(hit ? { state: "receipt", row: { signature, time: t.blockTime ?? null, ...hit } } : { state: "other" });
}

export const SHOWN = 20, DEEP = 1000;
export type List = { rows: Row[]; /** there are older transactions that were not looked at */ more: boolean };
const lists = new Map<string, { at: number; list: Promise<List> }>();
/** The newest receipts that this wallet signed, from its last 1,000 transactions. One look every ten seconds. */
export function ofWallet(wallet: string): Promise<List> {
  const old = lists.get(wallet); if (old && Date.now() - old.at < 10_000) return old.list; if (lists.size > 500) lists.clear();
  const list = (async () => {
    const all: { signature: string; err: unknown; memo: string | null }[] = await rpc(NET, "getSignaturesForAddress", [wallet, { ...now, limit: DEEP }]), maybe = all.filter((f) => !f.err && f.memo?.includes(START)), rows: Row[] = []; let at = 0;
    while (at < maybe.length && at < 3 * SHOWN && rows.length < SHOWN) { const got = await Promise.all(maybe.slice(at, at + 5).map((f) => look(f.signature))); at += 5; for (const f of got) if (f.state === "receipt" && f.row.wallet === wallet) rows.push(f.row); }
    return { rows: rows.slice(0, SHOWN), more: all.length === DEEP || rows.length > SHOWN || at < maybe.length };
  })().catch((e) => { lists.delete(wallet); throw e instanceof RpcError ? new Down("Solana devnet does not answer right now.") : e; });
  lists.set(wallet, { at: Date.now(), list }); return list;
}
