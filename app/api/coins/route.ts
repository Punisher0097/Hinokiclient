import { coin, coins } from "@/lib/coins.ts";
import { Down, explain, yes } from "@/lib/get.ts";
import { slowDown, tooMany } from "@/lib/limit.ts";
import { isKey } from "@/lib/receipt.ts";
/** The whole list, or one coin that is not in it. */
export async function GET(request: Request) {
  if (tooMany(request, "coins", 30)) return slowDown(); const mint = new URL(request.url).searchParams.get("mint");
  try { if (mint === null) return yes(await coins(), "public, s-maxage=30, stale-while-revalidate=120"); if (!isKey(mint)) throw new Down("This is not a coin address.", 400); const c = await coin(mint); if (!c) throw new Down("This coin has no pool with ZEC.", 404); return yes(c); } catch (e) { return explain(e); }
}
