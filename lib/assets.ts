// The coins of this site. Their names for the swap route are looked up live in its token list, never written down here.
export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
/** ZEC on Solana, issued through NEAR's Omni Bridge. See lib/bridge.ts for how we checked that. */
export const ZEC_MINT = "A7bdiYdS5GjqGFtxf17ppRHtDKPkkRqbKtR27dxvQXaS";
export const ASSETS = {
  ZEC: { symbol: "ZEC", place: "Zcash", chain: "zec", decimals: 8, mint: null, contract: null },
  SOL: { symbol: "SOL", place: "Solana", chain: "sol", decimals: 9, mint: null, contract: null },
  USDC: { symbol: "USDC", place: "Solana", chain: "sol", decimals: 6, mint: USDC_MINT, contract: null },
  ZECSOL: { symbol: "ZEC", place: "Solana", chain: "sol", decimals: 8, mint: ZEC_MINT, contract: null },
  BTC: { symbol: "BTC", place: "Bitcoin", chain: "btc", decimals: 8, mint: null, contract: null },
  ETH: { symbol: "ETH", place: "Ethereum", chain: "eth", decimals: 18, mint: null, contract: null },
  USDCETH: { symbol: "USDC", place: "Ethereum", chain: "eth", decimals: 6, mint: null, contract: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48" },
  USDTETH: { symbol: "USDT", place: "Ethereum", chain: "eth", decimals: 6, mint: null, contract: "0xdac17f958d2ee523a2206206994597c13d831ec7" },
  ETHBASE: { symbol: "ETH", place: "Base", chain: "base", decimals: 18, mint: null, contract: null },
  USDCBASE: { symbol: "USDC", place: "Base", chain: "base", decimals: 6, mint: null, contract: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913" },
  ETHARB: { symbol: "ETH", place: "Arbitrum", chain: "arb", decimals: 18, mint: null, contract: null },
  USDCARB: { symbol: "USDC", place: "Arbitrum", chain: "arb", decimals: 6, mint: null, contract: "0xaf88d065e77c8cc2239327c5edb3a432268e5831" },
  BNB: { symbol: "BNB", place: "BNB Chain", chain: "bsc", decimals: 18, mint: null, contract: null },
  LTC: { symbol: "LTC", place: "Litecoin", chain: "ltc", decimals: 8, mint: null, contract: null },
  DOGE: { symbol: "DOGE", place: "Dogecoin", chain: "doge", decimals: 8, mint: null, contract: null },
} as const;
export type Chain = (typeof ASSETS)[keyof typeof ASSETS]["chain"];
export type Asset = keyof typeof ASSETS;
export const isAsset = (x: unknown): x is Asset => typeof x === "string" && Object.hasOwn(ASSETS, x);
/** Which coin can be turned into which. One side is always native ZEC. */
export const PAIRS = { swap: ["SOL", "USDC", "BTC", "ETH", "USDCETH", "USDTETH", "ETHBASE", "USDCBASE", "ETHARB", "USDCARB", "BNB", "LTC", "DOGE"], bridge: ["ZECSOL"], trade: ["SOL", "USDC"] } as const satisfies Record<string, readonly Asset[]>;
export const isPair = (from: Asset, to: Asset) => from !== to && (from === "ZEC" || to === "ZEC");
/** What a coin is, also for coins that are not in our own list: Coins learns them from the chain first. */
export type About = { symbol: string; place: string; chain: Chain; decimals: number; mint: string | null; program?: string };
const more = new Map<string, About>(); export const learn = (mint: string, a: { symbol: string; decimals: number; program?: string }) => { if (more.size > 5000) more.clear(); more.set(mint, { symbol: a.symbol, decimals: a.decimals, program: a.program, place: "Solana", chain: "sol", mint }); };
export const about = (id: string): About => isAsset(id) ? ASSETS[id] : more.get(id) ?? { symbol: "?", place: "Solana", chain: "sol", decimals: 0, mint: id };
