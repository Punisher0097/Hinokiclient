// Server only. The operator's page has one password, kept in ADMIN_PASSWORD. The browser gets a signed cookie for eight hours, never the password back.
import { createHmac, timingSafeEqual } from "node:crypto"; import { hashIp, brake } from "./board.ts"; import { Down } from "./get.ts";
const NAME = "__Host-hinoki-admin", HOURS = 8, secret = () => { const p = process.env.ADMIN_PASSWORD ?? ""; if (p.length < 16) throw new Down("The admin page is switched off.", 404); return p; };
const same = (a: string, b: string) => { const k = (s: string) => createHmac("sha256", "compare").update(s).digest(); return timingSafeEqual(k(a), k(b)); }, seal = (until: number) => createHmac("sha256", `hinoki admin ${secret()}`).update(String(until)).digest("hex");
export const adminOn = () => (process.env.ADMIN_PASSWORD ?? "").length >= 16;
export function isAdmin(cookies: string | null) { try { const v = new RegExp(`(?:^|; )${NAME}=(\\d+)\\.([0-9a-f]{64})(?:;|$)`).exec(cookies ?? ""); return !!v && Number(v[1]) > Date.now() && same(v[2], seal(Number(v[1]))); } catch { return false; } }
export function mustBeAdmin(request: Request) { secret(); if (!isAdmin(request.headers.get("cookie"))) throw new Down("Please sign in.", 401); }
export async function enter(request: Request, password: unknown) {
  const p = secret(); await brake(hashIp(request), "admin", 5, 15); if (typeof password !== "string" || !same(password, p)) throw new Down("Wrong password.", 401);
  const until = Date.now() + HOURS * 3_600_000; return `${NAME}=${until}.${seal(until)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${HOURS * 3600}`;
}
export const leave = `${NAME}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
