// Builds one payment on Solana in the browser: this exact amount, to this exact address. Loaded only when somebody pays.
import { PublicKey, SystemProgram, Transaction, TransactionInstruction } from "@solana/web3.js";
export const TOKEN = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"), ATA = new PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
export const holder = (owner: PublicKey, mint: PublicKey, program = TOKEN) => PublicKey.findProgramAddressSync([owner.toBytes(), program.toBytes(), mint.toBytes()], ATA)[0];
const u64 = (n: bigint) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, n, true); return b; };
/** Opens the token account of an owner, or does nothing if it is there already. */
export const openAccount = (payer: PublicKey, owner: PublicKey, mint: PublicKey, program = TOKEN) => new TransactionInstruction({ programId: ATA, data: Buffer.from([1]), keys: [{ pubkey: payer, isSigner: true, isWritable: true }, { pubkey: holder(owner, mint, program), isSigner: false, isWritable: true }, { pubkey: owner, isSigner: false, isWritable: false }, { pubkey: mint, isSigner: false, isWritable: false }, { pubkey: SystemProgram.programId, isSigner: false, isWritable: false }, { pubkey: program, isSigner: false, isWritable: false }] });
export const moveTokens = (from: PublicKey, to: PublicKey, mint: PublicKey, owner: PublicKey, units: bigint, decimals: number, program = TOKEN) => new TransactionInstruction({ programId: program, data: Buffer.from([12, ...u64(units), decimals]), keys: [{ pubkey: from, isSigner: false, isWritable: true }, { pubkey: mint, isSigner: false, isWritable: false }, { pubkey: to, isSigner: false, isWritable: true }, { pubkey: owner, isSigner: true, isWritable: false }] });
export function raw(payer: PublicKey, blockhash: string, ...list: TransactionInstruction[]) { const tx = new Transaction({ feePayer: payer, recentBlockhash: blockhash }).add(...list); return new Uint8Array(tx.serialize({ requireAllSignatures: false, verifySignatures: false })); }

export function payment({ wallet, to, units, blockhash, token }: { wallet: string; to: string; units: bigint; blockhash: string; token?: { mint: string; account: string; decimals: number } }) {
  const me = new PublicKey(wallet), there = new PublicKey(to);
  if (!token) return raw(me, blockhash, SystemProgram.transfer({ fromPubkey: me, toPubkey: there, lamports: units }));
  const mint = new PublicKey(token.mint); return raw(me, blockhash, openAccount(me, there, mint), moveTokens(new PublicKey(token.account), holder(there, mint), mint, me, units, token.decimals));
}
