// Server only. Coins that were made with this site and really exist on Solana. The build step notes a coin, and it is listed once its mint is on the chain.
import { db, hasDb } from "./db.ts"; import { rpc } from "./rpc.ts"; import type { Pair } from "./coin.ts";
export type Launched = { mint: string; name: string; symbol: string; pair: Pair; live: string; hidden?: boolean };
/** Never stands in the way of a launch: if the list does not answer, the launch goes on. */
export async function note(c: { mint: string; name: string; symbol: string; pair: Pair; wallet: string }) {
  if (!hasDb()) return; const work = (async () => { const sql = await db(); await sql`insert into launches ${sql({ mint: c.mint, name: c.name, symbol: c.symbol, pair: c.pair, wallet: c.wallet })} on conflict (mint) do update set name = excluded.name, symbol = excluded.symbol, pair = excluded.pair where launches.live is null`; })().catch(() => {});
  await Promise.race([work, new Promise((r) => setTimeout(r, 1500))]);
}
let looked = 0;
/** Looks on Solana for the coins that were built but not seen yet. The name and the ticker have to be in the coin's own account. */
async function settle(now: boolean) {
  if (!now && Date.now() - looked < 15_000) return; looked = Date.now(); const sql = await db(), open = await sql`select mint, name, symbol from launches where live is null and at > now() - interval '3 days' order by at desc limit 100`; if (!open.length) return;
  const { value } = await rpc<{ value: ({ owner: string; data: [string, string] } | null)[] }>("mainnet", "getMultipleAccounts", [open.map((c) => c.mint), { encoding: "base64", commitment: "confirmed" }]);
  for (const [i, c] of open.entries()) { const a = value[i], data = a && Buffer.from(a.data[0], "base64"); if (data && a.owner === "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb" && data.includes(Buffer.from(c.name)) && data.includes(Buffer.from(c.symbol))) await sql`update launches set live = now() where mint = ${c.mint} and live is null`; }
}
const show = (r: Record<string, unknown>): Launched => ({ mint: r.mint as string, name: r.name as string, symbol: r.symbol as string, pair: r.pair as Pair, live: (r.live as Date).toISOString(), hidden: r.hidden as boolean });
export async function launches(most: number, hidden = false): Promise<Launched[]> { if (!hasDb()) return []; await settle(false).catch(() => {}); const sql = await db(); return (await sql`select * from launches where live is not null ${hidden ? sql`` : sql`and not hidden`} order by live desc limit ${most}`).map(show); }
export async function launched(mint: string): Promise<Launched | null> { if (!hasDb()) return null; const sql = await db(), find = async () => (await sql`select * from launches where mint = ${mint} and not hidden`)[0]; let r = await find(); if (r && !r.live) { await settle(true).catch(() => {}); r = await find(); } return r?.live ? show(r) : null; }
