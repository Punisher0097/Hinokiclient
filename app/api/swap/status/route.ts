import { explain, no, yes } from "@/lib/get.ts";
import { progress } from "@/lib/intents.ts";
import { slowDown, tooMany } from "@/lib/limit.ts";
import { isDeposit } from "@/lib/swap.ts";
export async function GET(request: Request) {
  if (tooMany(request, "status", 60)) return slowDown(); const deposit = new URL(request.url).searchParams.get("deposit")?.trim();
  if (!isDeposit(deposit)) return no("This is not a deposit address.");
  try { const p = await progress(deposit); return p ? yes(p) : no("No swap was found for this deposit address.", 404); } catch (e) { return explain(e); }
}
