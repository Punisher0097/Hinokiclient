import { slowDown, tooMany } from "@/lib/limit.ts";
import { MAX_TX } from "@/lib/receipt.ts";
import { latest, NotReady, Refused, submit } from "@/lib/solana.ts";
const say = (error: string, status: number) => Response.json({ error }, { status, headers: { "cache-control": "no-store" } });
const explain = (e: unknown) => e instanceof Refused ? say(e.message, 422) : say(e instanceof NotReady ? e.message : "Something went wrong.", 503);

export async function GET() {
  try { return Response.json({ rows: await latest() }, { headers: { "cache-control": "public, s-maxage=10, stale-while-revalidate=60" } }); } catch (e) { return explain(e); }
}
export async function POST(request: Request) {
  if (tooMany(request, "send", 120)) return slowDown();
  let tx: Uint8Array, last: number;
  try {
    if (Number(request.headers.get("content-length") ?? 9e9) > 4000) return say("Too large.", 413);
    const body = await request.json(); if (typeof body.tx !== "string" || !Number.isSafeInteger(body.last)) throw 0;
    tx = new Uint8Array(Buffer.from(body.tx, "base64")); last = body.last; if (tx.length > MAX_TX) return say("Too large.", 413);
  } catch { return say("This is not a receipt.", 400); }
  try { return Response.json(await submit(tx, last), { headers: { "cache-control": "no-store" } }); }
  catch (e) { return e instanceof NotReady || e instanceof Refused ? explain(e) : say("This is not a receipt.", 400); }
}
