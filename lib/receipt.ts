// What a receipt is: one fixed line of text in a Solana memo, signed by the visitor's wallet.
// It records a check made in a browser. Solana stores the text and does not verify the proof.
// Pure functions, used by the page, the server and the tests.
export const NOTICE = "This receipt records a check made in a browser. Solana did not verify the proof.";
export const DEVNET = { chain: "solana:devnet", genesis: "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG" } as const;
/** The network of the receipts. Another one needs the owner's yes, a new label in lib/features.ts and new tests. */
export const NET = "devnet" as const;
/** The official memo program. It fails unless every account it is given has signed. https://github.com/solana-program/memo */
export const MEMO = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";
export const SYSTEM = "11111111111111111111111111111111", MAX_TX = 1232, START = "hinoki-receipt v1 | ";

/** `kind` counts like the verifier. `verifier` is the commit of its source. `changed` is the byte, counted from 0, in which one bit was changed for a test. */
export type Receipt = { kind: 0 | 1; proof: string; verdict: "valid" | "rejected"; verifier: string; changed: number | null };
export const TYPES = ["key-switch", "payment-2x2"] as const, MAX_BYTE = 256 * 1024 - 1;
const LINE = /^hinoki-receipt v1 \| (key-switch|payment-2x2) \| ([0-9a-f]{64}) \| (valid|rejected) \| ([0-9a-f]{40}) \| browser check(?: \| 1 bit changed, byte (0|[1-9][0-9]{0,5}))?$/;
export function parse(text: string): Receipt | null {
  const m = LINE.exec(text); if (!m || Number(m[5] ?? 0) > MAX_BYTE) return null;
  return { kind: TYPES.indexOf(m[1] as (typeof TYPES)[number]) as 0 | 1, proof: m[2], verdict: m[3] as Receipt["verdict"], verifier: m[4], changed: m[5] === undefined ? null : Number(m[5]) };
}
/** The text of a receipt. Throws on anything that would not read back as exactly the same receipt. */
export function write(r: Receipt): string {
  const text = `${START}${TYPES[r.kind]} | ${r.proof} | ${r.verdict} | ${r.verifier} | browser check${r.changed === null ? "" : ` | 1 bit changed, byte ${r.changed}`}`, back = parse(text);
  if (!back || (Object.keys(back) as (keyof Receipt)[]).some((k) => back[k] !== r[k])) throw new TypeError("Not a receipt"); return text;
}
/** From a finished check to a receipt. Without a real answer of the verifier there is none. */
export function fromCheck(c: { verdict: unknown; kind: number; sha256: string; changed: number | null }, verifier: string): Receipt | null {
  const verdict = c.verdict === "VALID" ? "valid" : c.verdict === "INVALID" ? "rejected" : null; if (!verdict) return null;
  const r = { kind: c.kind as 0 | 1, proof: c.sha256, verdict, verifier, changed: c.changed } satisfies Receipt; try { write(r); return r; } catch { return null; }
}

const ABC = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function base58(bytes: Uint8Array) {
  let n = 0n, out = ""; for (const b of bytes) n = n * 256n + BigInt(b);
  for (; n; n /= 58n) out = ABC[Number(n % 58n)] + out;
  for (const b of bytes) { if (b) break; out = "1" + out; } return out;
}
export function unbase58(text: string) {
  let n = 0n; const out: number[] = [];
  for (const c of text) { const i = ABC.indexOf(c); if (i < 0) throw new Error("Not base58"); n = n * 58n + BigInt(i); }
  for (; n; n /= 256n) out.unshift(Number(n % 256n));
  for (const c of text) { if (c !== "1") break; out.unshift(0); } return Uint8Array.from(out);
}
export const isKey = (text: unknown): text is string => { try { return typeof text === "string" && text.length <= 44 && unbase58(text).length === 32; } catch { return false; } };

const short = (n: number) => { const out: number[] = []; do { out.push((n & 127) | (n > 127 ? 128 : 0)); n >>= 7; } while (n); return out; };
/** The unsigned transaction: one memo, signed by the wallet that also pays the network fee. Nothing else. */
export function build(wallet: string, blockhash: string, memo: string) {
  const text = new TextEncoder().encode(memo), keys = [wallet, MEMO].map(unbase58);
  return Uint8Array.from([
    1, ...new Uint8Array(64),                                     // one empty signature, for the wallet
    1, 0, 1, keys.length, ...keys.flatMap((k) => [...k]), ...unbase58(blockhash),
    1, 1, 1, 0, ...short(text.length), ...text,                   // one instruction: the memo program, with the wallet as signer
  ]);
}

export type Message = { signature: string; signed: boolean; signers: number; keys: string[]; tables: string[]; instructions: { program: string; accounts: number[]; data: Uint8Array }[] };
/** Reads a transaction strictly. Throws on anything cut short or left over. */
export function open(tx: Uint8Array): Message {
  let at = 0; const take = (n: number) => { if (at + n > tx.length) throw new Error("Cut short"); return tx.slice(at, (at += n)); };
  const byte = () => take(1)[0], size = () => { let n = 0; for (let i = 0; i < 3; i++) { const b = byte(); n |= (b & 127) << (7 * i); if (b < 128) return n; } throw new Error("Bad length"); };
  const count = size(), signatures = Array.from({ length: count }, () => take(64)); if (!count) throw new Error("No signature");
  const v0 = tx[at] >= 128; if (v0 && byte() !== 128) throw new Error("Unknown version");
  const signers = byte(); take(2); if (signers !== count) throw new Error("Bad signers");
  const keys = Array.from({ length: size() }, () => base58(take(32))); take(32);
  const instructions = Array.from({ length: size() }, () => { const program = keys[byte()], accounts = [...take(size())], data = take(size()); if (!program) throw new Error("Bad program"); return { program, accounts, data }; });
  const tables: string[] = []; if (v0) for (let i = size(); i > 0; i--) tables.push([base58(take(32)), [...take(size())], [...take(size())]].join(" "));
  if (at !== tx.length) throw new Error("Bytes left over");
  return { signature: base58(signatures[0]), signed: signatures.every((s) => s.some(Boolean)), signers, keys, tables, instructions };
}
/** The one receipt in a transaction and the wallet that signed it, or null. A memo that names no signer does not count. */
export function find({ signers, keys, instructions }: Pick<Message, "signers" | "keys" | "instructions">): { wallet: string; receipt: Receipt } | null {
  const found = instructions.flatMap(({ program, accounts, data }) => {
    if (program !== MEMO || accounts.length !== 1 || accounts[0] >= signers) return [];
    try { const receipt = parse(new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(data)); return receipt ? [{ wallet: keys[accounts[0]], receipt }] : []; } catch { return []; }
  });
  return found.length === 1 ? found[0] : null;
}

export const isTx = (text: unknown): text is string => { try { return typeof text === "string" && text.length <= 88 && unbase58(text).length === 64; } catch { return false; } };
/** What somebody typed or pasted: a link to a transaction, its signature, or a wallet address. */
export function target(text: string): { tx: string } | { wallet: string } | null {
  if (text.length > 600) return null; const parts = text.split(/[^1-9A-HJ-NP-Za-km-z]+/), tx = parts.find(isTx); if (tx) return { tx };
  const wallet = isKey(text.trim()) ? text.trim() : /^https?:/.test(text.trim()) ? parts.find(isKey) : undefined; return wallet ? { wallet } : null;
}
export const seeTx = (signature: string) => `https://solscan.io/tx/${signature}?cluster=${NET}`;
