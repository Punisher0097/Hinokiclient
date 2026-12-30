import { Down, explain, read, yes } from "@/lib/get.ts";
import { slowDown, tooMany } from "@/lib/limit.ts";
import { DVP } from "@/lib/otc.ts";
import { PUMP } from "@/lib/coin.ts";
import { allowed, bytes, isNet, simulate } from "@/lib/rpc.ts";
export async function POST(request: Request) {
  if (tooMany(request, "simulate", 40)) return slowDown();
  try { const b = await read(request), tx = bytes(b.tx); if (!isNet(b.net)) throw new Down("Unknown network.", 400); allowed(tx, b.net === "devnet" ? [DVP] : PUMP); return yes(await simulate(b.net, tx)); } catch (e) { return explain(e); }
}
