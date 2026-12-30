import { USDC_MINT, ZEC_MINT } from "@/lib/assets.ts";
import { explain, no, yes } from "@/lib/get.ts";
import { slowDown, tooMany } from "@/lib/limit.ts";
import { isKey } from "@/lib/receipt.ts";
import { isNet, purse } from "@/lib/rpc.ts";
export async function GET(request: Request) {
  if (tooMany(request, "purse", 60)) return slowDown(); const q = new URL(request.url).searchParams, wallet = q.get("wallet"), net = q.get("net"), mints = q.get("mints")?.split(",").filter(Boolean) ?? [USDC_MINT, ZEC_MINT];
  if (!isKey(wallet) || !isNet(net) || mints.length > 4 || !mints.every(isKey)) return no("Not a wallet address.");
  try { return yes(await purse(net, wallet, mints)); } catch (e) { return explain(e); }
}
