// What a swap is, for the page, the server and the tests. Words and states follow https://docs.near-intents.org (1Click API 0.1.10).
import { readAddress, whyNotSwap } from "./address.ts";
import { ASSETS, type Asset } from "./assets.ts";
import { isEvm, readOther } from "./chains.ts";
import { isKey } from "./receipt.ts";

export type Ask = { from: Asset; to: Asset; amount: string; recipient: string; refund: string; slippage: number };
export type Quote = {
  dry: boolean; from: Asset; to: Asset; amountIn: string; amountOut: string; minOut: string; usdIn: number; usdOut: number; seconds: number;
  withdrawFee: string | null; refundFee: string | null; recipient: string; refund: string; slippage: number;
  deposit: string | null; deadline: string | null; signature: string; record: unknown;
};
export const STATES = ["PENDING_DEPOSIT", "KNOWN_DEPOSIT_TX", "INCOMPLETE_DEPOSIT", "PROCESSING", "SUCCESS", "REFUNDED", "FAILED"] as const;
export type State = (typeof STATES)[number];
export type Progress = {
  state: State; at: string; from: Asset; to: Asset; deposit: string; amountIn: string; minOut: string; quotedOut: string; deadline: string | null; recipient: string; refund: string;
  arrived: string | null; paid: string | null; refunded: string | null; reason: string | null; links: { what: string; url: string }[];
};
export const SLIPPAGE = [50, 100, 200] as const;
/** How long a deposit address stays open. Slow chains get longer, because the sender's wallet and the blocks take their time. */
export const OPEN_MIN = { sol: 30, zec: 120, btc: 240, ltc: 120, doge: 120, eth: 60, base: 60, arb: 60, bsc: 60 } as const;

/** Is this address right for that coin? Used by the page and again by the server. */
export function wrongAddress(asset: Asset, text: string): string | null {
  const c = ASSETS[asset], one = text.trim(); if (c.chain === "sol") return isKey(one) ? null : "This is not a Solana address.";
  if (c.chain !== "zec") return !readOther(c.chain, one) ? `This is not a correct ${c.place} address.` : isEvm(c.chain) && Object.values(ASSETS).some((x) => x.contract === one.toLowerCase()) ? "This is the address of a token, not of a wallet." : null;
  const a = readAddress(text); return a.ok ? whyNotSwap(a) : a.error;
}
type Mark = "pending" | "running" | "done" | "failed";
export type Look = { light: "busy" | "closed" | "crack" | "open"; over: boolean; title: string; text: string; steps: { name: string; mark: Mark }[] };
/** Turns a state into words and steps. Every state of the API has its own answer here. */
export function look(p: Pick<Progress, "state" | "deadline" | "from" | "to">, now = Date.now()): Look {
  const from = ASSETS[p.from].symbol, to = ASSETS[p.to].symbol, late = !!p.deadline && Date.parse(p.deadline) < now;
  const steps = (a: Mark, b: Mark, c: Mark, last = `${to} sent to you`) => [{ name: `${from} deposit`, mark: a }, { name: "Swap", mark: b }, { name: last, mark: c }];
  switch (p.state) {
    case "PENDING_DEPOSIT": return late ? { light: "crack", over: true, title: "This quote has expired", text: "No deposit was seen in time. Do not send anything to this address any more, it could be lost. If you did send in time, open this page again in a few minutes.", steps: steps("failed", "pending", "pending") }
      : { light: "busy", over: false, title: "Waiting for your deposit", text: `The swap starts when your ${from} arrives.`, steps: steps("running", "pending", "pending") };
    case "KNOWN_DEPOSIT_TX": return { light: "busy", over: false, title: "Your deposit was seen", text: `The ${ASSETS[p.from].place} network still has to confirm it.`, steps: steps("running", "pending", "pending") };
    case "INCOMPLETE_DEPOSIT": return { light: "crack", over: false, title: "Too little arrived", text: `Less ${from} arrived than the quote asks for, so there is no swap. What arrived goes back to your refund address after the deadline, minus the refund fee.`, steps: steps("failed", "pending", "pending") };
    case "PROCESSING": return { light: "busy", over: false, title: "Swapping", text: "Your deposit is in. This usually takes a few minutes.", steps: steps("done", "running", "pending") };
    case "SUCCESS": return { light: "closed", over: true, title: "Done", text: `Your ${to} was sent.`, steps: steps("done", "done", "done") };
    case "REFUNDED": return { light: "crack", over: true, title: "Refunded", text: `The swap did not work. Your ${from} went back to your refund address, minus the refund fee.`, steps: steps("done", "failed", "done", `${from} sent back`) };
    case "FAILED": return { light: "crack", over: true, title: "Failed", text: "The swap failed. Keep the swap record and contact NEAR Intents support with the deposit address.", steps: steps("done", "failed", "pending") };
  }
}
/** A deposit address as people paste it. */
export const isDeposit = (s: unknown): s is string => typeof s === "string" && s.length < 400 && (isKey(s) || readAddress(s).ok || ["btc", "ltc", "doge", "eth"].some((c) => readOther(c, s)));
/** A payment link that Zcash wallets understand (ZIP 321). */
export const zcashLink = (address: string, zec: string) => `zcash:${address}?amount=${zec}`;
/** Prices are asked with these stand-ins, made from the text "hinoki-client price preview" and our receipt list. So no address of a visitor leaves the page before they agree. */
const EVM_PREVIEW = "0x8b59283B2328234F649D4aC4D8308b8460bBa6eC";
export const PREVIEW = { zec: "t1WaQjkK2Ps4ZWpdyLVUhWD2VF2HDbnESJp", sol: "9gNA4Yyqtc29ejaEVkCN862BWvfZMAXEpWFKouxJn57G", btc: "bc1q3dvjswer9q357eyaftzdsvyts3sthfhvpxsuu3", ltc: "ltc1q3dvjswer9q357eyaftzdsvyts3sthfhv962cyp", doge: "DHquGfqXixBFTBmg8ef8vA6AsVpS7qEenN", eth: EVM_PREVIEW, base: EVM_PREVIEW, arb: EVM_PREVIEW, bsc: EVM_PREVIEW } as const;
