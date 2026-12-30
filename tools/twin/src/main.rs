//! Signs a Twin note for the Zcash TESTNET with the official Zcash library. It has no network access: it prints two signed transactions.
//! The key comes in through TWIN_TESTNET_KEY and is never printed.
//!   twin address
//!   twin sign <txid> <index> <value in zatoshis> <expiry height> <note text>
use ripemd::Ripemd160;
use secp256k1::{Message, PublicKey, Secp256k1, SecretKey};
use sha2::{Digest, Sha256};
use zcash_primitives::transaction::{sighash::{PrecomputedSighashData, SignableInput}, EffectsOnly, TransactionData, TxVersion, Authorized};
use zcash_protocol::{consensus::{BlockHeight, BranchId}, value::Zatoshis};
use zcash_script::script::Code;
use zcash_transparent::{address::Script, bundle::{self as t, Bundle, OutPoint, TxIn, TxOut}, sighash::{self, SighashType, TransparentSigningContext}};

const KEEP: u64 = 10_000; // what the note itself carries
const FEE1: u64 = 10_000;
const FEE2: u64 = 20_000; // four actions of ZIP 317, because the note makes the input long

fn hash160(b: &[u8]) -> [u8; 20] { Ripemd160::digest(Sha256::digest(b)).into() }
fn script(b: Vec<u8>) -> Script { Script(Code(b)) }
fn push(b: &[u8]) -> Vec<u8> {
    let n = b.len(); assert!(n > 0 && n <= 520, "This part is too long.");
    let mut out = if n <= 75 { vec![n as u8] } else if n <= 255 { vec![76, n as u8] } else { vec![77, n as u8, (n >> 8) as u8] }; out.extend(b); out
}
fn p2pkh(key: &[u8]) -> Vec<u8> { [&[0x76, 0xa9, 20][..], &hash160(key), &[0x88, 0xac]].concat() }
fn zat(n: u64) -> Zatoshis { Zatoshis::from_u64(n).expect("amount") }

/// One input, some outputs. `unlock` turns the signature into the script of the input.
fn pay(sk: &SecretKey, height: u32, from: OutPoint, value: u64, lock: Vec<u8>, code: Vec<u8>, outs: Vec<TxOut<Zatoshis>>, unlock: impl Fn(Vec<u8>) -> Vec<u8>) -> (Vec<u8>, OutPoint) {
    let (lock, code) = (script(lock), script(code));
    let effects: TransactionData<EffectsOnly> = TransactionData::from_parts(TxVersion::V5, BranchId::Nu8, 0, BlockHeight::from_u32(height),
        Some(Bundle::from_parts(vec![TxIn::from_parts(from.clone(), (), u32::MAX)], outs.clone(), vec![], vec![], t::EffectsOnly)), None, None, None).expect("balance");
    let spent = TransparentSigningContext::new(vec![(from.clone(), TxOut::new(zat(value), lock.clone()))], vec![]);
    let data = PrecomputedSighashData::new_zip244_with_context(effects, &(), &spent).map_err(|_| "digest").unwrap();
    let input = sighash::SignableInput::from_parts(data.tx().transparent_bundle().unwrap(), SighashType::ALL, 0, &code, &lock, zat(value)).unwrap();
    let hash = data.signature_hash(&SignableInput::Transparent(input)).expect("signature hash");
    let mut sig = Secp256k1::new().sign_ecdsa(&Message::from_digest(*hash.as_ref()), sk).serialize_der().to_vec(); sig.push(1);
    let full: TransactionData<Authorized> = TransactionData::from_parts(TxVersion::V5, BranchId::Nu8, 0, BlockHeight::from_u32(height),
        Some(Bundle::from_parts(vec![TxIn::from_parts(from, script(unlock(sig)), u32::MAX)], outs, vec![], vec![], t::Authorized)), None, None, None).expect("balance");
    let tx = full.freeze().expect("transaction"); let mut raw = vec![]; tx.write(&mut raw).unwrap(); (raw, OutPoint::new(*tx.txid().as_ref(), 0))
}

fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let sk = SecretKey::from_slice(&hex::decode(std::env::var("TWIN_TESTNET_KEY").expect("TWIN_TESTNET_KEY is missing")).expect("key")).expect("key");
    let key = PublicKey::from_secret_key(&Secp256k1::new(), &sk).serialize();
    if a.first().map(String::as_str) == Some("address") { println!("{}", bs58::encode([&[0x1d, 0x25][..], &hash160(&key)].concat()).with_check().into_string()); return; }
    assert!(a.len() == 6 && a[0] == "sign", "address | sign <txid> <index> <value> <expiry> <text>");
    let mut id: [u8; 32] = hex::decode(&a[1]).unwrap().try_into().expect("txid"); id.reverse(); // shown the other way round
    let (value, height, body) = (a[3].parse::<u64>().unwrap(), a[4].parse::<u32>().unwrap(), a[5].as_bytes()); assert!(value > KEEP + FEE1 + FEE2, "Not enough test coins.");
    // <key> CHECKSIGVERIFY SHA256 <hash of the text> EQUALVERIFY DROP DROP DROP DROP 1
    let redeem = [push(&key), vec![0xad, 0xa8], push(&Sha256::digest(body)), vec![0x88, 0x75, 0x75, 0x75, 0x75, 0x51]].concat();
    let p2sh = [&[0xa9, 20][..], &hash160(&redeem), &[0x87]].concat(); let home = p2pkh(&key);
    let (first, at) = pay(&sk, height, OutPoint::new(id, a[2].parse().unwrap()), value, home.clone(), home.clone(),
        vec![TxOut::new(zat(KEEP + FEE2), script(p2sh.clone())), TxOut::new(zat(value - KEEP - FEE2 - FEE1), script(home.clone()))], |sig| [push(&sig), push(&key)].concat());
    let (second, _) = pay(&sk, height, at, KEEP + FEE2, p2sh, redeem.clone(), vec![TxOut::new(zat(KEEP), script(home))],
        |sig| [push(b"ord"), vec![0x51], push(b"application/json"), vec![0], push(body), push(&sig), push(&redeem)].concat());
    println!("{}\n{}", hex::encode(first), hex::encode(second));
}
