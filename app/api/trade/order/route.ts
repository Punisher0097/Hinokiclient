import { isAsset } from "@/lib/assets.ts";
import { known } from "@/lib/coins.ts";
import { Down, explain, read, yes } from "@/lib/get.ts";
import { order } from "@/lib/jupiter.ts";
import { slowDown, tooMany } from "@/lib/limit.ts";
export async function POST(request: Request) {
  try {
    const b = await read(request), real = b.wallet !== undefined; if (tooMany(request, real ? "order" : "price", real ? 10 : 60)) return slowDown();
    if (typeof b.from !== "string" || typeof b.to !== "string" || typeof b.amount !== "string" || (real && typeof b.wallet !== "string")) throw new Down("This request is not readable.", 400);
    for (const id of [b.from, b.to]) if (!isAsset(id)) await known(id); // a coin outside our own list is checked on Solana first
    return yes(await order(b.from, b.to, b.amount, b.wallet as string | undefined));
  } catch (e) { return explain(e); }
}
