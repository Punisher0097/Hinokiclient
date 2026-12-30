// Server only. Jupiter's order and execute service. https://developers.jup.ag/docs/swap
// Jupiter builds the transaction, so we do not trust it blindly: it is run on Solana first, and we compare the wallet before and after.
import { PublicKey } from "@solana/web3.js";
import { about, isAsset } from "./assets.ts";
import { ask, Down, num } from "./get.ts";
import { holder } from "./pay.ts";
import { base58, isKey, open, SYSTEM } from "./receipt.ts";
import { b64, explainFailure, isSignature, rpc } from "./rpc.ts";
import { type Done, isTrade, type Order, WSOL } from "./trade.ts";

const BASE = () => process.env.JUPITER_API_URL || "https://api.jup.ag/swap/v2", mintOf = (a: string) => about(a).mint ?? WSOL, whole = (x: unknown) => typeof x === "string" && /^\d{1,20}$/.test(x) ? BigInt(x) : null;
const head = (more = {}) => ({ ...more, ...(process.env.JUPITER_API_KEY ? { "x-api-key": process.env.JUPITER_API_KEY } : {}) });
/** SOL that a trade may use for fees and for opening accounts, on top of the amount itself. */
export const EXTRA = 10_000_000n;

type Answer = { inputMint?: string; outputMint?: string; inAmount?: string; outAmount?: string; otherAmountThreshold?: string; swapMode?: string; slippageBps?: number; priceImpact?: number; priceImpactPct?: string; inUsdValue?: number; outUsdValue?: number; feeBps?: number; requestId?: string; transaction?: string | null; lastValidBlockHeight?: string | number; errorCode?: number; errorMessage?: string; error?: string; routePlan?: { swapInfo?: { label?: string } }[]; router?: string };
const seen = new Map<string, { until: number; order: Promise<Order> }>(); // prices without a wallet are the same for everybody
export function order(from: string, to: string, amount: string, taker?: string): Promise<Order> {
  if (taker) return get(from, to, amount, taker); const key = `${from} ${to} ${amount}`, old = seen.get(key), now = Date.now(); if (old && old.until > now) return old.order;
  if (seen.size > 500) seen.clear(); const fresh = get(from, to, amount); seen.set(key, { until: now + 6000, order: fresh }); fresh.catch(() => seen.delete(key)); return fresh;
}
async function get(from: string, to: string, amount: string, taker?: string): Promise<Order> {
  if (!isTrade(from, to)) throw new Down("This pair is not offered here.", 400); const units = whole(amount); if (!units || units > 1n << 63n) throw new Down("This is not an amount.", 400); if (taker !== undefined && !isKey(taker)) throw new Down("This is not a Solana address.", 400);
  const q = new URLSearchParams({ inputMint: mintOf(from), outputMint: mintOf(to), amount, ...(taker ? { taker } : {}) }), { status, body } = await ask(`${BASE()}/order?${q}`, { name: "Jupiter", headers: head(), cache: "no-store", ms: 10_000 }), b = body as Answer;
  if (status < 200 || status > 299) { if (/no routes|could not find/i.test(b.error ?? b.errorMessage ?? "")) throw new Down("Jupiter finds no route for this amount.", 422); throw new Down("Jupiter does not answer right now."); }
  const out = whole(b.outAmount), min = whole(b.otherAmountThreshold), slip = num(b.slippageBps);
  if (b.inputMint !== mintOf(from) || b.outputMint !== mintOf(to) || b.inAmount !== amount || b.swapMode !== "ExactIn" || !out || !min || min > out || slip > (isAsset(from) && isAsset(to) ? 300 : 1000) || min * 10_000n < out * BigInt(10_000 - slip) - 10_000n || typeof b.requestId !== "string") throw new Down("Jupiter sent an order that does not fit. It was stopped.");
  const o: Order = { from, to, amountIn: amount, amountOut: String(out), minOut: String(min), usdIn: Number(b.inUsdValue) || 0, usdOut: Number(b.outUsdValue) || 0, feeBps: num(b.feeBps ?? 0), impact: Math.abs(Number(b.priceImpactPct ?? Number(b.priceImpact) / 100) || 0), slippageBps: slip, venues: [...new Set((b.routePlan ?? []).map((r) => String(r.swapInfo?.label ?? "").slice(0, 30)).filter(Boolean))].slice(0, 5), tx: null, id: b.requestId, last: b.lastValidBlockHeight ? num(b.lastValidBlockHeight) : null };
  if (!taker) return o;
  if (b.errorCode || !b.transaction) throw new Down(b.errorCode === 1 ? `There is not enough ${about(from).symbol} in this wallet.` : b.errorCode === 2 || b.errorCode === 3 ? "There is not enough SOL for the network fee." : "Jupiter cannot build this trade right now. Please try again.", 422);
  await proveTrade(b.transaction, { from, to, amount: units, min, taker }); return { ...o, tx: b.transaction };
}

