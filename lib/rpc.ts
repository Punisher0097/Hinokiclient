// Server only. Solana, the real network and the test network. Each call first makes sure that the node really belongs to the network we mean.
import { Down } from "./get.ts";
import { DEVNET, open, unbase58, type Message } from "./receipt.ts";
export type Net = "mainnet" | "devnet";
export const NETS = { mainnet: { genesis: "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d", name: "Solana", url: () => process.env.SOLANA_MAINNET_RPC_URL || "https://api.mainnet-beta.solana.com" }, devnet: { genesis: DEVNET.genesis, name: "Solana devnet", url: () => process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com" } };
export const isNet = (x: unknown): x is Net => x === "mainnet" || x === "devnet";
const right: Partial<Record<Net, Promise<void>>> = {};
async function send(net: Net, body: unknown) {
  const down = () => new Down(`${NETS[net].name} does not answer right now.`); // never pass the address on: it may hold a key
  const r = await fetch(NETS[net].url(), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(9000), cache: "no-store" }).catch(() => null);
  if (!r?.ok) throw down(); return r.json().catch(() => { throw down(); });
}
export class RpcError extends Error { readonly code: number; readonly data: unknown; constructor(code: number, message: string, data: unknown) { super(message); this.code = code; this.data = data; } }
export async function rpc<T = any>(net: Net, method: string, params: unknown[] = []): Promise<T> {
  await (right[net] ??= send(net, { jsonrpc: "2.0", id: 1, method: "getGenesisHash" }).then((r) => { if (r.result !== NETS[net].genesis) throw new Down("This part is switched off: the server is connected to another network."); }).catch((e) => { delete right[net]; throw e; }));
  const r = await send(net, { jsonrpc: "2.0", id: 1, method, params }); if (r.error) throw new RpcError(r.error.code, String(r.error.message ?? "").slice(0, 300), r.error.data); return r.result;
}
export type Purse = { blockhash: string; last: number; lamports: number; tokens: Record<string, { account: string; units: string; decimals: number } | null> };
/** What a wallet needs before it can pay: a fresh block and its balances. */
export async function purse(net: Net, wallet: string, mints: string[]): Promise<Purse> {
  const at = { commitment: "confirmed" }, [hash, sol, ...found] = await Promise.all([rpc(net, "getLatestBlockhash", [at]), rpc(net, "getBalance", [wallet, at]), ...mints.map((mint) => rpc(net, "getTokenAccountsByOwner", [wallet, { mint }, { ...at, encoding: "jsonParsed" }]))]);
  const tokens = Object.fromEntries(mints.map((mint, i) => { const all = (found[i].value as { pubkey: string; account: { data: { parsed: { info: { state: string; tokenAmount: { amount: string; decimals: number } } } } } }[]).filter((a) => a.account.data.parsed.info.state === "initialized").map((a) => ({ account: a.pubkey, units: a.account.data.parsed.info.tokenAmount.amount, decimals: a.account.data.parsed.info.tokenAmount.decimals })); return [mint, all.sort((a, b) => (BigInt(b.units) > BigInt(a.units) ? 1 : -1))[0] ?? null]; }));
  return { blockhash: hash.value.blockhash, last: hash.value.lastValidBlockHeight, lamports: sol.value, tokens };
}
/** Programs that a transaction from this site may call. This server passes on nothing else. */
const SAFE = new Set(["11111111111111111111111111111111", "ComputeBudget111111111111111111111111111111", "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb", "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL", "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr", "Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo",
  "L2TExMFKdjpN9kozasaurPirfHy9P8sbXoAN1qA3S95"]); // Lighthouse: the check that Phantom adds to protect its users
export function allowed(tx: Uint8Array, more: readonly string[] = []): Message {
  let m: Message; try { m = open(tx); } catch { throw new Down("This is not a readable transaction.", 400); }
  if (m.instructions.some((i) => !SAFE.has(i.program) && !more.includes(i.program))) throw new Down("This transaction does something that this site does not offer.", 400); return m;
}
export const b64 = (tx: Uint8Array) => Buffer.from(tx).toString("base64");
/** One node may not know a block yet that another node has just named. Asks again for up to two seconds before it calls the request too old. */
export async function patient<T>(run: () => Promise<T>, unknown: (r: T) => boolean): Promise<T> { for (let n = 0; ; n++) { const r = await run(); if (n >= 4 || !unknown(r)) return r; await new Promise((ok) => setTimeout(ok, 500)); } }
export const noBlock = (err: unknown) => /BlockhashNotFound/.test(JSON.stringify(err ?? ""));
/** Runs the transaction on the node without sending it. */
export async function simulate(net: Net, tx: Uint8Array): Promise<{ ok: boolean; why: string | null; units: number }> {
  const { value } = await patient(() => rpc(net, "simulateTransaction", [b64(tx), { encoding: "base64", sigVerify: false, commitment: "confirmed" }]), (r) => noBlock(r.value.err));
  return { ok: !value.err, why: value.err ? explainFailure(value.err, value.logs ?? []) : null, units: value.unitsConsumed ?? 0 };
}
export function explainFailure(err: unknown, logs: string[]): string {
  const e = JSON.stringify(err), l = logs.join(" ");
  if (/AccountNotFound/.test(e)) return "This wallet has no SOL yet. It needs a little SOL for the network fee.";
  if (/InsufficientFundsForRent|insufficient lamports|InsufficientFundsForFee/.test(e + l)) return "There is not enough SOL for the amount and the network fee."; if (/insufficient funds/i.test(l)) return "There is not enough balance for this amount.";
  if (/BlockhashNotFound/.test(e)) return "The request is too old. Please try again."; if (/frozen/i.test(l)) return "This token account is frozen."; return "The test run on Solana failed, so nothing was sent.";
}
export type Sent = { signature: string; state: "confirmed" | "failed" | "expired" | "waiting" };
/** Sends a signed transaction, or sends it again, and says where it stands. The same signed bytes can only count once. */
export async function relay(net: Net, tx: Uint8Array, last: number, m: Message): Promise<Sent> {
  if (!m.signed) throw new Down("The transaction is not signed.", 400); const { signature } = m;
  const status = async () => { const s = (await rpc(net, "getSignatureStatuses", [[signature], { searchTransactionHistory: false }])).value[0]; return !s ? null : s.err ? "failed" as const : s.confirmationStatus === "processed" ? "waiting" as const : "confirmed" as const; };
  const before = await status(); if (before) return { signature, state: before };
  if ((await rpc(net, "getBlockHeight", [{ commitment: "confirmed" }])) > last) return { signature, state: (await status()) ?? "expired" };
  try {
    const e = await patient(() => rpc(net, "sendTransaction", [b64(tx), { encoding: "base64", preflightCommitment: "confirmed", maxRetries: 0 }]).then(() => null, (e: unknown) => e), (e) => e instanceof RpcError && noBlock((e.data as { err?: unknown } | undefined)?.err)); if (e) throw e;
  }
  catch (e) { const now = await status(); if (now) return { signature, state: now }; if (e instanceof RpcError) { const d = e.data as { err?: unknown; logs?: string[] } | undefined; throw new Down(d?.err ? explainFailure(d.err, d.logs ?? []) : "Solana refused the transaction. Nothing was sent.", 422); } throw e; }
  return { signature, state: (await status()) ?? "waiting" };
}
export const bytes = (x: unknown): Uint8Array => { if (typeof x !== "string" || x.length > 1700 || !/^[A-Za-z0-9+/]+=*$/.test(x)) throw new Down("This is not a readable transaction.", 400); const b = new Uint8Array(Buffer.from(x, "base64")); if (b.length > 1232) throw new Down("Too large.", 413); return b; };
export const isSignature = (x: unknown): x is string => { try { return typeof x === "string" && x.length <= 88 && unbase58(x).length === 64; } catch { return false; } };
