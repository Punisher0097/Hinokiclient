// Server only. Builds launches and fee claims for pump.fun with its own SDK. The visitor signs in their wallet; this server holds no funds and no keys.
import BN from "bn.js";
import { AddressLookupTableProgram, ComputeBudgetProgram, Connection, Keypair, PublicKey, TransactionMessage, VersionedTransaction, type AddressLookupTableAccount, type TransactionInstruction } from "@solana/web3.js";
import { bondingCurvePda, canonicalPumpPoolPdaWithQuote, getBuyTokenAmountFromSolAmount, OnlinePumpSdk, PUMP_SDK } from "@pump-fun/pump-sdk";
import { ZEC_MINT } from "./assets.ts";
import type { Gate, Pair, Step } from "./coin.ts";
import { Down } from "./get.ts";
import { holder, TOKEN } from "./pay.ts";
import { isKey } from "./receipt.ts";
import { b64, explainFailure, NETS, rpc, noBlock, patient } from "./rpc.ts";
const WSOL = new PublicKey("So11111111111111111111111111111111111111112"), MINT = { ZECSOL: new PublicKey(ZEC_MINT), SOL: WSOL }, NONE = PublicKey.default, K = (s: string) => new PublicKey(s);

/** Closed until the operator has set it up. */
export function gate(wallet?: string): Gate {
  const list = (process.env.LAUNCH_ALLOWED_WALLETS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!list.length || !process.env.PINATA_JWT) return { open: false, reason: "Launching is not open yet." };
  return list.includes("*") || (wallet && list.includes(wallet)) ? { open: true, reason: null } : { open: false, reason: "Launching is open for test wallets only right now." };
}
export function mustBeOpen(wallet: string) { const g = gate(wallet); if (!g.open) throw new Down(g.reason!, 403); }

const chain = () => { const conn = new Connection(NETS.mainnet.url(), { commitment: "confirmed", disableRetryOnRateLimit: true }); return { conn, sdk: new OnlinePumpSdk(conn) }; };
/** Errors of the SDK can hold the address of our node, so they never leave this file. */
const ask = async <T>(work: Promise<T>) => { try { return await work; } catch (e) { if (e instanceof Down) throw e; console.warn("pump", (e as Error).name); throw new Down("pump.fun's data on Solana does not answer right now."); } };
const compile = (payer: PublicKey, blockhash: string, list: TransactionInstruction[], units: number, tables: AddressLookupTableAccount[] = []) =>
  new VersionedTransaction(new TransactionMessage({ payerKey: payer, recentBlockhash: blockhash, instructions: [ComputeBudgetProgram.setComputeUnitLimit({ units }), ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 200_000 }), ...list] }).compileToV0Message(tables));
/** null when it does not fit into one Solana transaction. */
const fit = (make: () => VersionedTransaction) => { try { const t = make(); return t.message.serialize().length + 1 + 64 * t.message.header.numRequiredSignatures <= 1232 ? t : null; } catch (e) { if (e instanceof RangeError) return null; throw e; } };

// A lookup table is a list of pump.fun's fixed addresses on Solana. With it, the coin and the first buy fit into one transaction, so nobody can buy in between.
let table: AddressLookupTableAccount | null = null;
async function tables(conn: Connection) { const at = process.env.LAUNCH_LOOKUP_TABLE ?? ""; if (!table && isKey(at)) { const t = (await conn.getAddressLookupTable(K(at))).value; if (t?.isActive()) table = t; else console.warn("LAUNCH_LOOKUP_TABLE is not usable."); } return table ? [table] : []; }

