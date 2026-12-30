//! Makes test proofs with the original prover, for measurements only. The witnesses are
//! public test values: upstream's first key switch vector, and a payment of made-up notes
//! that follows upstream's `tests/join_split.rs`. No real wallet is involved.

use std::cell::RefCell;

use orchard::circuit::ironwood_joinsplit::{BonsaiJoinSplitKey, JoinSplitWitness};
use orchard::circuit::{
    KeyCommitmentExtra, KeyCommitmentTrapdoor, KeySwitchAuthKey, LegacyLeaf, RecoveryTree,
};
use orchard::keys::{Diversifier, FullViewingKey, Scope, SpendingKey};
use orchard::note::{RandomSeed, Rho};
use orchard::value::NoteValue;
use orchard::{Note, NoteVersion};
use rand::{SeedableRng, rngs::StdRng};

use crate::{KIND_KEY_SWITCH, KIND_PAYMENT_2X2};

/// Upstream vector 0: sk (32), trapdoor (32), extra (36), message (32).
const WITNESS: &[u8; 132] = include_bytes!("../../vectors/key-switch-vector0.witness");

thread_local! {
    static KEY_SWITCH: RefCell<Option<KeySwitchAuthKey>> = const { RefCell::new(None) };
    static PAYMENT: RefCell<Option<BonsaiJoinSplitKey<2>>> = const { RefCell::new(None) };
    static OUT: RefCell<(Vec<u8>, Vec<u8>)> = const { RefCell::new((Vec::new(), Vec::new())) };
}

pub fn load_prover(kind: u32) -> bool {
    match kind {
        KIND_KEY_SWITCH => KeySwitchAuthKey::new()
            .map(|key| KEY_SWITCH.with(|slot| *slot.borrow_mut() = Some(key)))
            .is_ok(),
        KIND_PAYMENT_2X2 => BonsaiJoinSplitKey::<2>::new()
            .map(|key| PAYMENT.with(|slot| *slot.borrow_mut() = Some(key)))
            .is_ok(),
        _ => false,
    }
}

/// Returns the public input and the proof.
pub fn prove(kind: u32) -> Option<(Vec<u8>, Vec<u8>)> {
    match kind {
        KIND_KEY_SWITCH => KEY_SWITCH.with(|slot| {
            let sk = SpendingKey::from_bytes(WITNESS[..32].try_into().unwrap()).unwrap();
            let trapdoor = KeyCommitmentTrapdoor::from_bytes(WITNESS[32..64].try_into().unwrap());
            let extra = KeyCommitmentExtra::from_bytes(WITNESS[64..100].try_into().unwrap());
            let message: [u8; 32] = WITNESS[100..].try_into().unwrap();
            let fvk = FullViewingKey::from(&sk);
            let commitment = orchard::circuit::KeyCommitment::derive(&fvk, &extra, &trapdoor);
            let proof = slot.borrow().as_ref()?.prove(&sk, &extra, &trapdoor, &message).ok()?;
            let public = [&commitment.to_bytes()[..], &message[..]].concat();
            Some((public, proof.as_bytes().to_vec()))
        }),
        KIND_PAYMENT_2X2 => PAYMENT.with(|slot| {
            let mut rng = StdRng::seed_from_u64(1);
            let sk = SpendingKey::from_bytes([7; 32]).unwrap();
            let fvk = FullViewingKey::from(&sk);
            let address = fvk.address(Diversifier::from_bytes([1; 11]), Scope::External);
            let rho = Rho::from_bytes(&[2; 32]).unwrap();
            let rseed = RandomSeed::from_bytes([3; 32], &rho).unwrap();
            let value = NoteValue::from_raw(10);
            let note = Note::from_parts(address, value, rho, rseed, NoteVersion::V3).unwrap();
            let leaf = LegacyLeaf::from(&note);
            let tree = RecoveryTree::build([leaf])?;
            let inputs = [
                (note, tree.path(0, leaf)?),
                JoinSplitWitness::<2>::dummy_input(&fvk, &mut rng),
            ];
            let outputs = [9, 0].map(|value| (address, NoteValue::from_raw(value)));
            let witness =
                JoinSplitWitness::<2>::new(fvk, tree.anchor(), inputs, outputs, &mut rng).ok()?;
            let sighash = [5u8; 32];
            let proof = slot
                .borrow()
                .as_ref()?
                .prove_with_spending_key(&sk, &witness, sighash, 0)
                .ok()?;
            let mut public = tree.anchor().to_bytes().to_vec();
            for nullifier in witness.nullifiers() {
                public.extend_from_slice(&nullifier.to_bytes());
            }
            for commitment in witness.commitments() {
                public.extend_from_slice(&commitment.to_bytes());
            }
            public.extend_from_slice(&sighash);
            public.extend_from_slice(&witness.value_balance().to_le_bytes());
            public.extend_from_slice(&0u16.to_le_bytes());
            Some((public, proof.as_ref().to_vec()))
        }),
        _ => None,
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn prover_load(kind: u32) -> i32 {
    i32::from(load_prover(kind))
}

/// Makes a test proof and returns its length, or 0.
#[unsafe(no_mangle)]
pub extern "C" fn prover_prove(kind: u32) -> usize {
    let Some(made) = prove(kind) else { return 0 };
    let len = made.1.len();
    OUT.with(|out| *out.borrow_mut() = made);
    len
}

#[unsafe(no_mangle)]
pub extern "C" fn prover_proof_ptr() -> *const u8 {
    OUT.with(|out| out.borrow().1.as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn prover_public_ptr() -> *const u8 {
    OUT.with(|out| out.borrow().0.as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn prover_public_len() -> usize {
    OUT.with(|out| out.borrow().0.len())
}
