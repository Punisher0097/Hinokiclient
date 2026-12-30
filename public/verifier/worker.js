// Runs the original Hinoki verifier (WebAssembly) off the main thread.
// The page stops this worker when a step takes too long. Any error here means "could not check", never a result.
let wasm;

// The six WASI calls the module imports. No files, no network, no environment.
function wasi(memory) {
  const view = () => new DataView(memory().buffer), OK = 0, BADF = 8;
  return {
    random_get(ptr, len) {
      for (let at = 0; at < len; at += 65536) crypto.getRandomValues(new Uint8Array(memory().buffer, ptr + at, Math.min(65536, len - at)));
      return OK;
    },
    environ_sizes_get(count, size) { view().setUint32(count, 0, true); view().setUint32(size, 0, true); return OK; },
    environ_get() { return OK; },
    clock_time_get(_id, _precision, out) { view().setBigUint64(out, BigInt(Math.round((performance.timeOrigin + performance.now()) * 1e6)), true); return OK; },
    // Only the text of a crash is ever written. The crash itself follows as an exception.
    fd_write(fd, iovs, n, written) {
      if (fd !== 1 && fd !== 2) return BADF;
      let total = 0;
      for (let i = 0; i < n; i++) total += view().getUint32(iovs + 8 * i + 4, true);
      view().setUint32(written, total, true); return OK;
    },
    proc_exit(code) { throw new Error('The verifier stopped with code ' + code + '.'); },
  };
}
const put = (bytes) => { const ptr = wasm.buffer_new(bytes.length); new Uint8Array(wasm.memory.buffer, ptr, bytes.length).set(bytes); return ptr; };
const timed = (f) => { const start = performance.now(), code = f(); return { code, ms: performance.now() - start }; };

const actions = {
  async init({ url, sha256 }) {
    const load = async (cache) => {
      const response = await fetch(url, { cache }).catch(() => null);
      if (!response?.ok) throw new Error('The verifier could not be downloaded.');
      const bytes = await response.arrayBuffer(), digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
      return digest === sha256 ? bytes : null;
    };
    const bytes = await load('default') ?? await load('reload'); // a damaged copy in the browser's memory gets one new download
    if (!bytes) throw new Error('The verifier file is not the pinned one.');
    let instance;
    ({ instance } = await WebAssembly.instantiate(bytes, { wasi_snapshot_preview1: wasi(() => instance.exports.memory) }));
    wasm = instance.exports; wasm._initialize?.();
    return {};
  },
  key: ({ kind }) => timed(() => wasm.load_key(kind)),
  verify({ kind, publicInput, proof }) {
    const a = put(publicInput), b = put(proof), result = timed(() => wasm.verify(kind, a, publicInput.length, b, proof.length));
    wasm.buffer_free(a, publicInput.length); wasm.buffer_free(b, proof.length);
    return result;
  },
};
onmessage = async ({ data }) => {
  try { postMessage({ id: data.id, ok: true, ...(await actions[data.action](data)) }); }
  catch (error) { postMessage({ id: data.id, ok: false, error: error instanceof Error && !(error instanceof WebAssembly.RuntimeError) ? error.message : 'The verifier crashed.' }); }
};
