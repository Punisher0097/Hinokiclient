// Feasibility test: loads the real verifier in a worker and measures it.
const LIMIT_MS = 120000;
class Checker {
  constructor() {
    this.worker = new Worker('worker.js');
    this.waiting = new Map();
    this.next = 0;
    const fail = (why) => { for (const w of this.waiting.values()) w.reject(new Error('could not check: ' + why)); this.waiting.clear(); };
    this.fail = fail;
    this.worker.onerror = (e) => fail(e.message || 'worker failed');
    this.worker.onmessage = ({ data }) => {
      const w = this.waiting.get(data.id);
      if (!w) return;
      this.waiting.delete(data.id);
      data.ok ? w.resolve(data) : w.reject(new Error('could not check: ' + data.crashed));
    };
  }
  send(action, message = {}, limit = LIMIT_MS) {
    const id = this.next++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.close(); this.fail('time limit'); }, limit);
      const done = (f) => (v) => { clearTimeout(timer); f(v); };
      this.waiting.set(id, { resolve: done(resolve), reject: done(reject) });
      this.worker.postMessage({ id, action, ...message });
    });
  }
  close() { this.worker.terminate(); }
}
const bytes = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(url + ': ' + r.status); return new Uint8Array(await r.arrayBuffer()); };
const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const mb = (n) => +(n / 1048576).toFixed(1);

const CASES = [
  { kind: 0, name: 'Key switch, official test proof', file: 'key-switch-vector0' },
  { kind: 1, name: '2x2 payment, our own test proof', file: 'payment-2x2' },
];

async function measure({ kind, name, file }, runs, flips) {
  const [publicInput, proof] = await Promise.all([bytes(file + '.public'), bytes(file + '.proof')]);
  const checker = new Checker();
  try {
    const init = await checker.send('init', { url: 'verifier.wasm' });
    const key = await checker.send('load_key', { kind });
    if (key.code !== 1) throw new Error('key setup returned ' + key.code);
    const times = [];
    let accepted = 0, rejected = 0, memory = key.memory;
    for (let i = 0; i < runs; i++) {
      const r = await checker.send('verify', { kind, publicInput, proof });
      accepted += r.code === 1; times.push(r.ms); memory = Math.max(memory, r.memory);
    }
    const flipTimes = [];
    for (let i = 0; i < flips; i++) {
      const bit = Math.floor(((i + 0.5) / flips) * proof.length * 8) + (i % 8);
      const r = await checker.send('verify_with_flipped_bit', { kind, publicInput, proof, bit });
      rejected += r.code === 0; flipTimes.push(r.ms);
    }
    // The message (key switch) or the transaction digest (payment) with one bit changed.
    const wrong = publicInput.slice(); wrong[kind === 0 ? 64 : 160] ^= 1;
    const other = await checker.send('verify', { kind, publicInput: wrong, proof });
    return {
      name, proofBytes: proof.length, wasmBytes: init.bytes, wasmSha256: init.sha256,
      downloadMs: Math.round(init.downloadMs), compileMs: Math.round(init.compileMs), keySetupMs: Math.round(key.ms),
      verifyMedianMs: Math.round(median(times)), verifyMinMs: Math.round(Math.min(...times)), verifyMaxMs: Math.round(Math.max(...times)),
      accepted: `${accepted}/${runs}`, rejectedChanged: `${rejected}/${flips}`,
      rejectedWrongMessage: other.code === 0, wasmMemoryMB: mb(memory),
    };
  } finally { checker.close(); }
}

async function measureProving({ kind, name }) {
  const checker = new Checker();
  try {
    await checker.send('init', { url: 'prover-test.wasm' });
    const load = await checker.send('prover_load', { kind });
    const made = await checker.send('prove', { kind });
    await checker.send('load_key', { kind });
    const check = await checker.send('verify', { kind, publicInput: made.publicInput, proof: made.proof });
    return { name: 'Make a proof: ' + name.split(',')[0], keySetupMs: Math.round(load.ms), proveMs: Math.round(made.ms), proofBytes: made.proof.length, accepted: check.code === 1, wasmMemoryMB: mb(check.memory) };
  } finally { checker.close(); }
}
const device = () => ({ userAgent: navigator.userAgent, cores: navigator.hardwareConcurrency ?? null, deviceMemoryGB: navigator.deviceMemory ?? null });
