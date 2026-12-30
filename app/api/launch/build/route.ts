import { clean, EMPTY, isPair, isUri, MOST, problems } from "@/lib/coin.ts";
import { Down, explain, read, yes } from "@/lib/get.ts";
import { note } from "@/lib/launches.ts";
import { slowDown, tooMany } from "@/lib/limit.ts";
import { buy, claim, create, makeTable, mustBeOpen } from "@/lib/pump.ts";
import { isKey } from "@/lib/receipt.ts";
export const maxDuration = 60;
const unreadable = () => new Down("This request is not readable.", 400), amount = (x: unknown) => { if (typeof x !== "string" || !/^\d{1,15}$/.test(x)) throw unreadable(); return BigInt(x); };
export async function POST(request: Request) {
  if (tooMany(request, "build", 12)) return slowDown();
  try {
    const b = await read(request), { kind, wallet, mint } = b; if (!isKey(wallet)) throw unreadable(); if (kind !== "claim") mustBeOpen(wallet); // fees can always be claimed
    if (kind === "table") return yes(await makeTable(wallet)); if (!isKey(mint)) throw new Down("This is not a coin address.", 400);
    if (kind === "claim") return yes(await claim(wallet, mint));
    if (kind === "buy") { const n = amount(b.buy); if (!n || n > MOST.SOL) throw unreadable(); return yes(await buy(wallet, mint, n)); }
    if (kind !== "create" || !isPair(b.pair) || !isUri(b.uri) || (b.holders !== undefined && typeof b.holders !== "boolean")) throw unreadable(); const name = clean(b.name, 128), symbol = clean(b.symbol, 40), n = amount(b.buy), bad = Object.values(problems({ ...EMPTY, name, symbol }))[0];
    if (bad) throw new Down(bad, 400); if (n > MOST[b.pair]) throw new Down("The first buy is too large.", 400); const step = await create({ wallet, mint, name, symbol, uri: b.uri, pair: b.pair, buy: n, holders: b.holders === true });
    await note({ mint, name, symbol, pair: b.pair, wallet }); return yes(step); // only for the public list. The transaction is the same with or without it.
  } catch (e) { return explain(e); }
}
