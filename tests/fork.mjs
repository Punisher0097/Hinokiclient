// A local Solana node that runs pump.fun's REAL programs with their real state, copied from mainnet on first use. Nothing leaves this machine except reads.
// node tests/fork.mjs, then start the site with SOLANA_MAINNET_RPC_URL=http://localhost:4599
// Control: POST /ctl {"airdrop":["address",sol]} | {"zec":["address","units"]} | {"expire":true} | {"dropSends":true|false}
import http from "node:http"; import { createRequire } from "node:module";
const req = createRequire(import.meta.url), { LiteSVM, FailedTransactionMetadata, Clock } = req("litesvm"), kit = req("@solana/kit"), { PublicKey } = req("@solana/web3.js");
const MAIN = process.env.MAINNET_RPC || "https://api.mainnet-beta.solana.com", LOADER = "BPFLoaderUpgradeab1e11111111111111111111111", V2 = "BPFLoader2111111111111111111111111111111111";
const svm = new LiteSVM().withSigverify(true).withBlockhashCheck(true), known = new Set(["11111111111111111111111111111111", "ComputeBudget111111111111111111111111111111"]), b58 = kit.getBase58Decoder(), txDec = kit.getTransactionDecoder(), msgDec = kit.getCompiledTransactionMessageDecoder();
const main = async (method, params) => { for (let i = 0; ; i++) { try { const r = await fetch(MAIN, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); const j = await r.json(); if (j.error) throw new Error(j.error.message); return j.result; } catch (e) { if (i > 5) throw e; await new Promise((r) => setTimeout(r, 800 * (i + 1))); } } };
const clock = svm.getClock(); clock.unixTimestamp = BigInt(Math.floor(Date.now() / 1000)); clock.slot = BigInt(await main("getSlot", [])); clock.epoch = BigInt((await main("getEpochInfo", [])).epoch); svm.setClock(clock);
let queue = Promise.resolve(); // one after the other, so nobody takes an account that is still on its way for a missing one
const load = (keys) => { const mine = queue.then(() => fetchAll(keys)); queue = mine.catch(() => {}); return mine; };
async function fetchAll(keys) {
  const need = [...new Set(keys)].filter((k) => !known.has(k) && !k.startsWith("Sysvar")); need.forEach((k) => known.add(k));
  for (let i = 0; i < need.length; i += 10) {
    const part = need.slice(i, i + 10), { value } = await main("getMultipleAccounts", [part, { encoding: "base64", commitment: "confirmed" }]);
    for (const [n, a] of value.entries()) {
      if (!a || a.owner === "NativeLoader1111111111111111111111111111111") continue; const data = Buffer.from(a.data[0], "base64");
      if (a.executable && a.owner === LOADER) { const pd = b58.decode(data.subarray(4, 36)); const p = Buffer.from((await main("getAccountInfo", [pd, { encoding: "base64" }])).value.data[0], "base64"); svm.addProgramWithLoader(part[n], p.subarray(45), LOADER); console.log("program", part[n], p.length); }
      else if (a.executable && a.owner === V2) svm.addProgramWithLoader(part[n], data, V2);
      else svm.setAccount({ address: part[n], data: new Uint8Array(data), executable: false, lamports: BigInt(a.lamports), programAddress: a.owner, space: BigInt(data.length) });
    }
  }
}
const ZEC = "A7bdiYdS5GjqGFtxf17ppRHtDKPkkRqbKtR27dxvQXaS", TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", K = (x) => new PublicKey(x), ata = (owner, mint) => PublicKey.findProgramAddressSync([K(owner).toBytes(), K(TOKEN).toBytes(), K(mint).toBytes()], K("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL"))[0].toBase58();
const past = [], tick = () => { const c = svm.getClock(); past.unshift({ slot: c.slot, hash: svm.latestBlockhash() }); svm.setSlotHashes(past.slice(0, 100)); c.slot += 1n; svm.setClock(c); }; tick(); // the next block
const show = (k) => { const a = svm.getAccount(k); return a.exists && a.lamports > 0n ? { data: [Buffer.from(a.data).toString("base64"), "base64"], executable: a.executable, lamports: Number(a.lamports), owner: a.programAddress, rentEpoch: 0, space: a.data.length } : null; };
const statuses = new Map(); let height = 1000, drop = false; const context = () => ({ slot: Number(svm.getClock().slot), apiVersion: "3.0.0" });
const err = (m) => { const s = m.toString(), c = /Custom[^0-9]*(\d+)/.exec(s), i = /index:?\s*(\d+)/.exec(s); return /Blockhash/.test(s) ? "BlockhashNotFound" : /AlreadyProcessed/.test(s) ? "AlreadyProcessed" : c ? { InstructionError: [Number(i?.[1] ?? 0), { Custom: Number(c[1]) }] } : s.slice(0, 200); };
async function parse(raw) { const tx = txDec.decode(raw); const m = msgDec.decode(tx.messageBytes); await load(m.staticAccounts);
  for (const l of m.addressTableLookups ?? []) { await load([l.lookupTableAddress]); const d = Buffer.from(svm.getAccount(l.lookupTableAddress).data ?? []); await load(Array.from({ length: Math.max(0, (d.length - 56) / 32) }, (_, i) => b58.decode(d.subarray(56 + i * 32, 88 + i * 32)))); }
  return tx; }
