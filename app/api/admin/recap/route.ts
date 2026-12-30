import { mustBeAdmin } from "@/lib/admin.ts"; import { tops } from "@/lib/board.ts"; import { recapCard } from "@/lib/cards.tsx"; import { explain } from "@/lib/get.ts";
/** The weekly picture: the last seven days, and everything tested so far. */
export async function GET(request: Request) { try { mustBeAdmin(request); return await recapCard(await tops(5, 7)); } catch (e) { return explain(e); } }
