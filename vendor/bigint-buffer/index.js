// Replaces the npm package of this name, whose native part has an open buffer overflow (GHSA-3gc7-fjrx-p6mg) and no fixed release.
// Same four functions in plain JavaScript. Only @solana/buffer-layout-utils uses them.
const hex = (b) => (b.length ? BigInt("0x" + Buffer.from(b).toString("hex")) : 0n);
const write = (n, width) => { if (n < 0n || n >= 1n << BigInt(8 * width)) throw new RangeError("The number does not fit."); return Buffer.from(n.toString(16).padStart(2 * width, "0").slice(-2 * width), "hex"); };
exports.toBigIntBE = (b) => hex(b);
exports.toBigIntLE = (b) => hex(Buffer.from(b).reverse());
exports.toBufferBE = (n, width) => write(n, width);
exports.toBufferLE = (n, width) => write(n, width).reverse();
