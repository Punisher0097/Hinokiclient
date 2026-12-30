import { report } from "@/lib/board.ts"; import { explain, read, yes } from "@/lib/get.ts"; import { slowDown, tooMany } from "@/lib/limit.ts";
export const maxDuration = 30;
export async function POST(request: Request) { if (tooMany(request, "alarm", 5)) return slowDown(); try { return yes(await report(await read(request))); } catch (e) { return explain(e); } }
