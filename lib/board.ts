// Server only. Who tested which byte. The server checks every byte again itself, and one signature counts once.
import { createHmac, createPublicKey, randomBytes, verify as edVerify } from "node:crypto";
import { cleanName, cut, DAILY, isBit, isByte, isRef, letter, pack, TOTAL, type Board, type Entry, type Row } from "./byte.ts";
import { db } from "./db.ts"; import { Down } from "./get.ts"; import { truth } from "./oracle.ts"; import { isKey, unbase58 } from "./receipt.ts"; import { rpc } from "./rpc.ts";
const TICKET_MS = 5 * 60_000, OLD_TX = 10, OLD_DAYS = 14, STAY = "7 days";
const pick = (n: number, from: string) => { let s = ""; while (s.length < n) for (const b of randomBytes(n * 2)) if (s.length < n && b < 256 - (256 % from.length)) s += from[b % from.length]; return s; };
const newId = () => pick(12, "abcdefghijkmnpqrstuvwxyz23456789"), newCode = () => pick(8, "ABCDEFGHJKLMNPQRSTUVWXYZ23456789");

/** The address of a visitor never touches the database. Only a salted hash does, for seven days. */
export function hashIp(request: Request) {
  const salt = process.env.BOARD_SALT ?? ""; if (salt.length < 16) throw new Down("The board is not open yet.");
  const ip = (request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0] ?? "local").trim(), home = ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip; // one IPv6 home has many addresses
  return `ip:${createHmac("sha256", salt).update(home).digest("hex").slice(0, 32)}`;
}
/** Counts first and looks afterwards, so that many requests in one moment are all seen. */
export async function brake(who: string, what: string, most: number, minutes: number) {
  const sql = await db(); await sql`insert into hits (who, what) values (${who}, ${what})`; const [{ n }] = await sql`select count(*)::int n from hits where who = ${who} and what = ${what} and at > now() - make_interval(mins => ${minutes})`;
  if (n > most) throw new Down("Too many requests. Please wait a little.", 429);
}
export async function tidy() { const sql = await db(); await sql`delete from hits where at < now() - ${STAY}::interval`; await sql`delete from tickets where until < now()`; await sql`delete from launches where live is null and at < now() - interval '3 days'`; }

export async function ticket(request: Request, b: Record<string, unknown>) {
  const ip = hashIp(request), { wallet, n, bit } = b, named = cleanName(b.name), ref = isRef(b.ref) ? b.ref : null;
  if (!isKey(wallet)) throw new Down("This is not a wallet address.", 400); if (!isByte(n) || !isBit(bit)) throw new Down(`Choose a byte from 1 to ${TOTAL.toLocaleString("en-US")} and a bit from 0 to 7.`, 400); if ("bad" in named) throw new Down(named.bad, 400);
  await brake(ip, "ticket", 20, 10); await brake(ip, "ticket day", 300, 1440); await brake(`w:${wallet}`, "ticket", 12, 10);
  const domain = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").slice(0, 100), nonce = randomBytes(16).toString("hex"), until = new Date(Date.now() + TICKET_MS).toISOString(), message = letter({ domain, wallet, name: named.name, n, bit, nonce, until }), sql = await db();
  await sql`insert into tickets ${sql({ nonce, wallet, name: named.name, n, bit, ref, message, until })}`; return { nonce, message };
}
const signedBy = (wallet: string, message: string, signature: Uint8Array) => { try { return signature.length === 64 && edVerify(null, Buffer.from(message, "utf8"), createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), unbase58(wallet)]), format: "der", type: "spki" }), signature); } catch { return false; } };
/** Old enough for a scout to count: some transactions, or some days. null = Solana did not answer, so we look again next time. */
async function seasoned(wallet: string): Promise<boolean | null> { try { const all = await rpc<{ blockTime: number | null }[]>("mainnet", "getSignaturesForAddress", [wallet, { limit: OLD_TX }]); return all.length >= OLD_TX || all.some((t) => !!t.blockTime && t.blockTime * 1000 < Date.now() - OLD_DAYS * 86_400_000); } catch { return null; } }