type Account = { lamports: number; owner: string; data: [string, string] } | null;
const token = (a: Account) => { if (!a) return null; const d = Buffer.from(a.data[0], "base64"); if (d.length < 165) return null; return { mint: base58(d.subarray(0, 32)), owner: base58(d.subarray(32, 64)), units: d.readBigUInt64LE(64), rights: d.subarray(72, 109).toString("hex").slice(0, d.readUInt32LE(72) ? undefined : 8) + d.subarray(129, 133).toString("hex") }; };
/** Runs the trade without sending it and checks what it does to the wallet: pays no more than asked, brings at least the minimum, touches nothing else. */
export async function proveTrade(tx: string, { from, to, amount, min, taker }: { from: string; to: string; amount: bigint; min: bigint; taker: string }) {
  let m; try { const b = new Uint8Array(Buffer.from(tx, "base64")); if (b64(b) !== tx) throw 0; m = open(b); } catch { throw new Down("Jupiter sent a transaction that we cannot read. It was stopped."); }
  if (!m.keys.slice(0, m.signers).includes(taker)) throw new Down("Jupiter sent a transaction for another wallet. It was stopped.");
  const me = new PublicKey(taker), mine = [from, to].filter((a) => about(a).mint).map((a) => ({ asset: a, at: holder(me, new PublicKey(about(a).mint!), about(a).program ? new PublicKey(about(a).program!) : undefined).toBase58() })), main = [taker, ...mine.map((x) => x.at)], at = { encoding: "base64", commitment: "confirmed" };
  const all = [...main, ...m.keys.filter((k) => !main.includes(k))].slice(0, 95), found = (await rpc("mainnet", "getMultipleAccounts", [all, at])).value as Account[];
  // A route may pass through other token accounts of the visitor, for example USDC in between. They are watched too.
  const watch = all.filter((_, i) => i < main.length || token(found[i])?.owner === taker), pre = watch.map((k) => found[all.indexOf(k)]), run = (await rpc("mainnet", "simulateTransaction", [tx, { ...at, sigVerify: false, accounts: { encoding: "base64", addresses: watch } }])).value;
  if (run.err) throw new Down(explainFailure(run.err, run.logs ?? []), 422);
  const post = run.accounts as Account[], stop = () => { throw new Down("The test run did not match the order, so it was stopped. Nothing was sent.", 422); };
  if (!Array.isArray(post) || post.length !== watch.length || (post[0] && post[0].owner !== SYSTEM)) stop();
  const units = (list: Account[], i: number) => token(list[i])?.units ?? 0n, change = (a: string) => { const i = main.indexOf(mine.find((x) => x.asset === a)?.at ?? taker); return i ? units(post, i) - units(pre, i) : BigInt(post[0]?.lamports ?? 0) - BigInt(pre[0]?.lamports ?? 0); };
  if (change(from) < -(amount + (from === "SOL" ? EXTRA : 0n)) || change(to) < min - (to === "SOL" ? EXTRA : 0n) || change("SOL") < -(EXTRA + (from === "SOL" ? amount : 0n))) stop();
  for (let i = 1; i < watch.length; i++) {
    const a = token(pre[i]), b = token(post[i]); if (b && (b.owner !== taker || b.rights !== (a?.rights ?? "0000000000000000"))) stop(); // nobody may get rights over the account
    if (i >= main.length && a!.mint !== WSOL && units(post, i) < units(pre, i)) stop();
  }
}

export async function execute(tx: string, id: string, last: number | null): Promise<Done> {
  const { status, body } = await ask(`${BASE()}/execute`, { name: "Jupiter", method: "POST", headers: head({ "content-type": "application/json" }), body: JSON.stringify({ signedTransaction: tx, requestId: id, ...(last ? { lastValidBlockHeight: String(last) } : {}) }), cache: "no-store", ms: 50_000 }), b = body as { status?: string; signature?: string; code?: number; totalInputAmount?: string; totalOutputAmount?: string };
  if (status < 200 || status > 299 || !b.status) throw new Down("Jupiter did not answer. Your trade may still go through.");
  const signature = typeof b.signature === "string" && isSignature(b.signature) ? b.signature : null, code = b.code ?? 0; let state: Done["state"] = b.status === "Success" && code === 0 ? "confirmed" : [-1000, -1001, -2000, -2001].includes(code) ? "unsure" : "failed";
  if (state === "unsure" && signature) { const s = await rpc("mainnet", "getSignatureStatuses", [[signature], { searchTransactionHistory: true }]).then((r) => r.value[0], () => null); if (s) state = s.err ? "failed" : "confirmed"; }
  const units = (x: unknown) => whole(x) === null ? null : String(x), late = code === -1 || code === -1005 || code === -2003;
  return { state, signature, paid: units(b.totalInputAmount), got: units(b.totalOutputAmount), why: state !== "failed" ? null : late ? "The order came too late and expired. Nothing was traded." : "The trade did not go through. The price may have moved." };
}
