import { enter, leave, mustBeAdmin } from "@/lib/admin.ts"; import { addReply, alarms, all, hide } from "@/lib/board.ts"; import { Down, explain, read, yes } from "@/lib/get.ts"; import { launches } from "@/lib/launches.ts"; import { slowDown, tooMany } from "@/lib/limit.ts";
export const maxDuration = 30;
export async function GET(request: Request) { try { mustBeAdmin(request); const [entries, news, coins] = await Promise.all([all(100), alarms(), launches(50, true)]); return yes({ entries, alarms: news, coins }); } catch (e) { return explain(e); } }
export async function POST(request: Request) {
  if (tooMany(request, "admin", 60)) return slowDown();
  try {
    const b = await read(request); if (b.do === "enter") { const r = yes({ ok: true }); r.headers.set("set-cookie", await enter(request, b.password)); return r; }
    mustBeAdmin(request); if (b.do === "leave") { const r = yes({ ok: true }); r.headers.set("set-cookie", leave); return r; }
    if (b.do === "add") return yes(await addReply(b)); if (b.do === "hide" && (b.what === "entry" || b.what === "person" || b.what === "launch") && typeof b.id === "string" && typeof b.hidden === "boolean") { await hide(b.what, b.id, b.hidden); return yes({ ok: true }); }
    throw new Down("This request is not readable.", 400);
  } catch (e) { return explain(e); }
}
