// What a receipt is: one fixed line of text in a Solana memo, signed by the visitor's wallet.
// It records a check made in a browser. Solana stores the text and does not verify the proof.
// Pure functions, used by the page, the server and the tests.
import { verifier } from "./verifier.ts";

export const NOTICE = "This receipt records a check made in your browser. Solana did not verify the proof.";
export const DEVNET = { chain: "solana:devnet", genesis: "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG", feeLamports: 5000 } as const;
export const MEMO = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr", SYSTEM = "11111111111111111111111111111111";
/** Every receipt names this address, so that all of them can be found. It is the SHA-256 of "hinoki-client receipts v1". Nobody has its key. */
export const LIST = "9gNA4Yyqtc29ejaEVkCN862BWvfZMAXEpWFKouxJn57G";
export const MAX_TX = 1232;

export type Receipt = { verdict: "VALID" | "INVALID"; kind: number; proof: string; publicData: string; verifier: string };
const LINE = /^Hinoki Client receipt 1 \| (VALID|INVALID) \| type ([01]) \| proof ([0-9a-f]{64}) \| public ([0-9a-f]{64}) \| verifier ([0-9a-f]{64}) \| checked in a browser, not by Solana$/;
export const write = (r: Receipt) => `Hinoki Client receipt 1 | ${r.verdict} | type ${r.kind} | proof ${r.proof} | public ${r.publicData} | verifier ${r.verifier} | checked in a browser, not by Solana`;
export function parse(text: string): Receipt | null {
  const m = LINE.exec(text); return m && { verdict: m[1] as Receipt["verdict"], kind: Number(m[2]), proof: m[3], publicData: m[4], verifier: m[5] };
}

/** The two proofs on this site. We checked both ourselves, so a receipt that says INVALID for them is wrong. */
export const KNOWN = [
  { name: "Official test proof", kind: 0, proof: "ef20c595fd46ac6d12e102e7f654d7c8b3a348e4728798fa10e67d47907b793f", publicData: "b8d508f070e56059d18b18fed2037a3501ecc4dbffd4fa234055ad63a6865749" },
  { name: "Test proof made by us", kind: 1, proof: "f99c6f823da43a86677e26d4c68cd884e1afb88d53b87a6e8c4324b1ead4ea21", publicData: "134c3e8bbbc69d158100bfb5c23464b9e2f58aadc57e0594854018d8d7cea9cb" },
];
export const known = (r: Receipt) => r.verifier === verifier.sha256 ? KNOWN.find((k) => k.kind === r.kind && k.proof === r.proof && k.publicData === r.publicData) : undefined;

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
/** The unsigned transaction: the memo, and a transfer of 0 SOL that names the list address. Nothing else. */
export function build(wallet: string, blockhash: string, memo: string, list = LIST) {
  const text = new TextEncoder().encode(memo), keys = [wallet, list, SYSTEM, MEMO].map(unbase58);
  return Uint8Array.from([
    1, ...new Uint8Array(64),                                     // one empty signature, for the wallet
    1, 0, 2, keys.length, ...keys.flatMap((k) => [...k]), ...unbase58(blockhash),
    2, 2, 2, 0, 1, 12, 2, 0, 0, 0, ...new Uint8Array(8),          // System Program: transfer, 0 lamports
    3, 1, 0, ...short(text.length), ...text,                      // Memo Program, signed by the wallet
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
/** The one receipt in a transaction and the wallet that signed it, or null. A memo that nobody signed does not count. */
export function find({ signers, keys, instructions }: Pick<Message, "signers" | "keys" | "instructions">, list = LIST): { wallet: string; receipt: Receipt } | null {
  if (!keys.includes(list)) return null;
  const found = instructions.flatMap(({ program, accounts, data }) => {
    if (program !== MEMO || accounts.length !== 1 || accounts[0] >= signers) return [];
    try { const receipt = parse(new TextDecoder("utf-8", { fatal: true }).decode(data)); return receipt ? [{ wallet: keys[accounts[0]], receipt }] : []; } catch { return []; }
  });
  return found.length === 1 ? found[0] : null;
}