export async function save(request: Request, b: Record<string, unknown>) {
  const ip = hashIp(request); await brake(ip, "save", 30, 10); const sql = await db();
  if (typeof b.nonce !== "string" || typeof b.signature !== "string" || typeof b.accepted !== "boolean") throw new Down("This request is not readable.", 400);
  const [t] = await sql`delete from tickets where nonce = ${b.nonce} returning *`; if (!t) throw new Down("This signature was already used, or we never asked for it.", 409); // gone in the same step, so it can never be used twice
  if (new Date(t.until).getTime() < Date.now()) throw new Down("This signature came too late. Please sign again.", 410);
  if (!signedBy(t.wallet, t.message, new Uint8Array(Buffer.from(b.signature, "base64")))) throw new Down("The signature does not belong to this wallet and this text.", 401);
  const real = await truth(t.n, t.bit); if (real.accepted) await alarm(t.n, t.bit, b.accepted, true);
  if (real.accepted !== b.accepted) throw new Down(`Our own check says ${real.accepted ? "accepted" : "rejected"}. The result from your browser does not match, so nothing was saved.`, 422);
  const [known] = await sql`select seasoned from people where wallet = ${t.wallet}`, old = known?.seasoned === true ? true : await seasoned(t.wallet);
  const id = newId(), out = await sql.begin(async (q) => {
    await q`select pg_advisory_xact_lock(hashtext(${t.wallet}))`; // one entry after the other for each wallet
    const [me] = await q`select * from people where wallet = ${t.wallet}`; let code = me?.code as string | undefined;
    if (me) await q`update people set name = ${t.name}, seasoned = coalesce(${old}, seasoned) where wallet = ${t.wallet}`; // the scout was set with the first byte and stays
    else {
      const [scout] = t.ref ? await q`select wallet from people where code = ${t.ref} and wallet <> ${t.wallet} and not hidden` : [], near = scout ? (await q`select 1 from hits where who = ${ip} and what = ${`home:${scout.wallet}`} limit 1`).length > 0 : false;
      code = newCode(); await q`insert into people ${q({ wallet: t.wallet, name: t.name, code, referrer: scout?.wallet ?? null, counts: !!scout && !near, seasoned: old })}`;
    }
    const [taken] = await q`select 1 from entries where n = ${t.n} and owner`, [{ today }] = await q`select count(*)::int today from entries where wallet = ${t.wallet} and owner and at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'`;
    if (!taken && today >= DAILY) throw new Down(`You have lit ${DAILY} bytes today. That is the most for one day. Come back tomorrow.`, 429);
    const row = { id, n: t.n, bit: t.bit, old_value: real.from, new_value: real.to, accepted: real.accepted, ms: real.ms, wallet: t.wallet }, won = await q`insert into entries ${q({ ...row, owner: true })} on conflict (n) where owner do nothing returning id`;
    if (!won.length) await q`insert into entries ${q({ ...row, owner: false })}`; await q`insert into hits (who, what) values (${ip}, ${`home:${t.wallet}`})`; return { owner: won.length > 0, code: code! };
  });
  old0 = null; return { id, ...out, entry: await entry(id) };
}

const COLS = "e.id, e.n, e.bit, e.old_value, e.new_value, e.accepted, e.ms, e.owner, e.at, e.link, e.handle, e.wallet, coalesce(p.name, e.name) as name, p.code, (e.hidden or coalesce(p.hidden, false)) as hidden";
type Raw = Record<string, never> & { id: string; n: number; bit: number; old_value: number; new_value: number; accepted: boolean; ms: number; owner: boolean; at: Date; link: string | null; handle: string | null; wallet: string | null; name: string; code: string | null; hidden: boolean };
const show = (r: Raw): Entry => ({ id: r.id, n: r.n, bit: r.bit, from: r.old_value, to: r.new_value, accepted: r.accepted, ms: r.ms, name: r.name, who: r.wallet ? cut(r.wallet) : "via X", via: r.link, owner: r.owner, at: new Date(r.at).toISOString(), ref: r.code });
export async function entry(id: string): Promise<Entry | null> { const sql = await db(), [r] = await sql<Raw[]>`select ${sql.unsafe(COLS)} from entries e left join people p using (wallet) where e.id = ${id}`; return r && !r.hidden ? show(r) : null; }
/** Who lit this byte. A hidden entry keeps the byte lit but shows no name. */
export async function owner(n: number): Promise<Entry | "hidden" | null> { const sql = await db(), [r] = await sql<Raw[]>`select ${sql.unsafe(COLS)} from entries e left join people p using (wallet) where e.n = ${n} and e.owner`; return r ? r.hidden ? "hidden" : show(r) : null; }
export async function mine(wallet: string) { const sql = await db(), [r] = await sql`select p.name, p.code, (select count(*)::int from entries where wallet = p.wallet and owner) bytes, (select count(*)::int from people f where f.referrer = p.wallet and f.counts and f.seasoned and not f.hidden and p.seasoned) scouted from people p where wallet = ${wallet}`; return r ? { name: r.name as string, code: r.code as string, bytes: r.bytes as number, scouted: r.scouted as number } : null; }

