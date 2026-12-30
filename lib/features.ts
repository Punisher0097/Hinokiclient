// The one place that says what works. The labels on the pages, Docs and Status read from here.
import type { Stage } from "../site.config.ts";
// Launch opens by itself when the operator has set it up for everyone. See .env.example.
export const features = {
  check: "LIVE", byte: process.env.DATABASE_URL && process.env.BOARD_SALT ? "LIVE" : "NOT AVAILABLE YET", receipts: "DEVNET", swap: "LIVE", trade: "LIVE", coins: "LIVE", network: "LIVE", bridge: "LIVE", launch: process.env.LAUNCH_ALLOWED_WALLETS?.trim() === "*" && process.env.PINATA_JWT ? "LIVE" : "NOT AVAILABLE YET", otc: "DEVNET", twin: "TESTNET",
} as const satisfies Record<string, Stage>;
