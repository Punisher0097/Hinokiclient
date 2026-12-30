import { timingSafeEqual } from "node:crypto"; import { tidy } from "@/lib/board.ts"; import { explain, no, yes } from "@/lib/get.ts";
/** Once a day, called by Vercel with CRON_SECRET: deletes address hashes older than seven days and old tickets. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET ?? "", want = Buffer.from(`Bearer ${secret}`), got = Buffer.from(request.headers.get("authorization") ?? ""); if (secret.length < 16 || want.length !== got.length || !timingSafeEqual(want, got)) return no("Not allowed.", 401);
  try { await tidy(); return yes({ ok: true }); } catch (e) { return explain(e); }
}
