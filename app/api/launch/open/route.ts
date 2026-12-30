import { yes } from "@/lib/get.ts"; import { slowDown, tooMany } from "@/lib/limit.ts"; import { gate } from "@/lib/pump.ts"; import { isKey } from "@/lib/receipt.ts";
export function GET(request: Request) { if (tooMany(request, "open", 60)) return slowDown(); const w = new URL(request.url).searchParams.get("wallet"); return yes(gate(isKey(w) ? w : undefined)); }
