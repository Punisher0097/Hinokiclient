// Reads a Zcash address completely on the device. Formats: ZIP 316 (unified, revisions 0 and 2), ZIP 320 (tex), ZIP 173 and the protocol specification.
// The hashes come from @noble/hashes, base58 and bech32 from @scure/base. Nothing here creates or needs a key.
import { blake2b } from "@noble/hashes/blake2.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bech32, bech32m, createBase58check } from "@scure/base";

export type Kind = "p2pkh" | "p2sh" | "sapling" | "orchard" | "pq" | "unknown";
export type Receiver = { kind: Kind; typecode: number; bytes: number };
export type Type = "t1" | "t3" | "tex" | "zs" | "zc" | "u1" | "zu1" | "tu1";
export type Address = { ok: true; text: string; type: Type; network: "main" | "test"; receivers: Receiver[]; expires: { height?: number; time?: number } };
export type Refusal = { ok: false; error: string; secret?: boolean };

const utf8 = (s: string) => new TextEncoder().encode(s), check58 = createBase58check(sha256);
const xor = (a: Uint8Array, b: Uint8Array) => a.map((x, i) => x ^ b[i]);

// F4Jumble, ZIP 316: an unkeyed four-round Feistel construction. We only need the way back.
const person = (name: string, a: number, b: number) => { const p = new Uint8Array(16); p.set(utf8(name)); p.set([a, b & 255, b >> 8], 13); return p; };
const H = (i: number, u: Uint8Array, len: number) => blake2b(u, { dkLen: len, personalization: person("UA_F4Jumble_H", i, 0) });
const G = (i: number, u: Uint8Array, len: number) => { const out = new Uint8Array(len); for (let j = 0; j * 64 < len; j++) out.set(blake2b(u, { dkLen: 64, personalization: person("UA_F4Jumble_G", i, j) }).subarray(0, len - j * 64), j * 64); return out; };
export function unjumble(m: Uint8Array) {
  if (m.length < 48 || m.length > 4096) throw new Error("Bad length");
  const l = Math.min(64, m.length >> 1), c = m.slice(0, l), d = m.slice(l), y = xor(c, H(1, d, l)), x = xor(d, G(1, y, d.length)), a = xor(y, H(0, x, l)), b = xor(x, G(0, a, d.length)), out = new Uint8Array(m.length);
  out.set(a); out.set(b, l); return out;
}

const RECEIVERS: Record<number, { kind: Kind; bytes: number }> = { 0: { kind: "p2pkh", bytes: 20 }, 1: { kind: "p2sh", bytes: 20 }, 2: { kind: "sapling", bytes: 43 }, 3: { kind: "orchard", bytes: 43 }, 4: { kind: "pq", bytes: 33 } };
const HRP: Record<string, [Type, "main" | "test"]> = { u: ["u1", "main"], utest: ["u1", "test"], zu: ["zu1", "main"], zutest: ["zu1", "test"], tu: ["tu1", "main"], tutest: ["tu1", "test"] };

function unified(text: string, hrp: string): Address {
  const [type, network] = HRP[hrp], { prefix, words } = bech32m.decode(text as `${string}1${string}`, 8192); if (prefix !== hrp) throw new Error("Other prefix");
  const raw = unjumble(bech32m.fromWords(words)), body = raw.subarray(0, raw.length - 16), pad = new Uint8Array(16); pad.set(utf8(hrp));
  if (raw.subarray(-16).some((b, i) => b !== pad[i])) throw new Error("Bad padding");
  let at = 0; const size = () => { const b = body[at++]; if (b === undefined) throw new Error("Cut short"); if (b < 253) return b; if (b > 253) throw new Error("Too long"); const n = body[at] | (body[at + 1] << 8); at += 2; if (!(n >= 253)) throw new Error("Not the shortest form"); return n; };
  const receivers: Receiver[] = [], expires: Address["expires"] = {}; let last = -1;
  while (at < body.length) {
    const typecode = size(), n = size(), data = body.subarray(at, (at += n)); if (at > body.length || typecode <= last) throw new Error("Bad order"); last = typecode;
    const known = RECEIVERS[typecode], view = new DataView(data.buffer, data.byteOffset, n);
    if (known) { if (known.bytes !== n || (typecode === 4 && type === "u1")) throw new Error("Bad receiver"); receivers.push({ kind: known.kind, typecode, bytes: n }); }
    else if (typecode === 0xe0 && type !== "u1") { if (n !== 4) throw new Error("Bad expiry"); expires.height = view.getUint32(0, true); }
    else if (typecode === 0xe1 && type !== "u1") { if (n !== 8) throw new Error("Bad expiry"); expires.time = Number(view.getBigUint64(0, true)); }
    else if (typecode >= 0xe0 && typecode <= 0xfc) throw new Error("Must be understood"); // ZIP 316: refuse the whole address
    else if (typecode < 0xc0) receivers.push({ kind: "unknown", typecode, bytes: n });
  }
  const has = (k: Kind) => receivers.some((r) => r.kind === k);
  if (!receivers.length || (has("p2pkh") && has("p2sh"))) throw new Error("Bad set");
  if (type === "u1" && receivers.every((r) => r.kind === "p2pkh" || r.kind === "p2sh")) throw new Error("No shielded part");
  if (type === "zu1" && (has("p2pkh") || has("p2sh") || has("pq"))) throw new Error("A public part in a shielded address");
  if (has("pq") && (has("p2pkh") || has("p2sh") || has("sapling"))) throw new Error("Bad mix");
  return { ok: true, text, type, network, receivers, expires };
}

