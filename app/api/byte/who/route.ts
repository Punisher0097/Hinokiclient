import { mine, owner } from "@/lib/board.ts"; import { isByte } from "@/lib/byte.ts"; import { Down, explain, yes } from "@/lib/get.ts"; import { slowDown, tooMany } from "@/lib/limit.ts"; import { isKey } from "@/lib/receipt.ts";
/** Who lit one byte, or what one wallet has on the board. */
export async function GET(request: Request) {
  if (tooMany(request, "who", 90)) return slowDown(); const q = new URL(request.url).searchParams, wallet = q.get("wallet"), n = Number(q.get("n"));
  try { if (wallet !== null) { if (!isKey(wallet)) throw new Down("This is not a wallet address.", 400); return yes({ me: await mine(wallet) }); } if (!isByte(n)) throw new Down("No such byte.", 400); const o = await owner(n); return yes(o === "hidden" ? { entry: null, hidden: true } : { entry: o, hidden: false }); } catch (e) { return explain(e); }
}
