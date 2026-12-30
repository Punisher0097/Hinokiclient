import { Down, explain, read, yes } from "@/lib/get.ts";
import { execute } from "@/lib/jupiter.ts";
import { slowDown, tooMany } from "@/lib/limit.ts";
import { open } from "@/lib/receipt.ts";
import { b64, bytes } from "@/lib/rpc.ts";
export const maxDuration = 60;
export async function POST(request: Request) {
  if (tooMany(request, "execute", 20)) return slowDown();
  try {
    const b = await read(request), tx = bytes(b.tx); try { open(tx); } catch { throw new Down("This is not a readable transaction.", 400); }
    if (typeof b.id !== "string" || !/^[\w-]{8,80}$/.test(b.id) || !(b.last === null || Number.isSafeInteger(b.last))) throw new Down("This request is not readable.", 400); return yes(await execute(b64(tx), b.id, b.last as number | null));
  } catch (e) { return explain(e); }
}
