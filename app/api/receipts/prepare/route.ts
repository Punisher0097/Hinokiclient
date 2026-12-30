import { slowDown, tooMany } from "@/lib/limit.ts";
import { isKey } from "@/lib/receipt.ts";
import { NotReady, prepare } from "@/lib/solana.ts";
export async function GET(request: Request) {
  if (tooMany(request, "prepare", 60)) return slowDown();
  const wallet = new URL(request.url).searchParams.get("wallet"), headers = { "cache-control": "no-store" };
  if (!isKey(wallet)) return Response.json({ error: "Not a wallet address." }, { status: 400, headers });
  try { return Response.json(await prepare(wallet), { headers }); } catch (e) { return Response.json({ error: e instanceof NotReady ? e.message : "Something went wrong." }, { status: 503, headers }); }
}
