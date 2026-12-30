import { candles } from "@/lib/coins.ts";
import { STEPS } from "@/lib/gecko.ts";
import { Down, explain, yes } from "@/lib/get.ts";
import { slowDown, tooMany } from "@/lib/limit.ts";
import { isKey } from "@/lib/receipt.ts";
export async function GET(request: Request) {
  if (tooMany(request, "candles", 60)) return slowDown(); const q = new URL(request.url).searchParams, mint = q.get("mint"), step = q.get("step") ?? "";
  try { if (!isKey(mint) || !Object.hasOwn(STEPS, step)) throw new Down("This request is not readable.", 400); const s = step as keyof typeof STEPS; return yes({ mint, step, candles: await candles(mint, s) }, `public, s-maxage=${STEPS[s][2]}, stale-while-revalidate=${STEPS[s][2] * 4}`); } catch (e) { return explain(e); }
}
