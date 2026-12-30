// Server only. Looks a Twin note up on the Zcash testnet, and the coin that it names on Solana. A note alone proves little, because anybody can write one: the coin has to name the writer back.
import { isUri } from "./coin.ts";
import { TOKENS } from "./coins.ts";
import { ask, Down } from "./get.ts";
import { rpc } from "./rpc.ts";
import { type Note, readTwin } from "./twin.ts";
export type Found = { note: Note; by: string; locked: boolean; blocks: number; coin: { name: string; symbol: string } | null; back: "yes" | "no" | "unknown" };
const API = () => process.env.TWIN_API_URL || "https://api.testnet.zecblock.com/v1";
/** Name, ticker and link, as they stand inside a coin of the newer token program. */
export function readMeta(d: Uint8Array): { name: string; symbol: string; uri: string } | null {
  const v = new DataView(d.buffer, d.byteOffset, d.length); for (let at = 166; at + 4 <= d.length;) { const type = v.getUint16(at, true), size = v.getUint16(at + 2, true); if (!type) return null; if (type === 19) try { let p = at + 4 + 64; const next = () => { const n = v.getUint32(p, true), s = new TextDecoder("utf-8", { fatal: true }).decode(d.subarray(p + 4, p + 4 + n)); if (p + 4 + n > d.length) throw 0; p += 4 + n; return s; }; return { name: next(), symbol: next(), uri: next() }; } catch { return null; } at += 4 + size; } return null;
}
export async function twin(tx: string): Promise<Found> {
  const { status, body } = await ask(`${API()}/transactions/${tx}/verbose`, { name: "ZecBlock", cache: "no-store" }), d = (body as { data?: { decoded?: { txid?: string; confirmations?: number; vin?: { scriptSig?: { hex?: string } }[] } } }).data?.decoded;
  if (status === 404) throw new Down("The Zcash testnet does not know this transaction yet.", 404); if (status > 299 || !d) throw new Down("ZecBlock does not answer right now.");
  const hex = d.vin?.[0]?.scriptSig?.hex, t = hex && /^([0-9a-f]{2})+$/.test(hex) ? readTwin(new Uint8Array(Buffer.from(hex, "hex")), "test") : null; if (!t) throw new Down("This transaction holds no Twin note.", 422);
  const a = (await rpc("mainnet", "getAccountInfo", [t.note.sol, { encoding: "base64", commitment: "confirmed" }])).value as { owner: string; data: [string] } | null, bytes = a && Object.values(TOKENS).includes(a.owner as never) ? new Uint8Array(Buffer.from(a.data[0], "base64")) : null, isMint = !!bytes && (bytes.length === 82 || bytes[165] === 1), meta = isMint ? readMeta(bytes) : null;
  let back: Found["back"] = isMint ? "no" : "unknown"; if (meta && isUri(meta.uri)) try { const m = await ask(meta.uri, { name: "IPFS", cache: "no-store", most: 100_000 }); back = m.status === 200 ? (m.body as { zcash_twin?: unknown }).zcash_twin === t.by ? "yes" : "no" : "unknown"; } catch { back = "unknown"; }
  return { ...t, blocks: Math.max(0, Number(d.confirmations) || 0), coin: isMint ? { name: (meta?.name ?? "").slice(0, 60), symbol: (meta?.symbol ?? "").slice(0, 16) } : null, back };
}