/** Runs a step on Solana without sending it, and says what it costs and pays. */
async function step(kind: Step["kind"], tx: VersionedTransaction, user: PublicKey, last: number, pair: Pair, joined = false): Promise<Step> {
  const at = { commitment: "confirmed", encoding: "base64" }, zec = holder(user, MINT.ZECSOL).toBase58(), me = user.toBase58();
  const [before, run] = await Promise.all([rpc("mainnet", "getMultipleAccounts", [[me, zec], at]), patient(() => rpc("mainnet", "simulateTransaction", [b64(tx.serialize()), { ...at, sigVerify: false, accounts: { addresses: [me, zec], encoding: "base64" } }]), (r) => noBlock(r.value.err))]);
  const v = run.value; if (v.err) { console.warn("pump test run", kind, JSON.stringify(v.err), (v.logs ?? []).slice(-3)); throw new Down(explainFailure(v.err, v.logs ?? []), 422); }
  type A = { lamports: number; data: [string, string] } | null; const units = (a: A) => { const d = a && Buffer.from(a.data[0], "base64"); return d && d.length >= 72 ? d.readBigUInt64LE(64) : 0n; }, sol = (a: A) => BigInt(a?.lamports ?? 0);
  const paid = sol(before.value[0]) - sol(v.accounts?.[0]), zecIn = units(v.accounts?.[1]) - units(before.value[1]);
  return { kind, tx: b64(tx.serialize()), last, sol: String(paid), got: String(pair === "SOL" ? -paid : zecIn), pair, joined };
}
const block = async () => { const { value } = await rpc("mainnet", "getLatestBlockhash", [{ commitment: "confirmed" }]); return { hash: value.blockhash as string, last: value.lastValidBlockHeight as number }; };
/** How many coins this amount buys, with 5% room, so the buy goes through when the price moves a little. It never costs more than the amount. */
const room = (n: BN) => { const x = n.muln(95).divn(100); if (x.lten(0)) throw new Down("The first buy is too small.", 400); return x; };