const api = {
  getHealth: () => "ok", getGenesisHash: () => "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d", getVersion: () => ({ "solana-core": "3.0.0" }), getSlot: () => context().slot - 1, getBlockHeight: () => height,
  getLatestBlockhash: () => ({ context: context(), value: { blockhash: svm.latestBlockhash(), lastValidBlockHeight: height + 150 } }),
  getBalance: async ([k]) => { await load([k]); return { context: context(), value: Number(svm.getBalance(k) ?? 0n) }; },
  getAccountInfo: async ([k]) => { await load([k]); return { context: context(), value: show(k) }; },
  getMultipleAccounts: async ([ks]) => { await load(ks); return { context: context(), value: ks.map(show) }; },
  getMinimumBalanceForRentExemption: ([n]) => Number(svm.minimumBalanceForRentExemption(BigInt(n))), getFeeForMessage: () => ({ context: context(), value: 5000 }),
  getTokenAccountsByOwner: async ([owner, { mint }]) => { const a = ata(owner, mint); await load([a]); const x = show(a), d = x && Buffer.from(x.data[0], "base64"); return { context: context(), value: d ? [{ pubkey: a, account: { ...x, data: { program: "spl-token", parsed: { type: "account", info: { mint, owner, state: "initialized", tokenAmount: { amount: String(d.readBigUInt64LE(64)), decimals: mint === ZEC ? 8 : 6 } } } } } }] : [] }; },
  getSignatureStatuses: ([s]) => ({ context: context(), value: s.map((x) => statuses.get(x) ?? null) }),
  simulateTransaction: async ([raw, o = {}]) => {
    const tx = await parse(Buffer.from(raw, "base64")); svm.withSigverify(!!o.sigVerify); svm.withBlockhashCheck(!o.replaceRecentBlockhash); const r = svm.simulateTransaction(tx); svm.withSigverify(true); svm.withBlockhashCheck(true);
    const bad = r instanceof FailedTransactionMetadata, post = bad ? [] : r.postAccounts(), addr = (o.accounts?.addresses ?? []);
    const find = (k) => {
      const p = post.find((a) => a.address === k);
      if (!p) return show(k);
      return p.lamports > 0n ? { data: [Buffer.from(p.data).toString("base64"), "base64"], executable: p.executable, lamports: Number(p.lamports), owner: p.programAddress, rentEpoch: 0, space: p.data.length } : null;
    };
    return { context: context(), value: { err: bad ? err(r) : null, logs: r.meta().logs(), accounts: addr.length ? addr.map(find) : null, unitsConsumed: Number(r.meta().computeUnitsConsumed()), returnData: null } };
  },
  sendTransaction: async ([raw]) => {
    const tx = await parse(Buffer.from(raw, "base64")), sig = b58.decode(Object.values(tx.signatures)[0]); if (drop || statuses.has(sig)) return sig;
    const r = svm.sendTransaction(tx), bad = r instanceof FailedTransactionMetadata; height++; tick(); if (bad && err(r) === "BlockhashNotFound") return sig;
    statuses.set(sig, { slot: context().slot, confirmations: null, err: bad ? err(r) : null, confirmationStatus: "finalized", status: {} }); console.log(bad ? "FAILED" : "sent", sig.slice(0, 12), bad ? r.toString().slice(0, 200) : `${r.computeUnitsConsumed()} units, ${raw.length * 0.75 | 0} bytes`); return sig;
  },
};
http.createServer((q, r) => { let b = ""; q.on("data", (d) => b += d); q.on("end", async () => {
  const j = JSON.parse(b || "{}"), out = (x) => { r.writeHead(200, { "content-type": "application/json" }); r.end(JSON.stringify(x, (_, v) => typeof v === "bigint" ? Number(v) : v)); };
  if (q.url === "/ctl") { if (j.airdrop) { known.add(j.airdrop[0]); svm.airdrop(j.airdrop[0], BigInt(j.airdrop[1] * 1e9)); } if (j.zec) { await load([ZEC, TOKEN]); const d = Buffer.alloc(165), at = ata(j.zec[0], ZEC); K(ZEC).toBuffer().copy(d); K(j.zec[0]).toBuffer().copy(d, 32); d.writeBigUInt64LE(BigInt(j.zec[1]), 64); d[108] = 1; known.add(at); svm.setAccount({ address: at, data: new Uint8Array(d), executable: false, lamports: 2039280n, programAddress: TOKEN, space: 165n }); }
    if (j.expire) { svm.expireBlockhash(); height += 200; } if ("dropSends" in j) drop = j.dropSends; return out({ height }); }
  try { const f = api[j.method]; if (!f) throw new Error(`not supported: ${j.method}`); out({ jsonrpc: "2.0", id: j.id, result: await f(j.params ?? []) }); } catch (e) { console.log("ERR", j.method, e.message?.slice(0, 300)); out({ jsonrpc: "2.0", id: j.id, error: { code: -32000, message: String(e.message).slice(0, 300) } }); }
}); }).listen(Number(process.env.PORT || 4599), () => console.log("fork ready"));
