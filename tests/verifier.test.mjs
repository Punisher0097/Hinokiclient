// Damaged and hostile inputs against the shipped file. Only the untouched proof may return VALID.
import assert from 'node:assert/strict'; import crypto from 'node:crypto'; import fs from 'node:fs'; import { test } from 'node:test'; import { WASI } from 'node:wasi';
import { verifier } from '../lib/verifier.ts';
const root = new URL('../', import.meta.url), read = (f) => fs.readFileSync(new URL(f, root));
const file = read('public' + verifier.file), wasi = new WASI({ version: 'preview1' });
const { instance: { exports: w } } = await WebAssembly.instantiate(file, { wasi_snapshot_preview1: wasi.wasiImport });
wasi.initialize({ exports: { memory: w.memory } });
const put = (b) => { const p = w.buffer_new(b.length); new Uint8Array(w.memory.buffer, p, b.length).set(b); return p; };
const verify = (kind, pub, proof) => { const a = put(pub), b = put(proof), r = w.verify(kind, a, pub.length, b, proof.length); w.buffer_free(a, pub.length); w.buffer_free(b, proof.length); return r; };
const VALID = 1, INVALID = 0, NOT_LOADED = -1, BAD_PUBLIC = -2, UNSUPPORTED = -3, TOO_LARGE = -5;
const names = ['key-switch-vector0', 'payment-2x2'], cases = names.map((n) => [read(`vectors/${n}.public`), read(`vectors/${n}.proof`)]);

test('the shipped file is the one the site names', () => {
  assert.equal(crypto.createHash('sha256').update(file).digest('hex'), verifier.sha256); assert.equal(file.length, verifier.bytes);
  assert.match(read('verifier/Cargo.toml').toString(), new RegExp(verifier.commit));
  for (const n of names) for (const e of ['public', 'proof']) assert.deepEqual(read(`public/verifier/${n}.${e}`), read(`vectors/${n}.${e}`));
});
test('nothing is checked before the key is loaded, or for an unknown kind', () => {
  assert.equal(verify(0, ...cases[0]), NOT_LOADED); assert.equal(w.load_key(9), UNSUPPORTED); assert.equal(verify(9, ...cases[0]), UNSUPPORTED);
});
cases.forEach(([pub, proof], kind) => test(names[kind], () => {
  assert.equal(w.load_key(kind), 1); assert.equal(verify(kind, pub, proof), VALID);
  const n = proof.length, bad = { empty: new Uint8Array(0), short: proof.subarray(0, -1), long: Buffer.concat([proof, Buffer.from([0])]), zero: new Uint8Array(n), ones: new Uint8Array(n).fill(255), random: crypto.randomBytes(n), 'other type': cases[1 - kind][1] };
  for (const [name, p] of Object.entries(bad)) assert.equal(verify(kind, pub, p), INVALID, name);
  assert.equal(verify(kind, pub, new Uint8Array(verifier.maxProofBytes + 1)), TOO_LARGE); assert.equal(verify(kind, pub.subarray(0, -1), proof), BAD_PUBLIC);
  for (let i = 0; i < 24; i++) { const c = Buffer.from(proof), at = crypto.randomInt(n); c[at] ^= crypto.randomInt(1, 256); assert.equal(verify(kind, pub, c), INVALID, `byte ${at}`); }
  const wrong = Buffer.from(pub); wrong[kind ? 160 : 64] ^= 1; assert.equal(verify(kind, wrong, proof), INVALID, 'wrong message');
  assert.equal(verify(kind, pub, proof), VALID, 'still valid afterwards');
}));