const BASE58: Record<string, [Type, "main" | "test", Kind]> = { "7352": ["t1", "main", "p2pkh"], "7357": ["t3", "main", "p2sh"], "7461": ["t1", "test", "p2pkh"], "7354": ["t3", "test", "p2sh"] };
/** Things that must never be typed into a website. The page empties the field at once. */
export function isSecret(input: string) {
  const s = input.trim(), words = s.toLowerCase().split(/\s+/);
  return /^(secret-extended-key|secret-spending-key|secret-orchard|zxviews|zivks|uview|uivk|uvf|uvi|usk|zprv|xprv|xpub|prv)/i.test(s) || (words.length >= 11 && words.every((w) => /^[a-z]{3,8}$/.test(w)))
    || (/^[5KL9c][1-9A-HJ-NP-Za-km-z]{50,51}$/.test(s) && wif(s)) || /^[0-9a-f]{64}$/i.test(s) || /^SK[1-9A-HJ-NP-Za-km-z]{48,54}$/.test(s) || (/^[1-9A-HJ-NP-Za-km-z]{86,88}$/.test(s));
}
const wif = (s: string) => { try { const b = check58.decode(s); return (b.length === 33 || b.length === 34) && (b[0] === 0x80 || b[0] === 0xef); } catch { return false; } };

export function readAddress(input: string): Address | Refusal {
  const text = input.trim(), low = text.toLowerCase();
  if (!text) return { ok: false, error: "Paste a Zcash address." };
  if (isSecret(text)) return { ok: false, secret: true, error: "That looks like a secret or a viewing key. We removed it. Never type one into a website." };
  if (text.length > 2000 || /\s/.test(text)) return { ok: false, error: "This is not one Zcash address." };
  const broken: Refusal = { ok: false, error: "The address is damaged. A letter is wrong or missing." };
  try {
    const one = low.lastIndexOf("1"), hrp = one > 0 ? low.slice(0, one) : "";
    if (HRP[hrp] && (text === low || text === text.toUpperCase())) return unified(low, hrp);
    if (hrp === "zs" || hrp === "ztestsapling") { const { words } = bech32.decode(low as `${string}1${string}`, 200); if (bech32.fromWords(words).length !== 43) return broken; return { ok: true, text: low, type: "zs", network: hrp === "zs" ? "main" : "test", receivers: [{ kind: "sapling", typecode: 2, bytes: 43 }], expires: {} }; }
    if (hrp === "tex" || hrp === "textest") { const { words } = bech32m.decode(low as `${string}1${string}`, 200); if (bech32m.fromWords(words).length !== 20) return broken; return { ok: true, text: low, type: "tex", network: hrp === "tex" ? "main" : "test", receivers: [{ kind: "p2pkh", typecode: 0, bytes: 20 }], expires: {} }; }
    if (/^(t|zc|zt)/.test(text)) {
      const b = check58.decode(text), hit = BASE58[String(b[0] * 256 + b[1])];
      if (hit && b.length === 22) return { ok: true, text, type: hit[0], network: hit[1], receivers: [{ kind: hit[2], typecode: hit[2] === "p2sh" ? 1 : 0, bytes: 20 }], expires: {} };
      if (b.length === 66 && b[0] === 0x16) return { ok: true, text, type: "zc", network: b[1] === 0x9a ? "main" : "test", receivers: [], expires: {} };
    }
  } catch { return broken; }
  if (/^(0x[0-9a-f]{40}|bc1|[13][1-9A-HJ-NP-Za-km-z]{25,34}$|[1-9A-HJ-NP-Za-km-z]{43,44}$)/i.test(text)) return { ok: false, error: "This is an address of another chain, not a Zcash address." };
  return /^(u|zu|tu|zs|t|tex)1?/i.test(text) ? broken : { ok: false, error: "This is not a Zcash address." };
}

export const has = (a: Address, k: Kind) => a.receivers.some((r) => r.kind === k);
/** What the swap route pays, tried with test quotes on 30 December 2026. Returns the reason if we do not accept an address. */
export function whyNotSwap(a: Address): string | null {
  if (a.network === "test") return "This is a testnet address. Real ZEC sent there would be lost.";
  if (a.type === "zs") return "Addresses that start with zs cannot be used. The Sapling pool takes no new funds since NU8. Ask your wallet for a unified address that starts with u1.";
  if (a.type === "zc") return "This is a very old Sprout address. It cannot receive payments any more.";
  if (a.type === "t1" || a.type === "t3") return null;
  if (a.type === "tex") return "The swap route does not pay tex addresses. Use a t1, t3 or u1 address.";
  if (a.type !== "u1") return `The swap route does not know the new ${a.type} format yet. Use a t1, t3 or u1 address.`;
  return has(a, "orchard") ? null : "This unified address has no Orchard part, so the swap route could not pay it in a shielded way. Ask your wallet for a new address.";
}
