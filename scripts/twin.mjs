// Zcash TESTNET only. Writes a Twin note: a public text on Zcash that names a coin on Solana. Needs Rust.
//   node --experimental-strip-types scripts/twin.mjs address                     shows the address of the test wallet, and makes it on first use
//   node --experimental-strip-types scripts/twin.mjs write <coin address> <TICKER>
// The key stays in .env.local (TWIN_TESTNET_KEY) and is never shown. tools/twin signs with the official Zcash library, not with code of ours.
import fs from "node:fs"; import { execFileSync } from "node:child_process"; import { randomBytes } from "node:crypto"; import { fileURLToPath } from "node:url";
import { isNote, noteText } from "../lib/twin.ts";
const API = "https://api.testnet.zecblock.com/v1", NU8 = "42e13092", FILE = new URL("../.env.local", import.meta.url), DIR = fileURLToPath(new URL("../tools/twin", import.meta.url));
const kept = () => /^TWIN_TESTNET_KEY=([0-9a-f]{64})$/m.exec(fs.existsSync(FILE) ? fs.readFileSync(FILE, "utf8") : "")?.[1]; if (!kept()) fs.appendFileSync(FILE, `\nTWIN_TESTNET_KEY=${randomBytes(32).toString("hex")}\n`, { mode: 0o600 });
const tool = (...args) => execFileSync("cargo", ["run", "-q", "--locked", "--", ...args], { cwd: DIR, env: { ...process.env, TWIN_TESTNET_KEY: kept() }, encoding: "utf8" }).trim();
const get = async (path, body) => { const r = await fetch(API + path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}), j = await r.json().catch(() => null); if (!r.ok) throw new Error(`${path} ${r.status} ${JSON.stringify(j)?.slice(0, 400)}`); return j.data ?? j; };
const [, , what, sol, tick] = process.argv, address = tool("address");
if (what === "address") console.log(address);
else if (what === "write") {
  const note = { tick, max: "1000000000", lim: "1000000", sol }; if (!isNote(note)) throw new Error("Use a Solana address and a ticker of 1 to 10 capital letters or digits.");
  const info = await get("/network/blockchain-info"); if (info.chain !== "test" || info.consensus?.nextblock !== NU8) throw new Error("The testnet follows other rules now. Update tools/twin first.");
  const coins = await get(`/addresses/${address}/utxos`), one = (coins.utxos ?? coins.items ?? coins).map((x) => ({ ...x, n: Number(x.valueZat) })).filter((x) => x.n > 60_000).sort((a, b) => a.n - b.n)[0]; if (!one) throw new Error(`No test coins at ${address}.`);
  const [first, second] = tool("sign", one.txid, String(one.vout), String(one.n), String(info.blocks + 100), noteText(note)).split("\n"); if (process.env.DRY) { console.log(first.length / 2, second.length / 2, second); process.exit(); }
  for (const [i, raw] of [first, second].entries()) console.log(`${i + 1} of 2 sent`, JSON.stringify(await get("/transactions/broadcast", { rawTx: raw })).slice(0, 300));
} else console.log("address | write <coin address> <TICKER>");
