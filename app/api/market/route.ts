import { yes } from "@/lib/get.ts";
import { market } from "@/lib/market.ts";
export const revalidate = 60;
export async function GET() { return yes(await market(), "public, s-maxage=60, stale-while-revalidate=300"); }
