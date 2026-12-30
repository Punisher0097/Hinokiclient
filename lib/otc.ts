// OTC on Solana devnet with the Solana Foundation's delivery-versus-payment program (MIT). https://github.com/solana-foundation/dvp
// The maker's coins wait in the program. The other side pays and takes them in one transaction, or nothing happens. The maker can take them back at any time.
// The program wants a third party who starts the settlement. We use a throwaway key that is made with the offer and travels in the link, after the #.
// That key can only settle the offer as it is written, or cancel it. It can never send the coins anywhere else.
import { PublicKey, SystemProgram, TransactionInstruction } from "@solana/web3.js";
import { ATA, holder, moveTokens, openAccount, raw, TOKEN } from "./pay.ts";
import type { State } from "./otc-state.ts";
export const DVP = "dvp34bdbcEm4f4FCUjGV4mDAkDshaQR4LkK8fdcsyZq", SIZE = 458, WSOL = "So11111111111111111111111111111111111111112", DEV_USDC = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
const P = new PublicKey(DVP), MEMO = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"), K = (s: string) => new PublicKey(s), text = (s: string) => new TextEncoder().encode(s);
const le = (n: bigint) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, n, true); return b; };
export type Terms = { maker: string; taker: string; give: string; want: string; authority: string; giveUnits: bigint; wantUnits: bigint; expiry: number; nonce: bigint };
export const placeOf = (t: Pick<Terms, "maker" | "taker" | "give" | "want" | "authority" | "nonce">) => PublicKey.findProgramAddressSync([text("dvp"), K(t.authority).toBytes(), K(t.maker).toBytes(), K(t.taker).toBytes(), K(t.give).toBytes(), K(t.want).toBytes(), le(t.nonce)], P)[0];
/** Reads an offer from the chain and refuses anything that is not exactly what this site makes. Anyone can write an offer, so nothing in it is trusted. */
export function readOffer(id: string, owner: string, d: Uint8Array): Terms | null {
  if (owner !== DVP || d.length !== SIZE) return null; const v = new DataView(d.buffer, d.byteOffset), key = (at: number) => new PublicKey(d.slice(at, at + 32)).toBase58();
  const t: Terms = { maker: key(1), taker: key(33), give: key(65), want: key(97), authority: key(129), giveUnits: v.getBigUint64(225, true), wantUnits: v.getBigUint64(233, true), expiry: Number(v.getBigInt64(241, true)), nonce: v.getBigUint64(249, true) };
  const plain = key(161) === TOKEN.toBase58() && key(193) === TOKEN.toBase58() && key(321) === t.maker && key(353) === t.taker && d[449] === 0; // normal tokens, paid to the two people themselves, no waiting time
  return plain && t.giveUnits > 0n && t.wantUnits > 0n && placeOf(t).toBase58() === id ? t : null;
}
const at = (k: PublicKey, w = false, s = false) => ({ pubkey: k, isWritable: w, isSigner: s }), call = (keys: ReturnType<typeof at>[], data: Uint8Array) => new TransactionInstruction({ programId: P, keys, data: Buffer.from(data) });
const join = (...l: Uint8Array[]) => { const b = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { b.set(x, i); i += x.length; } return b; };
/** Normal SOL goes into a token account as it is; the program counts it. */
const fund = (from: PublicKey, account: string, place: PublicKey, mint: PublicKey, units: bigint, decimals: number) => mint.toBase58() === WSOL ? SystemProgram.transfer({ fromPubkey: from, toPubkey: holder(place, mint), lamports: units }) : moveTokens(K(account), holder(place, mint), mint, from, units, decimals);
/** Turns wrapped SOL back into normal SOL. */
const unwrap = (owner: PublicKey) => new TransactionInstruction({ programId: TOKEN, data: Buffer.from([9]), keys: [at(holder(owner, K(WSOL)), true), at(owner, true), at(owner, false, true)] });
export function makeOffer(t: Terms, account: string, decimals: number, blockhash: string) {
  const maker = K(t.maker), a = K(t.give), b = K(t.want), place = placeOf(t), tomb = PublicKey.findProgramAddressSync([text("nonce"), place.toBytes()], P)[0], v = new Uint8Array(8); new DataView(v.buffer).setBigInt64(0, BigInt(t.expiry), true);
  const make = call([at(maker, true, true), at(place, true), at(tomb, true), at(K(t.authority)), at(maker), at(K(t.taker)), at(a), at(b), at(holder(place, a), true), at(holder(place, b), true), at(SystemProgram.programId), at(TOKEN), at(TOKEN), at(ATA)], join(Uint8Array.of(0), le(t.giveUnits), le(t.wantUnits), v, le(t.nonce), Uint8Array.of(0, 0, 0, 0)));
  return raw(maker, blockhash, make, fund(maker, account, place, a, t.giveUnits, decimals));
}
/** Pays and takes in one transaction. The deposits for the offer's accounts go back to the maker. */
export function takeOffer(t: Terms, s: State, account: string, blockhash: string) {
  const maker = K(t.maker), taker = K(t.taker), auth = K(t.authority), a = K(t.give), b = K(t.want), place = placeOf(t), over = (units: string, most: bigint) => BigInt(units) > most;
  const settle = call([at(auth, true, true), at(place, true), at(a), at(b), at(holder(place, a), true), at(holder(place, b), true), at(holder(maker, b), true), at(holder(taker, a), true), at(holder(maker, a), true), at(holder(taker, b), true), at(TOKEN), at(TOKEN), at(MEMO)], Uint8Array.of(2, 0));
  return raw(taker, blockhash, openAccount(taker, maker, b), openAccount(taker, taker, a), ...(over(s.giveIn, t.giveUnits) ? [openAccount(taker, maker, a)] : []), ...(over(s.wantIn, 0n) ? [openAccount(taker, taker, b)] : []),
    fund(taker, account, place, b, t.wantUnits, s.wantDecimals), settle, SystemProgram.transfer({ fromPubkey: auth, toPubkey: maker, lamports: s.deposits }), ...(t.give === WSOL ? [unwrap(taker)] : []));
}
/** The maker takes the coins back and closes the offer. Works before and after the end time. */
export function endOffer(t: Terms, s: State, blockhash: string) {
  const maker = K(t.maker), taker = K(t.taker), a = K(t.give), b = K(t.want), place = placeOf(t);
  const reject = call([at(maker, true, true), at(place, true), at(a), at(b), at(holder(place, a), true), at(holder(place, b), true), at(holder(maker, a), true), at(holder(taker, b), true), at(TOKEN), at(TOKEN), at(MEMO)], Uint8Array.of(4, 0));
  return raw(maker, blockhash, openAccount(maker, maker, a), ...(BigInt(s.wantIn) > 0n ? [openAccount(maker, taker, b)] : []), reject, ...(t.give === WSOL ? [unwrap(maker)] : []));
}
export const unwrapSol = (wallet: string, blockhash: string) => raw(K(wallet), blockhash, unwrap(K(wallet)));
