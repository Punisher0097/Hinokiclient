// What the server reads about one OTC offer on devnet.
export type State = { state: "open" | "done" | "cancelled" | "closed" | "none"; owner: string; data: string; giveDecimals: number; wantDecimals: number; giveIn: string; wantIn: string; deposits: number; now: number; signature: string | null };
export type MintFacts = { decimals: number; frozen: boolean };
