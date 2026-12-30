import { Down, explain, yes } from "@/lib/get.ts";
import { slowDown, tooMany } from "@/lib/limit.ts";
import { isKey } from "@/lib/receipt.ts";
import { cost } from "@/lib/receipts.ts";
/** What a receipt costs right now, and what the wallet has. */
export async function GET(request: Request) {
  if (tooMany(request, "prepare", 60)) return slowDown(); const wallet = new URL(request.url).searchParams.get("wallet") ?? undefined;
  try { if (wallet !== undefined && !isKey(wallet)) throw new Down("This is not a wallet address.", 400); return yes(await cost(wallet)); } catch (e) { return explain(e); }
}