/** `days` = only this many last days, for the weekly picture. */
export async function tops(most: number, days?: number): Promise<{ bytes: Row[]; scouts: Row[]; tested: number }> {
  const sql = await db(), since = days ? new Date(Date.now() - days * 86_400_000) : new Date(0), [b, s, [t]] = await Promise.all([
    sql`select max(coalesce(p.name, e.name)) as name, e.wallet, e.handle, count(*)::int count from entries e left join people p using (wallet) where e.owner and not e.hidden and not coalesce(p.hidden, false) and e.at >= ${since} group by e.wallet, e.handle order by count desc, min(e.at) limit ${most}`,
    sql`select s.name, s.wallet, count(*)::int count from people f join people s on s.wallet = f.referrer where f.counts and f.seasoned and s.seasoned and not f.hidden and not s.hidden and f.at >= ${since} group by s.wallet, s.name order by count desc, min(f.at) limit ${most}`,
    sql`select count(*)::int n from entries where owner`]);
  const row = (r: Top): Row => ({ name: r.name, who: r.wallet ? cut(r.wallet) : "via X", count: r.count }); return { bytes: b.map((r) => row(r as Top)), scouts: s.map((r) => row(r as Top)), tested: t.n };
}
type Top = { name: string; wallet: string | null; count: number };
let old0: { at: number; board: Board } | null = null;
export async function board(): Promise<Board> {
  if (old0 && Date.now() - old0.at < 3000) return old0.board; const sql = await db();
  const [t, lit, latest] = await Promise.all([tops(20), sql`select n from entries where owner`, sql<Raw[]>`select ${sql.unsafe(COLS)} from entries e left join people p using (wallet) where not e.hidden and not coalesce(p.hidden, false) order by e.at desc limit 20`]);
  const b: Board = { open: true, ...t, lit: Buffer.from(pack(lit.map((r) => r.n as number))).toString("base64"), latest: latest.map(show) }; old0 = { at: Date.now(), board: b }; return b;
}
export const forgetBoard = () => { old0 = null; };

/** A changed proof that the verifier accepted would be real news. It is stored, shown to the owner and sent to the alert address, never hidden. */
export async function alarm(n: number, bit: number, browser: boolean, server: boolean | null) {
  console.error("ALARM accepted change", JSON.stringify({ n, bit, browser, server })); let fresh = true;
  try { const sql = await db(); fresh = (await sql`insert into alarms ${sql({ n, bit, browser, server })} on conflict (n, bit) do nothing returning id`).length > 0; } catch { /* the log and the message still say it */ }
  const to = process.env.ALERT_WEBHOOK_URL, text = `Hinoki Terminal: a changed proof was accepted. Byte ${n}, bit ${bit}. Browser: ${browser ? "accepted" : "rejected"}. Our server: ${server === null ? "could not check" : server ? "accepted" : "rejected"}.`;
  if (fresh && to) await fetch(to, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ content: text, text }), signal: AbortSignal.timeout(5000) }).catch(() => console.error("alert was not delivered"));
}
/** A browser says that a change was accepted. Our server checks it at once. A claim that our server does not confirm is kept too, but only the first fifty. */
export async function report(b: Record<string, unknown>) {
  if (!isByte(b.n) || !isBit(b.bit)) throw new Down("This request is not readable.", 400); const server = await truth(b.n, b.bit).then((r) => r.accepted, () => null);
  if (server === false) { const sql = await db(); if ((await sql`select count(*)::int n from alarms where not server`)[0].n >= 50) return { server }; }
  await alarm(b.n, b.bit, true, server); return { server };
}
/** An entry from a reply on X, written by the operator. The server checks the byte like every other. */
export async function addReply(b: Record<string, unknown>) {
  const named = cleanName(b.name), m = /^https:\/\/(?:x|twitter)\.com\/(\w{1,15})\/status\/(\d{5,25})$/.exec(String(b.link ?? "").split("?")[0]), bit = b.bit === null || b.bit === undefined ? randomBytes(1)[0] & 7 : b.bit;
  if ("bad" in named) throw new Down(named.bad, 400); if (!m) throw new Down("Use the link to the reply: https://x.com/name/status/123", 400); if (!isByte(b.n) || !isBit(bit)) throw new Down(`Choose a byte from 1 to ${TOTAL.toLocaleString("en-US")}.`, 400);
  const real = await truth(b.n, bit); if (real.accepted) await alarm(b.n, bit, true, true); const sql = await db(), id = newId(), link = `https://x.com/${m[1]}/status/${m[2]}`, row = { id, n: b.n, bit, old_value: real.from, new_value: real.to, accepted: real.accepted, ms: real.ms, name: named.name, handle: m[1].toLowerCase(), link };
  if ((await sql`select 1 from entries where link = ${link} and n = ${b.n}`).length) throw new Down("This reply is already on the board.", 409);
  const won = await sql`insert into entries ${sql({ ...row, owner: true })} on conflict (n) where owner do nothing returning id`; if (!won.length) await sql`insert into entries ${sql({ ...row, owner: false })}`; old0 = null; return { id, owner: won.length > 0 };
}
export async function hide(what: "entry" | "person" | "launch", id: string, hidden: boolean) { const sql = await db(); const r = what === "entry" ? await sql`update entries set hidden = ${hidden} where id = ${id} returning 1` : what === "person" ? await sql`update people set hidden = ${hidden} where wallet = ${id} returning 1` : await sql`update launches set hidden = ${hidden} where mint = ${id} returning 1`; old0 = null; if (!r.length) throw new Down("Not found.", 404); }
export async function all(most: number) { const sql = await db(); return sql<(Raw & { person_hidden: boolean; referrer: string | null; row_hidden: boolean })[]>`select ${sql.unsafe(COLS)}, e.hidden as row_hidden, coalesce(p.hidden, false) as person_hidden, p.referrer from entries e left join people p using (wallet) order by e.at desc limit ${most}`; }
export async function alarms() { const sql = await db(); return sql`select n, bit, browser, server, at from alarms order by at desc limit 50`; }
