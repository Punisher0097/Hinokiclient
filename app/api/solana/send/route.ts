import { Down, explain, read, yes } from "@/lib/get.ts";
import { slowDown, tooMany } from "@/lib/limit.ts";
import { DVP } from "@/lib/otc.ts";
import { PUMP } from "@/lib/coin.ts";
import { allowed, bytes, isNet, relay } from "@/lib/rpc.ts";
export async function POST(request: Request) {
  if (tooMany(request, "relay", 120)) return slowDown();
  try { const b = await read(request), tx = bytes(b.tx); if (!isNet(b.net) || !Number.isSafeInteger(b.last)) throw new Down("This request is not readable.", 400); return yes(await relay(b.net, tx, b.last as number, allowed(tx, b.net === "devnet" ? [DVP] : PUMP))); } catch (e) { return explain(e); }
}
