import { mustBeAdmin } from "@/lib/admin.ts"; import { all } from "@/lib/board.ts"; import { explain } from "@/lib/get.ts";
/** A cell that starts like a formula gets a quote in front, so that a spreadsheet never runs it. */
const cell = (x: unknown) => { const s = x === null || x === undefined ? "" : x instanceof Date ? x.toISOString() : String(x); return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
export async function GET(request: Request) {
  try {
    mustBeAdmin(request); const rows = await all(100_000), head = ["id", "byte", "bit", "old_hex", "new_hex", "accepted", "ms", "first", "name", "wallet", "via_x", "referrer", "entry_hidden", "person_hidden", "at"];
    const body = [head, ...rows.map((r) => [r.id, r.n, r.bit, r.old_value.toString(16).padStart(2, "0"), r.new_value.toString(16).padStart(2, "0"), r.accepted, r.ms, r.owner, r.name, r.wallet, r.link, r.referrer, r.row_hidden, r.person_hidden, r.at])].map((r) => r.map(cell).join(",")).join("\r\n");
    return new Response(`\ufeff${body}\r\n`, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": "attachment; filename=hinoki-byte-board.csv", "cache-control": "no-store" } });
  } catch (e) { return explain(e); }
}
