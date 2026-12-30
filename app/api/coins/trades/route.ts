import { deals } from "@/lib/coins.ts";
import { Down, explain, yes } from "@/lib/get.ts";
import { slowDown, tooMany } from "@/lib/limit.ts";
import { isKey } from "@/lib/receipt.ts";
export async function GET(request: Request) {
  if (tooMany(request, "deals", 60)) return slowDown(); const mint = new URL(request.url).searchParams.get("mint");
  try { if (!isKey(mint)) throw new Down("This is not a coin address.", 400); return yes({ mint, deals: await deals(mint) }, "public, s-maxage=15, stale-while-revalidate=60"); } catch (e) { return explain(e); }
}
