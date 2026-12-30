// Runs the original Hinoki verifier (WebAssembly) off the main thread.
// The page kills this worker when a check takes too long. A crash is reported as
// "crashed", which the page must show as "could not check", never as a result.
let wasm;

// The six WASI calls the module imports. No files, no network, no environment.
function wasi(memory) {
  const view = () => new DataView(memory().buffer);
  const OK = 0, BADF = 8;
  return {
    random_get(ptr, len) {
      for (let at = 0; at < len; at += 65536)
        crypto.getRandomValues(new Uint8Array(memory().buffer, ptr + at, Math.min(65536, len - at)));
      return OK;
    },
    environ_sizes_get(count, size) { view().setUint32(count, 0, true); view().setUint32(size, 0, true); return OK; },
    environ_get() { return OK; },
    clock_time_get(_id, _precision, out) {
      view().setBigUint64(out, BigInt(Math.round((performance.timeOrigin + performance.now()) * 1e6)), true);
      return OK;
    },
    // Only a panic message is ever written. Keep it for the error report.
    fd_write(fd, iovs, n, written) {
      if (fd !== 1 && fd !== 2) return BADF;
      let total = 0, text = '';
      for (let i = 0; i < n; i++) {
        const ptr = view().getUint32(iovs + 8 * i, true), len = view().getUint32(iovs + 8 * i + 4, true);
        text += new TextDecoder().decode(new Uint8Array(memory().buffer, ptr, len));
        total += len;
      }
      console.error(text);
      view().setUint32(written, total, true);
      return OK;
    },
    proc_exit(code) { throw new Error('verifier exited with code ' + code); },
  };
}

function put(bytes) {
  const ptr = wasm.buffer_new(bytes.length);
  new Uint8Array(wasm.memory.buffer, ptr, bytes.length).set(bytes);
  return ptr;
}

function call(name, { kind, publicInput, proof, bit }) {
  const a = put(publicInput), b = put(proof);
  const args = [kind, a, publicInput.length, b, proof.length];
  if (bit !== undefined) args.push(bit);
  const start = performance.now();
  const code = wasm[name](...args);
  const ms = performance.now() - start;
  wasm.buffer_free(a, publicInput.length);
  wasm.buffer_free(b, proof.length);
  return { code, ms };
}

const actions = {
  async init({ url }) {
    let start = performance.now();
    const response = await fetch(url);
    if (!response.ok) throw new Error('download failed: ' + response.status);
    const bytes = await response.arrayBuffer();
    const downloadMs = performance.now() - start;
    start = performance.now();
    let instance;
    ({ instance } = await WebAssembly.instantiate(bytes, { wasi_snapshot_preview1: wasi(() => instance.exports.memory) }));
    wasm = instance.exports;
    wasm._initialize?.();
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    return {
      downloadMs, compileMs: performance.now() - start, bytes: bytes.byteLength,
      sha256: [...digest].map((b) => b.toString(16).padStart(2, '0')).join(''),
    };
  },
  load_key({ kind }) { const start = performance.now(); const code = wasm.load_key(kind); return { code, ms: performance.now() - start }; },
  verify(message) { return call('verify', message); },
  verify_with_flipped_bit(message) { return call('verify_with_flipped_bit', message); },
  // Only in prover-test.wasm.
  prover_load({ kind }) { const start = performance.now(); const code = wasm.prover_load(kind); return { code, ms: performance.now() - start }; },
  prove({ kind }) {
    const start = performance.now();
    const len = wasm.prover_prove(kind), ms = performance.now() - start;
    const copy = (ptr, n) => new Uint8Array(wasm.memory.buffer, ptr, n).slice();
    return { ms, proof: copy(wasm.prover_proof_ptr(), len), publicInput: copy(wasm.prover_public_ptr(), wasm.prover_public_len()) };
  },
};

onmessage = async ({ data }) => {
  try {
    const result = await actions[data.action](data);
    postMessage({ id: data.id, ok: true, ...result, memory: wasm?.memory.buffer.byteLength });
  } catch (error) {
    postMessage({ id: data.id, ok: false, crashed: String(error) });
  }
};
