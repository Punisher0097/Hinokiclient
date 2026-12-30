//! Glue between a web worker and the original Hinoki verifier. Every accept or reject
//! decision below is made by `orchard::circuit`; this file only parses and passes bytes.

use std::cell::RefCell;

use orchard::Proof;
use orchard::circuit::ironwood_joinsplit::{
    BonsaiJoinSplitKey, BonsaiJoinSplitVerifier, JoinSplitInstance,
};
use orchard::circuit::{KeyCommitment, KeySwitchAuthKey, KeySwitchAuthProof, RecoveryAnchor};
use orchard::note::{ExtractedNoteCommitment, Nullifier};

#[cfg(feature = "prove-test")]
pub mod prove_test;

/// Key switch authorization. Public input: commitment (64) then message (32).
pub const KIND_KEY_SWITCH: u32 = 0;
/// 2x2 payment. Public input: anchor (32), 2 nullifiers, 2 commitments, sighash (32),
/// value balance (i64 LE), position of the first input (u16 LE).
pub const KIND_PAYMENT_2X2: u32 = 1;

pub const VALID: i32 = 1;
pub const INVALID: i32 = 0;
pub const ERR_KEY_NOT_LOADED: i32 = -1;
pub const ERR_BAD_PUBLIC_INPUT: i32 = -2;
pub const ERR_UNSUPPORTED: i32 = -3;
pub const ERR_KEY_SETUP: i32 = -4;
pub const ERR_TOO_LARGE: i32 = -5;

/// Well above every known Hinoki proof (up to about 73 kB) and far below a memory risk.
pub const MAX_PROOF_BYTES: usize = 256 * 1024;
pub const PAYMENT_PUBLIC_BYTES: usize = 32 * 6 + 8 + 2;

thread_local! {
    static KEY_SWITCH: RefCell<Option<KeySwitchAuthKey>> = const { RefCell::new(None) };
    static PAYMENT: RefCell<Option<BonsaiJoinSplitVerifier<2>>> = const { RefCell::new(None) };
}

/// Compiles the verifying key. Upstream checks it against its own pinned digest.
pub fn load(kind: u32) -> i32 {
    match kind {
        KIND_KEY_SWITCH => match KeySwitchAuthKey::new() {
            Ok(key) => KEY_SWITCH.with(|slot| *slot.borrow_mut() = Some(key)),
            Err(_) => return ERR_KEY_SETUP,
        },
        KIND_PAYMENT_2X2 => match BonsaiJoinSplitKey::<2>::new() {
            Ok(key) => PAYMENT.with(|slot| *slot.borrow_mut() = Some(key.into_verifier())),
            Err(_) => return ERR_KEY_SETUP,
        },
        _ => return ERR_UNSUPPORTED,
    }
    1
}

fn payment_instance(public: &[u8]) -> Option<(JoinSplitInstance<2>, u16)> {
    if public.len() != PAYMENT_PUBLIC_BYTES {
        return None;
    }
    let field = |index: usize| -> [u8; 32] {
        public[index * 32..(index + 1) * 32].try_into().unwrap()
    };
    let nullifier = |index| Option::<Nullifier>::from(Nullifier::from_bytes(&field(index)));
    let commitment = |index| {
        Option::<ExtractedNoteCommitment>::from(ExtractedNoteCommitment::from_bytes(&field(index)))
    };
    let instance = JoinSplitInstance::from_parts(
        RecoveryAnchor::from_bytes(field(0)),
        [nullifier(1)?, nullifier(2)?],
        [commitment(3)?, commitment(4)?],
        field(5),
        i64::from_le_bytes(public[192..200].try_into().unwrap()),
    );
    Some((instance, u16::from_le_bytes(public[200..202].try_into().unwrap())))
}

pub fn check(kind: u32, public: &[u8], proof: &[u8]) -> i32 {
    if proof.len() > MAX_PROOF_BYTES {
        return ERR_TOO_LARGE;
    }
    match kind {
        KIND_KEY_SWITCH => {
            let Some((commitment, message)) = public.split_first_chunk::<64>() else {
                return ERR_BAD_PUBLIC_INPUT;
            };
            let Ok(message) = <&[u8; 32]>::try_from(message) else {
                return ERR_BAD_PUBLIC_INPUT;
            };
            let commitment = KeyCommitment::from_bytes(*commitment);
            let proof = KeySwitchAuthProof::from_bytes(proof.to_vec());
            KEY_SWITCH.with(|slot| match slot.borrow().as_ref() {
                Some(key) => i32::from(key.verify(&commitment, message, &proof)),
                None => ERR_KEY_NOT_LOADED,
            })
        }
        KIND_PAYMENT_2X2 => {
            let Some((instance, first_input)) = payment_instance(public) else {
                return ERR_BAD_PUBLIC_INPUT;
            };
            let proof = Proof::new(proof.to_vec());
            PAYMENT.with(|slot| match slot.borrow().as_ref() {
                Some(key) => i32::from(key.verify(&instance, first_input, &proof)),
                None => ERR_KEY_NOT_LOADED,
            })
        }
        _ => ERR_UNSUPPORTED,
    }
}

/// Checks a copy of the proof with one bit changed.
pub fn check_flipped(kind: u32, public: &[u8], proof: &[u8], bit: usize) -> i32 {
    let mut changed = proof.to_vec();
    let Some(byte) = changed.get_mut(bit / 8) else {
        return ERR_UNSUPPORTED;
    };
    *byte ^= 1 << (bit % 8);
    check(kind, public, &changed)
}

/// Reserves `len` bytes for the host to write into.
#[unsafe(no_mangle)]
pub extern "C" fn buffer_new(len: usize) -> *mut u8 {
    Box::into_raw(vec![0u8; len].into_boxed_slice()).cast()
}

/// # Safety
/// `ptr` and `len` must come from one [`buffer_new`] call that is not freed yet.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn buffer_free(ptr: *mut u8, len: usize) {
    drop(unsafe { Box::from_raw(core::ptr::slice_from_raw_parts_mut(ptr, len)) });
}

#[unsafe(no_mangle)]
pub extern "C" fn load_key(kind: u32) -> i32 {
    load(kind)
}

/// # Safety
/// Both ranges must be readable, for example from [`buffer_new`].
#[unsafe(no_mangle)]
pub unsafe extern "C" fn verify(
    kind: u32,
    public: *const u8,
    public_len: usize,
    proof: *const u8,
    proof_len: usize,
) -> i32 {
    let (public, proof) = unsafe {
        (
            core::slice::from_raw_parts(public, public_len),
            core::slice::from_raw_parts(proof, proof_len),
        )
    };
    check(kind, public, proof)
}

/// # Safety
/// As for [`verify`].
#[unsafe(no_mangle)]
pub unsafe extern "C" fn verify_with_flipped_bit(
    kind: u32,
    public: *const u8,
    public_len: usize,
    proof: *const u8,
    proof_len: usize,
    bit: usize,
) -> i32 {
    let (public, proof) = unsafe {
        (
            core::slice::from_raw_parts(public, public_len),
            core::slice::from_raw_parts(proof, proof_len),
        )
    };
    check_flipped(kind, public, proof, bit)
}
