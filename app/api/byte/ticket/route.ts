import { ticket } from "@/lib/board.ts"; import { explain, read, yes } from "@/lib/get.ts"; import { slowDown, tooMany } from "@/lib/limit.ts";
/** Makes the text that the wallet signs. It is good for one use and five minutes. */
export async function POST(request: Request) { if (tooMany(request, "ticket", 30)) return slowDown(); try { return yes(await ticket(request, await read(request))); } catch (e) { return explain(e); } }
