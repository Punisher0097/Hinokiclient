// Is this a real address of that chain? Checked on the device first, and again by the server. The hashes come from @noble/hashes, base58 and bech32 from @scure/base.
import { sha256 } from "@noble/hashes/sha2.js";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { bech32, bech32m, createBase58check } from "@scure/base";
const check58 = createBase58check(sha256), hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
export const EVM = ["eth", "base", "arb", "bsc"] as const, isEvm = (c: string) => (EVM as readonly string[]).includes(c);
/** Capital letters in an 0x address are a checksum (EIP-55). An address in one case has none, so it cannot be checked further. */
export function readEvm(s: string): boolean {
  if (!/^0x[0-9a-fA-F]{40}$/.test(s) || /^0x0{40}$/.test(s)) return false; const low = s.slice(2).toLowerCase(); if (s.slice(2) === low || s.slice(2) === low.toUpperCase()) return true;
  const h = hex(keccak_256(new TextEncoder().encode(low))); return [...low].every((c, i) => s[i + 2] === (parseInt(h[i], 16) >= 8 ? c.toUpperCase() : c));
}
const UTXO = { btc: { hrp: "bc", first: [0x00, 0x05] }, ltc: { hrp: "ltc", first: [0x30, 0x32] }, doge: { hrp: null, first: [0x1e, 0x16] } } as const;
function readUtxo(chain: keyof typeof UTXO, s: string): boolean {
  const { hrp, first } = UTXO[chain], low = s.toLowerCase();
  if (hrp && low.startsWith(`${hrp}1`)) {
    if (s !== low && s !== s.toUpperCase()) return false;
    for (const [code, right] of [[bech32, (v: number) => v === 0], [bech32m, (v: number) => v === 1]] as const) try { const { prefix, words } = code.decode(low as `${string}1${string}`, 90), n = code.fromWords(words.slice(1)).length; if (prefix === hrp && right(words[0])) return words[0] === 0 ? n === 20 || n === 32 : n === 32; } catch { /* the other form */ }
    return false;
  }
  try { const b = check58.decode(s); return b.length === 21 && (first as readonly number[]).includes(b[0]); } catch { return false; }
}
export const readOther = (chain: string, s: string) => isEvm(chain) ? readEvm(s) : chain in UTXO && readUtxo(chain as keyof typeof UTXO, s);
/** What a wallet app understands when it scans the code. Chains without a safe common format get the bare address. */
export const payLink = (chain: string, address: string, amount: string) => { const name = ({ btc: "bitcoin", ltc: "litecoin", doge: "dogecoin" } as Record<string, string>)[chain]; return name ? `${name}:${address}?amount=${amount}` : address; };
