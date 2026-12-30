// node count-operations.mjs <counting build>.wasm : core operations in one real verification.
import fs from 'node:fs'; import { WASI } from 'node:wasi';
const wasi = new WASI({ version: 'preview1' }), at = import.meta.dirname + '/../vectors/';
const { instance: { exports: w } } = await WebAssembly.instantiate(fs.readFileSync(process.argv[2]), { wasi_snapshot_preview1: wasi.wasiImport });
wasi.initialize({ exports: { memory: w.memory } });
const put = (b) => { const p = w.buffer_new(b.length); new Uint8Array(w.memory.buffer, p, b.length).set(b); return p; };
const counts = () => Object.fromEntries(['BLAKE2s compressions', '64x64 carryless products', 'fp64 reductions', 'Pallas products'].map((n, i) => [n, Number(w.count(i))]));
for (const [kind, name] of [[0, 'key-switch-vector0'], [1, 'payment-2x2']]) {
  const pub = fs.readFileSync(at + name + '.public'), proof = fs.readFileSync(at + name + '.proof');
  if (w.load_key(kind) !== 1) throw new Error('key'); console.log(name, 'key setup', counts());
  const code = w.verify(kind, put(pub), pub.length, put(proof), proof.length);
  console.log(name, 'verify =', code, counts());
}
