import { ics, left } from "@/lib/activation.ts"; import { explain, no } from "@/lib/get.ts"; import { pools } from "@/lib/market.ts"; import { nu9 } from "@/nu9.config.ts";
export const dynamic = "force-dynamic";
export async function GET() { if (nu9.height === null) return no("There is no activation height yet.", 404); try { return new Response(ics(left(nu9.height, (await pools()).height, nu9.spacing)!), { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": "attachment; filename=zcash-nu9.ics" } }); } catch (e) { return explain(e); } }
