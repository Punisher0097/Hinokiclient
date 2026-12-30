//! Compute units of the Hinoki verifier's core operations, on Solana's VM.
//! `upstream` holds functions copied unchanged from zakura-core/common at commit
//! 18b3a519bfa398097485f03e39470a23138e93bd (MIT OR Apache-2.0). This program verifies nothing.
#![no_std]
#![allow(dead_code, unexpected_cfgs)]
use core::hint::black_box;

mod upstream {
    pub const MODULUS: u64 = u64::MAX - 58;
    const RADIX_RESIDUE: u64 = MODULUS.wrapping_neg();
    #[inline]
    pub fn carryless_portable(a: u64, b: u64) -> u128 {
    // Separate multiplication terms by four bits so the carry bits do
    // not affect the parity of a coefficient. Removing the first nibble
    // leaves at most 15 summands in any occupied position.
    let [a0, a1, a2, a3] = core::array::from_fn(|i| u128::from(a & (0x1111_1111_1111_1110 << i)));
    let [b0, b1, b2, b3] = core::array::from_fn(|i| u128::from(b & (0x1111_1111_1111_1111 << i)));
    const LANE: u128 = 0x1111_1111_1111_1111_1111_1111_1111_1111;
    let low = (0..4).fold(0, |product, i| {
        product ^ ((u128::from(b) << i) & 0u128.wrapping_sub(u128::from((a >> i) & 1)))
    });
    low ^ (((a0 * b0) ^ (a1 * b3) ^ (a2 * b2) ^ (a3 * b1)) & LANE)
        ^ (((a0 * b1) ^ (a1 * b0) ^ (a2 * b3) ^ (a3 * b2)) & (LANE << 1))
        ^ (((a0 * b2) ^ (a1 * b1) ^ (a2 * b0) ^ (a3 * b3)) & (LANE << 2))
        ^ (((a0 * b3) ^ (a1 * b2) ^ (a2 * b1) ^ (a3 * b0)) & (LANE << 3))
}

    #[inline(always)]
    fn reduce(low: u128, high: u128) -> u128 {
    let spill = (high >> 127) ^ (high >> 126) ^ (high >> 121);
    low ^ high
        ^ (high << 1)
        ^ (high << 2)
        ^ (high << 7)
        ^ spill
        ^ (spill << 1)
        ^ (spill << 2)
        ^ (spill << 7)
}

    #[inline(always)]
    pub fn f128_mul(x: u128, y: u128) -> u128 {
        let (a, b, c, d) = (x as u64, (x >> 64) as u64, y as u64, (y >> 64) as u64);
        let (low, middle, high) = (carryless_portable(a, c), carryless_portable(a ^ b, c ^ d), carryless_portable(b, d));
        let cross = middle ^ low ^ high;
        reduce(low ^ (cross << 64), high ^ (cross >> 64))
    }
    #[derive(Clone, Copy)]
    pub struct Fq(pub u64);
    impl Fq {
        #[inline]
        fn reduce_folded(value: u128) -> Self {
        let (sum, carry) = (value as u64).overflowing_add((value >> 64) as u64 * RADIX_RESIDUE);
        Self(if carry || sum >= MODULUS {
            sum.wrapping_sub(MODULUS)
        } else {
            sum
        })
    }

        #[inline]
        pub fn sum_products<const SHIFT: u32>(a: u128, b: u128) -> Self {
        let low = u128::from(a as u64) + (u128::from(b as u64) << SHIFT);
        let high = (a >> 64) + ((b >> 64) << SHIFT);
        Self::reduce_folded(low + u128::from(RADIX_RESIDUE) * high)
    }
    }
}

#[cfg(not(target_feature = "static-syscalls"))]
extern "C" {
    fn sol_log_compute_units_();
    fn sol_log_(message: *const u8, len: u64);
}
// Newer program formats call the runtime by the Murmur3 hash of the name.
#[cfg(target_feature = "static-syscalls")]
unsafe fn sol_log_compute_units_() { core::mem::transmute::<usize, extern "C" fn()>(0x52ba5096)() }
#[cfg(target_feature = "static-syscalls")]
unsafe fn sol_log_(message: *const u8, len: u64) { core::mem::transmute::<usize, extern "C" fn(*const u8, u64)>(0x207559bd)(message, len) }

const N: u64 = 100;

/// Logs the units left before and after `N` runs. The runner subtracts and divides.
#[inline(never)]
fn bench(name: &str, mut run: impl FnMut()) {
    unsafe {
        sol_log_(name.as_ptr(), name.len() as u64);
        sol_log_compute_units_();
    }
    for _ in 0..N {
        run();
    }
    unsafe { sol_log_compute_units_() };
}

#[no_mangle]
pub unsafe extern "C" fn entrypoint(_input: *mut u8) -> u64 {
    bench("empty loop", || { black_box(0u64); });
    let block = [7u8; 64];
    bench("BLAKE2s, one 64-byte block", || { black_box(blake2s_simd::blake2s(black_box(&block))); });
    let (mut a, b) = (black_box(0x0123_4567_89ab_cdef_u64), black_box(0xfedc_ba98_7654_3211_u64));
    bench("64x64 carryless product", || { a = black_box(upstream::carryless_portable(a, b)) as u64 | 1; });
    let (mut x, y) = (black_box(3u128 << 90 | 12345), black_box(7u128 << 101 | 998877));
    bench("GF(2^128) product", || { x = black_box(upstream::f128_mul(x, y)); });
    let mut q = black_box(0xffff_ffff_1234_5678_u64);
    bench("fp64 reduction with its two products", || {
        q = black_box(upstream::Fq::sum_products::<1>(q as u128 * b as u128, a as u128 * q as u128)).0;
    });
    let (mut e, g) = (black_box(pasta_curves::pallas::Base::from_raw([1, 2, 3, 4])), black_box(pasta_curves::pallas::Base::from_raw([5, 6, 7, 8])));
    bench("Pallas product", || { e = black_box(e.mul(&g)); });
    0
}

#[cfg(target_os = "solana")]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    loop {}
}
