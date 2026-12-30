//! Writes the payment test proof: `cargo run --release --features prove-test --example make_payment -- <dir>`.
#[cfg(feature = "prove-test")]
fn main() {
    use hinoki_client_verifier::{KIND_PAYMENT_2X2, VALID, check, load, prove_test};
    let dir = std::path::PathBuf::from(std::env::args().nth(1).expect("output directory"));
    assert!(prove_test::load_prover(KIND_PAYMENT_2X2));
    let start = std::time::Instant::now();
    let (public, proof) = prove_test::prove(KIND_PAYMENT_2X2).expect("proof");
    println!("proved in {:?}: {} bytes", start.elapsed(), proof.len());
    assert_eq!(load(KIND_PAYMENT_2X2), 1);
    let start = std::time::Instant::now();
    assert_eq!(check(KIND_PAYMENT_2X2, &public, &proof), VALID);
    println!("verified in {:?}", start.elapsed());
    std::fs::write(dir.join("payment-2x2.public"), public).unwrap();
    std::fs::write(dir.join("payment-2x2.proof"), proof).unwrap();
}
#[cfg(not(feature = "prove-test"))]
fn main() {}
