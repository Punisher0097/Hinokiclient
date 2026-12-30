// Pick your byte: the numbers, names and texts that the page and the server share. Bytes count from 1 for people and from 0 in the file.
export const TOTAL = 55_350, TEST = "key-switch-vector0", DAILY = 25, RULE = "For fun. No prize, no payout, no token reward.";
export const isByte = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= TOTAL;
export const isBit = (b: unknown): b is number => typeof b === "number" && Number.isInteger(b) && b >= 0 && b <= 7;
export const hex = (n: number) => n.toString(16).padStart(2, "0"), num = (n: number) => n.toLocaleString("en-US");
/** A measured time, as it was measured. The verifier often stops within the first microseconds. */
export const took = (ms: number) => ms < 1 ? "under 1 ms" : ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`;
export const isRef = (s: unknown): s is string => typeof s === "string" && /^[A-HJ-NP-Z2-9]{8}$/.test(s);
/** A result without a name: byte and bit are its address, so it needs no database. */
export function pair(id: string) { const m = /^([1-9]\d{0,4})-([0-7])$/.exec(id), n = Number(m?.[1]), bit = Number(m?.[2]); return m && isByte(n) ? { n, bit } : null; }
export const cut = (s: string, n = 4) => s.length > 2 * n + 3 ? `${s.slice(0, n)}…${s.slice(-n)}` : s;
export const isId = (s: string) => /^[a-z2-9]{12}$/.test(s);

const BLOCKED = ["admin", "moderator", "official", "support", "hinoki", "zakura", "zcash", "ecc", "phantom", "solflare", "fuck", "shit", "cunt", "nigg", "fagg", "hitler", "nazi", "rape", "kike", "retard", "porn", "http", "www"], WHOLE = new Set(["ecc", "rape"]);
/** Latin letters only, so that nobody can copy a name with look-alike letters from another alphabet. */
export function cleanName(x: unknown): { name: string } | { bad: string } {
  const name = typeof x === "string" ? x.normalize("NFKC").trim().replace(/ +/g, " ") : "", size = [...name].length;
  if (size < 2 || size > 20) return { bad: "Use 2 to 20 characters." };
  if (name.includes("@")) return { bad: "Please choose a name, not an X handle. We cannot check who owns a handle." };
  if (!/^[\p{Script=Latin}\d][\p{Script=Latin}\d ._-]*$/u.test(name)) return { bad: "Use Latin letters, numbers, spaces, dots, dashes and underscores." };
  const flat = name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[013457$]/g, (c) => ({ 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", $: "s" })[c]!).replace(/[^a-z]/g, "");
  if (BLOCKED.some((w) => WHOLE.has(w) ? flat === w : flat.includes(w))) return { bad: "This name is not allowed here. Please choose another one." };
  return { name };
}
export type Ask = { domain: string; wallet: string; name: string; n: number; bit: number; nonce: string; until: string };
/** The text that the wallet shows and signs. */
export const letter = (a: Ask) => `Hinoki Terminal: put my name on the byte board.

Domain: ${a.domain}
Wallet: ${a.wallet}
Name: ${a.name}
Byte: ${a.n} of ${TOTAL}
Bit: ${a.bit}
Nonce: ${a.nonce}
Valid until: ${a.until}

This is only a text. It sends no transaction and costs nothing.`;
export const post = (n: number, accepted: boolean) => accepted ? `I flipped one bit in byte ${n} of a real Hinoki proof, and the verifier still said yes. That should not happen. Please check it yourself:` : `I flipped one bit in byte ${n} of a real Hinoki proof. The verifier said no. Pick yours:`;
export const onX = (text: string, url: string) => `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;

/** Which bytes are lit: one bit per byte, so the whole map is 7 KB. */
export const pack = (list: number[]) => { const b = new Uint8Array(Math.ceil(TOTAL / 8)); for (const n of list) b[(n - 1) >> 3] |= 1 << ((n - 1) & 7); return b; };
export const isLit = (b: Uint8Array | null, n: number) => !!b && !!(b[(n - 1) >> 3] & (1 << ((n - 1) & 7)));

export type Entry = { id: string; n: number; bit: number; from: number; to: number; accepted: boolean; ms: number; name: string; who: string; via: string | null; owner: boolean; at: string; ref: string | null };
export type Row = { name: string; who: string; count: number };
export type Board = { open: true; tested: number; lit: string; bytes: Row[]; scouts: Row[]; latest: Entry[] } | { open: false; why: string };
