import { Down, explain, read, yes } from "@/lib/get.ts";
import { told } from "@/lib/intents.ts";
import { slowDown, tooMany } from "@/lib/limit.ts";
import { isKey } from "@/lib/receipt.ts";
import { isSignature } from "@/lib/rpc.ts";
export async function POST(request: Request) {
  if (tooMany(request, "sent", 20)) return slowDown();
  try { const b = await read(request); if (!isKey(b.deposit) || !isSignature(b.tx)) throw new Down("This request is not readable.", 400); await told(b.deposit, b.tx); return yes({ ok: true }); } catch (e) { return explain(e); }
}
