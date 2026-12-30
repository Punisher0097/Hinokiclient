// Server only. Who stands behind ZEC on Solana, asked at the source each time: the bridge's own contract on NEAR must name our mint, and the mint must still look the way it should.
// Sources: https://docs.near.org/chain-abstraction/omnibridge/overview and https://github.com/Near-One/omni-bridge
import { ZEC_MINT } from "./assets.ts";
import { ask, Down } from "./get.ts";
import { base58 } from "./receipt.ts";
import { rpc } from "./rpc.ts";
export type Backing = { ok: boolean; supply: number; at: number; why: string | null };
const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", BRIDGE = "omni.bridge.near", NEAR_TOKEN = "zec.omft.near", MINTER = "FvULawNPGBbuwYus74ECaQoV1oH9Tk6XPN7VPN51NYds";
let kept: Backing | null = null, asking: Promise<Backing> | null = null;
async function near(method: string, args: object): Promise<unknown> {
  const a = await ask(process.env.NEAR_RPC_URL || "https://free.rpc.fastnear.com", { name: "NEAR", method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "query", params: { request_type: "call_function", finality: "final", account_id: BRIDGE, method_name: method, args_base64: Buffer.from(JSON.stringify(args)).toString("base64") } }) });
  const r = (a.body as { result?: { result?: number[] } })?.result?.result; if (!Array.isArray(r)) throw new Down("NEAR does not answer right now."); return JSON.parse(Buffer.from(r).toString());
}
async function look(): Promise<Backing> {
  const [mint, name, address] = await Promise.all([rpc("mainnet", "getAccountInfo", [ZEC_MINT, { encoding: "base64", commitment: "confirmed" }]), near("get_token_id", { address: `sol:${ZEC_MINT}` }), near("get_token_address", { chain_kind: "Sol", token: NEAR_TOKEN })]), v = mint?.value, d = new Uint8Array(Buffer.from(v?.data?.[0] ?? "", "base64")), known = v?.owner === TOKEN_PROGRAM && d.length === 82 && d[45] === 1, supply = known ? Number(new DataView(d.buffer).getBigUint64(36, true)) / 1e8 : 0;
  const why = name !== NEAR_TOKEN || address !== `sol:${ZEC_MINT}` ? "The bridge does not name this token any more." : !known || d[44] !== 8 || d[0] !== 1 || base58(d.slice(4, 36)) !== MINTER || d[46] !== 0 ? "The token has changed since we checked it." : null;
  return { ok: !why, supply, at: Date.now(), why };
}
export async function backing(): Promise<Backing> {
  if (kept && Date.now() - kept.at < (kept.ok ? 600_000 : 5000)) return kept; asking ??= look().then((b) => (kept = b)).finally(() => { asking = null; }); return asking;
}
