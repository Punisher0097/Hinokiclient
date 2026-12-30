// Zcash Twin: a public note on Zcash that names a coin on Solana. The format is the one that ZRC-20 inscriptions use, plus the field "sol".
// Two things are missing in the usual format, and we add them: the note names the coin's address, and the script locks the text, so that nobody can swap it on the way.
// This file only reads. Notes are made by scripts/twin.mjs, on the Zcash testnet.
import { ripemd160 } from "@noble/hashes/legacy.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { createBase58check } from "@scure/base";
import { isKey } from "./receipt.ts";
export type Note = { tick: string; max: string; lim: string; sol: string };
export type Twin = { note: Note; by: string; locked: boolean };
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join(""), text = (b: Uint8Array) => new TextDecoder("utf-8", { fatal: true }).decode(b);
export const noteText = (n: Note) => JSON.stringify({ p: "zrc-20", op: "deploy", tick: n.tick, max: n.max, lim: n.lim, sol: n.sol });
export const isNote = (n: Partial<Note> | null | undefined): n is Note => !!n && /^[A-Z0-9]{1,10}$/.test(n.tick ?? "") && /^[1-9]\d{0,18}$/.test(n.max ?? "") && /^[1-9]\d{0,18}$/.test(n.lim ?? "") && BigInt(n.lim!) <= BigInt(n.max!) && isKey(n.sol);
/** Splits a script into what it pushes. Numbers stand for commands. null = damaged. */
export function pushes(s: Uint8Array): (Uint8Array | number)[] | null {
  const out: (Uint8Array | number)[] = []; for (let at = 0; at < s.length;) { const c = s[at++]; let n = c; if (c === 0 || c > 78) { out.push(c); continue; } if (c === 76) n = s[at++]; else if (c === 77) { n = s[at] | (s[at + 1] << 8); at += 2; } else if (c === 78) return null; if (!(n >= 0) || at + n > s.length) return null; out.push(s.subarray(at, (at += n))); } return out;
}
/** Reads the note out of the first input of a transaction. null = this is not a Twin. */
export function readTwin(script: Uint8Array, net: "main" | "test"): Twin | null {
  const p = pushes(script); if (!p || p.length !== 7 || p.some((x, i) => (i === 1 || i === 3) !== (typeof x === "number")) || p[1] !== 81 || p[3] !== 0) return null; const [ord, , mime, , body, , redeem] = p as Uint8Array[];
  let note: Note; try { if (text(ord) !== "ord" || text(mime) !== "application/json") return null; const j = JSON.parse(text(body)); if (j.p !== "zrc-20" || j.op !== "deploy") return null; note = { tick: j.tick, max: j.max, lim: j.lim, sol: j.sol }; } catch { return null; } if (!isNote(note)) return null;
  const r = pushes(redeem), key = r?.[0]; if (!(key instanceof Uint8Array) || key.length !== 33 || r![1] !== 0xad) return null;
  const locked = r!.length === 10 && r![2] === 0xa8 && r![3] instanceof Uint8Array && hex(r![3]) === hex(sha256(body)) && r![4] === 0x88 && r!.slice(5, 9).every((x) => x === 0x75) && r![9] === 0x51; // sha256, the hash of this text, must be equal
  return { note, by: createBase58check(sha256).encode(new Uint8Array([...(net === "main" ? [0x1c, 0xb8] : [0x1d, 0x25]), ...ripemd160(sha256(key))])), locked };
}
