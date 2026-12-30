import { Down, explain, yes } from "@/lib/get.ts";
import { slowDown, tooMany } from "@/lib/limit.ts";
import { isKey } from "@/lib/receipt.ts";
import { ofWallet } from "@/lib/receipts.ts";
/** The receipts of one wallet. */
export async function GET(request: Request) {
  if (tooMany(request, "receipts", 30)) return slowDown(); const wallet = new URL(request.url).searchParams.get("wallet");
  try { if (!isKey(wallet)) throw new Down("This is not a wallet address.", 400); return yes(await ofWallet(wallet)); } catch (e) { return explain(e); }
}
