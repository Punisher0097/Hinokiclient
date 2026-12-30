import { coin } from "@/lib/coins.ts";
import { isKey } from "@/lib/receipt.ts";
import { isRange, RANGES, readCandles } from "@/lib/chart.ts";
import { Down, explain, good, yes } from "@/lib/get.ts";
import { slowDown, tooMany } from "@/lib/limit.ts";
const POOL = "GTHKH8s82ZR8GTSFZ1dUu6wfdxhy59wpMShxzG5zjiPm"; // Orca ZEC/USDC, the deepest ZEC pool on Solana
export async function GET(request: Request) {
  if (tooMany(request, "chart", 40)) return slowDown();
  try {
    const q = new URL(request.url).searchParams, range = q.get("range"), mint = q.get("mint"); if (!isRange(range)) throw new Down("Unknown range.", 400); if (mint !== null && !isKey(mint)) throw new Down("This is not a coin.", 400); const one = mint ? await coin(mint) : null; if (mint && !one) throw new Down("There is no ZEC pool for this coin.", 404); const [unit, step, limit, keep] = RANGES[range];
    const body = await good(`${process.env.CHART_API_URL || "https://api.geckoterminal.com"}/api/v2/networks/solana/pools/${one?.pool ?? POOL}/ohlcv/${unit}?aggregate=${step}&limit=${limit}&currency=usd${one ? `&token=${mint}` : ""}`, { name: "GeckoTerminal", next: { revalidate: keep } });
    let points; try { points = readCandles(body); } catch { throw new Down("GeckoTerminal gave no usable answer."); }
    return yes({ range, points, at: new Date().toISOString() }, `public, s-maxage=${keep}, stale-while-revalidate=${keep * 4}`);
  } catch (e) { return explain(e); }
}
