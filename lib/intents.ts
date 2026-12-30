// Server only. The swap route: NEAR Intents 1Click API. Every answer is checked against what we asked for before the visitor sees it.
import { readAddress } from "./address.ts";
import { ASSETS, isPair, type Asset } from "./assets.ts";
import { ask, Down, good } from "./get.ts";
import { OPEN_MIN, STATES, wrongAddress, type Ask, type Progress, type Quote, type State } from "./swap.ts";

const NAME = "NEAR Intents", base = () => process.env.ONECLICK_API_URL || "https://1click.chaindefuser.com";
const headers = () => ({ "content-type": "application/json", ...(process.env.ONECLICK_API_KEY ? { "X-API-Key": process.env.ONECLICK_API_KEY } : {}) });
type Token = { assetId: string; decimals: number; blockchain: string; symbol: string; contractAddress?: string };
let list: { at: number; ids: Partial<Record<Asset, string>> } | undefined;
/** A coin that is missing or looks different is left out. The others still work. */
export function pickIds(tokens: Token[]): Partial<Record<Asset, string>> {
  const ids: Partial<Record<Asset, string>> = {};
  for (const [key, a] of Object.entries(ASSETS) as [Asset, (typeof ASSETS)[Asset]][]) {
    const hits = tokens.filter((t) => t.blockchain === a.chain && (a.mint ? t.contractAddress === a.mint : a.contract ? t.contractAddress?.toLowerCase() === a.contract : t.symbol === a.symbol && !t.contractAddress));
    if (hits.length === 1 && hits[0].decimals === a.decimals) ids[key] = hits[0].assetId;
  } return ids;
}
async function ids() { if (list && Date.now() - list.at < 600_000) return list.ids; const t = await good<Token[]>(`${base()}/v0/tokens`, { name: NAME, headers: headers() }); list = { at: Date.now(), ids: pickIds(t) }; return list.ids; }

const whole = (x: unknown): string => { if (typeof x !== "string" || !/^\d{1,30}$/.test(x)) throw new Down(`${NAME} gave an unexpected answer.`); return x; };
const maybe = (x: unknown) => x == null ? null : whole(String(x)), text = (x: unknown, n = 300) => typeof x === "string" ? x.slice(0, n) : "", dollars = (x: unknown) => { const n = Number(x); return Number.isFinite(n) && n >= 0 ? n : 0; };
const date = (x: unknown) => typeof x === "string" && !Number.isNaN(Date.parse(x)) ? new Date(x).toISOString() : null;
type Raw = Record<string, unknown>;

