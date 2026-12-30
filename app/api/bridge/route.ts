import { backing } from "@/lib/bridge.ts"; import { explain, yes } from "@/lib/get.ts"; import { slowDown, tooMany } from "@/lib/limit.ts";
export async function GET(request: Request) { if (tooMany(request, "bridge", 30)) return slowDown(); try { const b = await backing(); return yes(b, b.ok ? "public, max-age=60" : undefined); } catch (e) { return explain(e); } }
