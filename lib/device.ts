// What this site remembers on the device, and nothing else: which addresses were used before (as salted hashes) and which swaps were started.
import { readAddress } from "./address.ts";
const USED = "hinoki.used", SWAPS = "hinoki.swaps";
type Used = { salt: string; seen: string[] }; export type Past = { deposit: string; text: string; at: number };
const get = <T>(key: string, other: T): T => { try { return JSON.parse(localStorage.getItem(key) ?? "") ?? other; } catch { return other; } }, put = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private window: nothing is remembered */ } };
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
const normal = (address: string) => { const a = readAddress(address); return a.ok ? a.text : address.trim(); };
export async function print(salt: string, address: string) { return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt} ${normal(address)}`)))); }
export async function wasUsed(address: string) { const u = get<Used | null>(USED, null); return !!u?.seen?.length && u.seen.includes(await print(u.salt, address)); }
export async function markUsed(address: string) { const u = get<Used | null>(USED, null) ?? { salt: hex(crypto.getRandomValues(new Uint8Array(16))), seen: [] }, h = await print(u.salt, address); if (!u.seen.includes(h)) put(USED, { salt: u.salt, seen: [...u.seen, h].slice(-200) }); }
export const past = (): Past[] => { const p = get<Past[]>(SWAPS, []); return Array.isArray(p) ? p.filter((x) => typeof x?.deposit === "string" && typeof x.text === "string") : []; };
export const keep = (p: Past) => put(SWAPS, [p, ...past().filter((x) => x.deposit !== p.deposit)].slice(0, 20));
export const usedCount = () => get<Used | null>(USED, null)?.seen?.length ?? 0;
export function clearAll() { for (const k of [USED, SWAPS]) try { localStorage.removeItem(k); } catch { /* private window */ } }
export type Coin = { mint: string; name: string; symbol: string; pair: string; wallet: string }; const COINS = "hinoki.coins";
export const coins = (): Coin[] => { const c = get<Coin[]>(COINS, []); return Array.isArray(c) ? c.filter((x) => typeof x?.mint === "string" && typeof x.symbol === "string") : []; };
export function keepCoin(c: Coin) { put(COINS, [c, ...coins().filter((x) => x.mint !== c.mint)].slice(0, 20)); dispatchEvent(new Event(COINS)); }
export const watchCoins = (f: () => void) => { addEventListener(COINS, f); return () => removeEventListener(COINS, f); };
const SAVED = "hinoki.saved";
/** Coins with a star. Kept only in this browser. */
export const saved = (): string[] => { const s = get<string[]>(SAVED, []); return Array.isArray(s) ? s.filter((x) => typeof x === "string") : []; };
export const star = (mint: string) => { const s = saved(), next = s.includes(mint) ? s.filter((x) => x !== mint) : [mint, ...s].slice(0, 100); put(SAVED, next); return next; };
export type Kept = { hash: string; text: string; at: number }; const OFFERS = "hinoki.offers";
export const offers = (): Kept[] => { const o = get<Kept[]>(OFFERS, []); return Array.isArray(o) ? o.filter((x) => typeof x?.hash === "string" && x.hash.startsWith("#offer=") && typeof x.text === "string") : []; };
export const keepOffer = (o: Kept) => put(OFFERS, [o, ...offers().filter((x) => x.hash !== o.hash)].slice(0, 30));
