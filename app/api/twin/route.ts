import { explain, no, yes } from "@/lib/get.ts";
import { slowDown, tooMany } from "@/lib/limit.ts";
import { twin } from "@/lib/twins.ts";
export async function GET(request: Request) {
  if (tooMany(request, "twin", 20)) return slowDown(); const tx = new URL(request.url).searchParams.get("tx")?.trim().toLowerCase() ?? ""; if (!/^[0-9a-f]{64}$/.test(tx)) return no("This is not a Zcash transaction.");
  try { return yes(await twin(tx)); } catch (e) { return explain(e); }
}