/** Turns their messages into ours. Unknown ones are not repeated word for word. */
export function sayError(message: string, from: Asset): string {
  const low = /try at least (\d+)/.exec(message); if (low) { const d = ASSETS[from].decimals, n = BigInt(low[1]); return `This amount is too small. The least is ${Number(n) / 10 ** d} ${ASSETS[from].symbol}.`; }
  if (/limit|minimum/i.test(message)) return "This amount is below the current minimum. Try a larger one.";
  if (/liquidity|no quote|not find|failed to get quote/i.test(message)) return "Nobody offers a price for this amount right now. Try a smaller one, or try again later.";
  if (/recipient is not valid/i.test(message)) return "The swap route does not accept this receiving address."; if (/refundTo is not valid/i.test(message)) return "The swap route does not accept this refund address.";
  return "The swap route refused this request. Try another amount, or try again later.";
}
export async function quote(q: Ask, dry: boolean): Promise<Quote> {
  if (!isPair(q.from, q.to)) throw new Down("This pair is not offered here.", 400);
  if (!/^[1-9]\d{0,25}$/.test(q.amount)) throw new Down("Enter an amount.", 400);
  const bad = wrongAddress(q.to, q.recipient) ?? wrongAddress(q.from, q.refund); if (bad) throw new Down(bad, 400);
  const id = await ids(); for (const a of [q.from, q.to]) if (!id[a]) throw new Down(`${NAME} does not list ${ASSETS[a].symbol} on ${ASSETS[a].place} right now.`);
  const until = new Date(Date.now() + OPEN_MIN[ASSETS[q.from].chain] * 60_000).toISOString();
  const want = { swapType: "EXACT_INPUT", slippageTolerance: q.slippage, originAsset: id[q.from], depositType: "ORIGIN_CHAIN", destinationAsset: id[q.to], amount: q.amount, refundTo: q.refund, refundType: "ORIGIN_CHAIN", recipient: q.recipient, recipientType: "DESTINATION_CHAIN" };
  const { status, body } = await ask(`${base()}/v0/quote`, { name: NAME, method: "POST", headers: headers(), body: JSON.stringify({ dry, ...want, deadline: until }), ms: 15_000, cache: "no-store" });
  const b = body as { quote?: Raw; quoteRequest?: Raw; signature?: unknown; message?: unknown };
  if (status === 401 || status >= 500) throw new Down(`${NAME} does not answer right now.`);
  if (status > 299) throw new Down(sayError(text(b.message), q.from), 422);
  const r = b.quote, back = b.quoteRequest; if (!r || !back) throw new Down(`${NAME} gave an unexpected answer.`);
  // Nothing may have changed on the way: same coins, same amount, same addresses.
  for (const [k, v] of Object.entries(want)) if (k in back && String(back[k]) !== String(v)) throw new Down("The quote does not match your request. Nothing was started.");
  const amountIn = whole(r.amountIn), amountOut = whole(r.amountOut), minOut = whole(r.minAmountOut);
  if (amountIn !== q.amount || BigInt(minOut) > BigInt(amountOut) || BigInt(minOut) === 0n || BigInt(minOut) * 10_000n < BigInt(amountOut) * BigInt(10_000 - q.slippage - 1)) throw new Down("The quote does not match your request. Nothing was started.");
  let deposit: string | null = null, deadline: string | null = null;
  if (!dry) {
    deposit = text(r.depositAddress, 400); deadline = date(r.deadline);
    const fits = ASSETS[q.from].chain === "zec" ? ((a) => a.ok && a.network === "main")(readAddress(deposit)) : wrongAddress(q.from, deposit) === null;
    if (!fits || !deadline || r.depositMemo) throw new Down(`${NAME} gave a deposit address we cannot check. Nothing was started.`);
  }
  return { dry, from: q.from, to: q.to, amountIn, amountOut, minOut, usdIn: dollars(r.amountInUsd), usdOut: dollars(r.amountOutUsd), seconds: dollars(r.timeEstimate), withdrawFee: maybe(r.withdrawFee), refundFee: maybe(r.refundFee), recipient: q.recipient, refund: q.refund, slippage: q.slippage, deposit, deadline, signature: text(b.signature), record: dry ? null : body };
}

const LINKS: Record<string, string[]> = { originChainTxHashes: ["Deposit"], destinationChainTxHashes: ["Payout"] };
export async function progress(deposit: string): Promise<Progress | null> {
  const { status, body } = await ask(`${base()}/v0/status?depositAddress=${encodeURIComponent(deposit)}`, { name: NAME, headers: headers(), cache: "no-store" });
  if (status === 404) return null; if (status > 299) throw new Down(`${NAME} does not answer right now.`);
  const b = body as { status?: unknown; updatedAt?: unknown; quoteResponse?: { quoteRequest?: Raw; quote?: Raw }; swapDetails?: Raw }, state = b.status as State, q = b.quoteResponse?.quoteRequest, r = b.quoteResponse?.quote, d = b.swapDetails ?? {};
  if (!STATES.includes(state) || !q || !r) throw new Down(`${NAME} gave an unexpected answer.`);
  const id = await ids(), find = (x: unknown) => (Object.keys(id) as Asset[]).find((k) => id[k] === x), from = find(q.originAsset), to = find(q.destinationAsset);
  if (!from || !to) throw new Down("This swap uses coins that this site does not know. Look it up on explorer.near-intents.org.", 422);
  const links = Object.entries(LINKS).flatMap(([key, [what]]) => (Array.isArray(d[key]) ? d[key] as Raw[] : []).slice(0, 3).flatMap((t) => { const url = text(t.explorerUrl, 500); return /^https:\/\/[\w.-]+\//.test(url) ? [{ what, url }] : []; }));
  return { state, at: date(b.updatedAt) ?? new Date().toISOString(), from, to, deposit, amountIn: whole(r.amountIn), minOut: whole(r.minAmountOut), quotedOut: whole(r.amountOut), deadline: date(r.deadline), recipient: text(q.recipient, 600), refund: text(q.refundTo, 600),
    arrived: maybe(d.depositedAmount), paid: maybe(d.amountOut), refunded: maybe(d.refundedAmount), reason: text(d.refundReason, 200) || null, links };
}
/** Tells the route about a sent deposit, so that it looks sooner. The swap also works without this. */
export async function told(deposit: string, tx: string) { await ask(`${base()}/v0/deposit/submit`, { name: NAME, method: "POST", headers: headers(), body: JSON.stringify({ depositAddress: deposit, txHash: tx }), cache: "no-store" }); }
