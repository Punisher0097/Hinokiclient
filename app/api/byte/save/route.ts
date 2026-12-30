import { save } from "@/lib/board.ts"; import { explain, read, yes } from "@/lib/get.ts"; import { slowDown, tooMany } from "@/lib/limit.ts";
export const maxDuration = 30;
/** Checks the signature, runs the verifier again, and only then writes. */
export async function POST(request: Request) { if (tooMany(request, "save", 30)) return slowDown(); try { return yes(await save(request, await read(request))); } catch (e) { return explain(e); } }
