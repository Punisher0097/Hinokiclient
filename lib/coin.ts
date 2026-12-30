// A new coin: limits and checks. The page uses them first, the server uses them again.
/** The programs a launch or a claim may call: pump.fun's curve, its pools and its fee program, and Solana's lookup tables. */
export const PUMP = ["6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P", "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA", "pfeeUxB6jkeY1Hxd7CsFCAjcbHA9rWtchMGdZ6VojVZ", "AddressLookupTab1e1111111111111111111111111"];
export const LIMITS = { name: 32, symbol: 10, description: 500, link: 200, imageBytes: 4 * 1024 * 1024 };
export type Form = { name: string; symbol: string; description: string; twitter: string; telegram: string; website: string };
export const EMPTY: Form = { name: "", symbol: "", description: "", twitter: "", telegram: "", website: "" };
export type Pair = "ZECSOL" | "SOL"; export const isPair = (x: unknown): x is Pair => x === "ZECSOL" || x === "SOL";
export const MOST = { ZECSOL: 50_000_000n, SOL: 5_000_000_000n } as const; // the largest first buy: 0.5 ZEC or 5 SOL
export type Step = { kind: "create" | "buy" | "claim" | "table"; tx: string; last: number; sol: string; got: string | null; pair: Pair; joined: boolean; table?: string };
export type Gate = { open: boolean; reason: string | null };
export const clean = (v: unknown, max: number) => String(v ?? "").normalize("NFC").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, " ").trim().slice(0, max);
export const isUri = (x: unknown): x is string => typeof x === "string" && /^https:\/\/gateway\.pinata\.cloud\/ipfs\/[A-Za-z0-9]{40,80}$/.test(x);

const SCAM = /\b(airdrop|claim\s*now|free\s*(sol|zec)|giveaway|drainer|walletconnect|validate\s*wallet|seed\s*phrase|private\s*key|double\s*your)\b/i;
const SHORT = new Set(["bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "cutt.ly", "rb.gy", "shorturl.at", "ow.ly", "rebrand.ly"]);
const host = (v: string, ok: (h: string) => boolean) => { try { const u = new URL(v); return u.protocol === "https:" && !u.username && !SHORT.has(u.hostname) && ok(u.hostname.replace(/^www\./, "")); } catch { return false; } };
/** One message per field, or nothing. */
export function problems(f: Form): Partial<Record<keyof Form, string>> {
  const p: Partial<Record<keyof Form, string>> = {}, bytes = (s: string) => new TextEncoder().encode(s).length;
  if (!f.name) p.name = "Give the coin a name."; else if (bytes(f.name) > LIMITS.name) p.name = `Too long. ${LIMITS.name} characters at most, emoji count as four.`;
  if (!f.symbol) p.symbol = "Give the coin a ticker."; else if (bytes(f.symbol) > LIMITS.symbol) p.symbol = `Too long. ${LIMITS.symbol} characters at most.`; else if (/[\s$]/.test(f.symbol)) p.symbol = "No spaces and no $.";
  if (f.twitter && !host(f.twitter, (h) => h === "x.com" || h === "twitter.com")) p.twitter = "Use a full link, like https://x.com/name.";
  if (f.telegram && !host(f.telegram, (h) => h === "t.me")) p.telegram = "Use a full link, like https://t.me/name.";
  if (f.website && !host(f.website, (h) => h.includes("."))) p.website = "Use a full link that starts with https://.";
  for (const k of ["name", "symbol", "description", "website"] as const) if (!p[k] && (SCAM.test(f[k].replace(/[-_+./=&?]/g, " ")) || /[<>]/.test(f[k]))) p[k] = "This contains words or signs that are often used in scams.";
  return p;
}
/** Reads the first bytes. The file name and the browser's type can lie. */
export function imageType(b: Uint8Array): "png" | "jpeg" | "gif" | "webp" | null {
  const s = (a: number, z: number) => String.fromCharCode(...b.slice(a, z));
  if (b[0] === 0x89 && s(1, 4) === "PNG") return "png"; if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg"; if (s(0, 4) === "GIF8") return "gif"; if (s(0, 4) === "RIFF" && s(8, 12) === "WEBP") return "webp"; return null;
}
