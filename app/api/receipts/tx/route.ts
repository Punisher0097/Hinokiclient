import { Down, explain, yes } from "@/lib/get.ts";
import { slowDown, tooMany } from "@/lib/limit.ts";
import { isTx } from "@/lib/receipt.ts";
import { look } from "@/lib/receipts.ts";
/** One transaction: is it a receipt, and whose? */
export async function GET(request: Request) {
  if (tooMany(request, "receipt", 40)) return slowDown(); const signature = new URL(request.url).searchParams.get("signature");
  try { if (!isTx(signature)) throw new Down("This is not a transaction signature.", 400); return yes(await look(signature)); } catch (e) { return explain(e); }
}
