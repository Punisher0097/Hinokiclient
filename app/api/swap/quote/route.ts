import { isAsset } from "@/lib/assets.ts";
import { backing } from "@/lib/bridge.ts";
import { Down, explain, read, yes } from "@/lib/get.ts";
import { quote } from "@/lib/intents.ts";
import { slowDown, tooMany } from "@/lib/limit.ts";
import { SLIPPAGE } from "@/lib/swap.ts";
export async function POST(request: Request) {
  try {
    const b = await read(request), dry = b.dry !== false; if (tooMany(request, dry ? "price" : "quote", dry ? 60 : 8)) return slowDown();
    const { from, to, amount, recipient, refund } = b, slippage = Number(b.slippage ?? 100);
    if (!isAsset(from) || !isAsset(to) || typeof amount !== "string" || typeof recipient !== "string" || typeof refund !== "string" || !(SLIPPAGE as readonly number[]).includes(slippage)) throw new Down("This request is not readable.", 400);
    if (!dry && [from, to].includes("ZECSOL")) { const b = await backing().catch(() => null); if (b?.ok === false) throw new Down(`${b.why} The bridge is closed.`); }
    return yes(await quote({ from, to, amount, recipient: recipient.trim(), refund: refund.trim(), slippage }, dry));
  } catch (e) { return explain(e); }
}
