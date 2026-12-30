// Shared by the Trade page, the coin pages and the server. Trades on Solana through Jupiter: ZEC against SOL or USDC, and coins that have a ZEC pool against ZEC, SOL or USDC.
import { isAsset } from "./assets.ts";
/** For Jupiter, SOL is the wrapped coin. */
export const WSOL = "So11111111111111111111111111111111111111112";
const PAY = ["ZECSOL", "SOL", "USDC"];
/** A side is one of our assets, or the address of a coin. One side is always ZEC on Solana or such a coin. */
export const isTrade = (from: string, to: string) => { const a = isAsset(from), b = isAsset(to); return a && b ? PAY.includes(from) && PAY.includes(to) && (from === "ZECSOL") !== (to === "ZECSOL") : a ? PAY.includes(from) : b && PAY.includes(to); };
export type Order = { from: string; to: string; amountIn: string; amountOut: string; minOut: string; usdIn: number; usdOut: number; feeBps: number; impact: number; slippageBps: number; venues: string[]; tx: string | null; id: string; last: number | null };
export type Done = { state: "confirmed" | "failed" | "unsure"; signature: string | null; paid: string | null; got: string | null; why: string | null };
/** After this a signed order would often come too late. */
export const ORDER_SECONDS = 40;
