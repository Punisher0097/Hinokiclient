import { board } from "@/lib/board.ts"; import { hasDb } from "@/lib/db.ts"; import { explain, yes } from "@/lib/get.ts"; import { slowDown, tooMany } from "@/lib/limit.ts";
export const maxDuration = 30;
/** The whole board. Every visitor gets the same answer, so it may be a few seconds old. */
export async function GET(request: Request) {
  if (tooMany(request, "board", 120)) return slowDown();
  if (!hasDb() || !process.env.BOARD_SALT) return yes({ open: false, why: "The board is not open yet. You can already test every byte." });
  try { return yes(await board(), "public, max-age=0, s-maxage=4, stale-while-revalidate=20"); } catch (e) { return explain(e); }
}
