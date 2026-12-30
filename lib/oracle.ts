// Server only. The same pinned verifier as in the browser, on the official test proof. Nobody's word counts here, only its answer.
import { createHash } from "node:crypto"; import { readFile } from "node:fs/promises"; import path from "node:path";
import { breakBit, read } from "./checker.ts"; import { isBit, isByte, TEST, TOTAL } from "./byte.ts"; import { Down } from "./get.ts"; import { verifier } from "./verifier.ts";
type Wasm = { memory: WebAssembly.Memory; _initialize?(): void; load_key(kind: number): number; buffer_new(n: number): number; buffer_free(at: number, n: number): void; verify(kind: number, a: number, an: number, b: number, bn: number): number };
type Ready = { wasm: Wasm; proof: Uint8Array; publicInput: Uint8Array }; let ready: Promise<Ready> | undefined;
const file = async (name: string) => new Uint8Array(await readFile(path.join(/*turbopackIgnore: true*/ process.cwd(), "public/verifier", name)));
async function start(): Promise<Ready> {
  const [bytes, proof, publicInput] = await Promise.all([file("verifier.wasm"), file(`${TEST}.proof`), file(`${TEST}.public`)]);
  if (createHash("sha256").update(bytes).digest("hex") !== verifier.sha256 || proof.length !== TOTAL) throw new Error("Not the pinned files");
  let wasm!: Wasm; const view = () => new DataView(wasm.memory.buffer); // the same six system calls as in public/verifier/worker.js
  const wasi = {
    random_get: (at: number, n: number) => { for (let i = 0; i < n; i += 65536) crypto.getRandomValues(new Uint8Array(wasm.memory.buffer as ArrayBuffer, at + i, Math.min(65536, n - i))); return 0; },
    environ_sizes_get: (a: number, b: number) => { view().setUint32(a, 0, true); view().setUint32(b, 0, true); return 0; }, environ_get: () => 0,
    clock_time_get: (_: number, __: bigint, out: number) => { view().setBigUint64(out, BigInt(Math.round((performance.timeOrigin + performance.now()) * 1e6)), true); return 0; },
    fd_write: (fd: number, list: number, n: number, out: number) => { if (fd !== 1 && fd !== 2) return 8; let all = 0; for (let i = 0; i < n; i++) all += view().getUint32(list + 8 * i + 4, true); view().setUint32(out, all, true); return 0; },
    proc_exit: (code: number) => { throw new Error(`stopped ${code}`); },
  };
  const { instance } = await WebAssembly.instantiate(bytes as BufferSource, { wasi_snapshot_preview1: wasi }); wasm = instance.exports as unknown as Wasm; wasm._initialize?.();
  if (wasm.load_key(0) !== 1) throw new Error("No key"); return { wasm, proof, publicInput };
}
export type Truth = { accepted: boolean; ms: number; from: number; to: number };
/** Flips one bit in a fresh copy and asks the verifier. Without `n` it checks the untouched proof. */
export async function truth(n?: number, bit?: number): Promise<Truth> {
  if (n !== undefined && (!isByte(n) || !isBit(bit))) throw new Down(`Choose a byte from 1 to ${TOTAL.toLocaleString("en-US")} and a bit from 0 to 7.`, 400);
  const r = await (ready ??= start()).catch((e) => { ready = undefined; console.error("verifier", String(e)); throw new Down("Our server could not check this proof. This is not a result."); });
  const { proof, from, to } = n === undefined ? { proof: r.proof, from: 0, to: 0 } : breakBit(r.proof, n - 1, bit), put = (b: Uint8Array) => { const at = r.wasm.buffer_new(b.length); new Uint8Array(r.wasm.memory.buffer, at, b.length).set(b); return at; };
  try {
    const a = put(r.publicInput), b = put(proof), t = performance.now(), code = r.wasm.verify(0, a, r.publicInput.length, b, proof.length), ms = performance.now() - t; r.wasm.buffer_free(a, r.publicInput.length); r.wasm.buffer_free(b, proof.length);
    return { accepted: read(code, ms).verdict === "VALID", ms, from, to };
  } catch (e) { ready = undefined; console.error("verifier", String(e)); throw new Down("Our server could not check this proof. This is not a result."); } // after a crash its memory cannot be trusted
}