export type Wish = { wallet: string; mint: string; name: string; symbol: string; uri: string; pair: Pair; buy: bigint; holders: boolean };
export async function create(w: Wish): Promise<Step> {
  const { conn, sdk } = chain(), user = K(w.wallet), mint = K(w.mint), quote = MINT[w.pair], b = await block();
  const [global, feeConfig, control, lists] = await ask(Promise.all([sdk.fetchGlobal(), sdk.fetchFeeConfig(), sdk.fetchQuoteControl(), tables(conn)]));
  if (w.holders && !global.isHolderRewardEnabled) throw new Down("pump.fun has switched holder rewards off. Launch without them, or try again later.", 422);
  const base = { mint, name: w.name, symbol: w.symbol, uri: w.uri, user, creator: user, mayhemMode: false, holderReward: w.holders, ...(w.pair === "SOL" ? {} : { quoteMint: quote, quoteTokenProgram: TOKEN }) }; let tx: VersionedTransaction | null = null, joined = false;
  if (w.buy && lists.length) {
    const quoteAmount = new BN(String(w.buy)), amount = room(getBuyTokenAmountFromSolAmount({ global, feeConfig, mintSupply: null, bondingCurve: null, amount: quoteAmount, quoteMint: quote, quoteControl: control }));
    const all = await ask(PUMP_SDK.createV2AndBuyV2Instructions({ global, ...base, amount, quoteAmount, slippage: 0 })); tx = fit(() => compile(user, b.hash, all, 500_000, lists)); joined = !!tx;
  }
  if (!tx) { const only = await ask(PUMP_SDK.createV2Instruction(base)); tx = fit(() => compile(user, b.hash, [only], 300_000)); }
  if (!tx) throw new Down("Name and ticker are too long together. Please shorten them.", 400); return step("create", tx, user, b.last, w.pair, joined);
}
/** The first buy as its own step, once the coin is there. */
export async function buy(wallet: string, coin: string, amount: bigint): Promise<Step> {
  const { sdk } = chain(), user = K(wallet), mint = K(coin), b = await block(), [global, feeConfig, s] = await ask(Promise.all([sdk.fetchGlobal(), sdk.fetchFeeConfig(), sdk.fetchBuyState(mint, user)]));
  if (!s.bondingCurve.isHolderReward && !s.bondingCurve.creator.equals(user)) throw new Down("This wallet did not launch this coin.", 403); const quoteAmount = new BN(String(amount)), pair: Pair = s.quoteMint.equals(MINT.ZECSOL) ? "ZECSOL" : "SOL";
  const n = room(getBuyTokenAmountFromSolAmount({ global, feeConfig, mintSupply: s.bondingCurve.tokenTotalSupply, bondingCurve: s.bondingCurve, amount: quoteAmount, quoteMint: s.quoteMint }));
  const list = await ask(PUMP_SDK.buyV2Instructions({ global, bondingCurveAccountInfo: s.bondingCurveAccountInfo, bondingCurve: s.bondingCurve, associatedUserAccountInfo: s.associatedUserAccountInfo, mint, user, amount: n, quoteAmount, slippage: 0, quoteTokenProgram: s.quoteTokenProgram }));
  const tx = fit(() => compile(user, b.hash, list, 300_000)); if (!tx) throw new Down("The first buy does not fit into one transaction.", 422); return step("buy", tx, user, b.last, pair);
}
/** Brings all waiting creator fees of one coin to the creator: from the curve, from the pool, and from the creator's vaults. */
export async function claim(wallet: string, coin: string): Promise<Step> {
  const { conn, sdk } = chain(), user = K(wallet), mint = K(coin), b = await block(), at = await ask(conn.getAccountInfo(bondingCurvePda(mint))); if (!at) throw new Down("This is not a coin from pump.fun.", 404);
  const curve = PUMP_SDK.decodeBondingCurve(at); if (curve.isHolderReward) throw new Down("The fees of this coin go to its holders. pump.fun pays them out, so there is nothing to claim.", 409); if (!curve.creator.equals(user)) throw new Down("The creator fees of this coin go to another wallet.", 403);
  const quote = curve.quoteMint.equals(NONE) ? WSOL : curve.quoteMint, pair: Pair | null = quote.equals(WSOL) ? "SOL" : quote.equals(MINT.ZECSOL) ? "ZECSOL" : null; if (!pair) throw new Down("This coin is paired with another token. Please claim on pump.fun.", 422);
  const who = { payer: user, mint, quoteMint: quote, quoteTokenProgram: TOKEN }, [pool, sweep, collect] = await ask(Promise.all([curve.complete ? conn.getAccountInfo(canonicalPumpPoolPdaWithQuote(mint, quote)) : null, PUMP_SDK.sweepCreatorFeeInstruction({ ...who, creator: user }), sdk.collectCoinCreatorFeeV2Instructions(user, quote, TOKEN, user)]));
  const list = [sweep, ...(pool ? [await ask(PUMP_SDK.sweepPoolCreatorFeeInstruction({ ...who, coinCreator: user }))] : []), ...collect], tx = fit(() => compile(user, b.hash, list, 400_000)); if (!tx) throw new Down("The claim does not fit into one transaction.", 422);
  const s = await step("claim", tx, user, b.last, pair); if (BigInt(s.got!) <= 0n) throw new Down("No creator fees are waiting for this coin yet.", 409); return s;
}
/** For the operator, once: makes the lookup table. What launches by two different people have in common goes into it. */
export async function makeTable(wallet: string): Promise<Step> {
  const { conn, sdk } = chain(), user = K(wallet), b = await block(), [global, recentSlot] = await ask(Promise.all([sdk.fetchGlobal(), conn.getSlot("finalized")]));
  const one = async () => { const u = Keypair.generate().publicKey, mint = Keypair.generate().publicKey, list = await PUMP_SDK.createV2AndBuyV2Instructions({ global, mint, name: "a", symbol: "a", uri: "a", user: u, creator: u, mayhemMode: false, amount: new BN(1), quoteAmount: new BN(1), quoteMint: MINT.ZECSOL, quoteTokenProgram: TOKEN }); return list.flatMap((i) => i.keys.filter((k) => !k.isSigner).map((k) => k.pubkey.toBase58())); };
  const a = await one(), other = new Set(await one()), addresses = [...new Set(a)].filter((k) => other.has(k)).slice(0, 27).map(K), [make, lookupTable] = AddressLookupTableProgram.createLookupTable({ authority: user, payer: user, recentSlot });
  const tx = fit(() => compile(user, b.hash, [make, AddressLookupTableProgram.extendLookupTable({ lookupTable, authority: user, payer: user, addresses })], 60_000)); if (!tx) throw new Down("The list is too long for one transaction.", 422);
  return { ...(await step("table", tx, user, b.last, "SOL")), table: lookupTable.toBase58() };
}
