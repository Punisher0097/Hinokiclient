// Shared by the browser tests: the production build over HTTPS, a small Solana in memory, a stand-in for the swap route and a stand-in wallet.
import fs from 'node:fs'; import { gunzipSync } from 'node:zlib'; import http from 'node:http'; import https from 'node:https'; import { generateKeyPairSync, sign } from 'node:crypto'; import { spawn } from 'node:child_process'; import { createRequire } from 'node:module';
import { FailedTransactionMetadata, LiteSVM } from 'litesvm'; import { base58, open, unbase58 } from '../lib/receipt.ts';
const browsers = () => { try { return createRequire(import.meta.url)('playwright'); } catch { return {}; } }; export const { chromium, devices } = browsers(); // only the browser tests need it
export const GENESIS = { mainnet: '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d', devnet: 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG' }, TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', SOL = 1_000_000_000;

const json = (s, code, body) => s.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(body)), bodyOf = async (q) => { let b = ''; for await (const c of q) b += c; try { return b ? JSON.parse(b) : {}; } catch { return b; } };
export const serve = (port, answer) => new Promise((ok) => { const s = http.createServer(async (q, r) => { try { const [code, body] = await answer(q, await bodyOf(q)); json(r, code, body); } catch (e) { json(r, 500, { message: String(e) }); } }).listen(port, () => ok(s)); });

/** The real Solana runtime in memory, with the questions our server asks. */
export async function chain(port, net) {
  const svm = new LiteSVM(), done = [], mode = { down: false, height: 100, hold: 0, refuse: false }, tokens = new Map();
  const put = (tx) => {
    const m = open(tx), at = 1 + 64 * m.signers; if (mode.refuse) throw { code: -32002, message: 'refused' }; if (done.some((t) => t.signature === m.signature)) return m.signature;
    const r = svm.sendTransaction({ messageBytes: tx.slice(at), signatures: Object.fromEntries(m.keys.slice(0, m.signers).map((k, i) => [k, tx.slice(1 + 64 * i, 65 + 64 * i)])) });
    if (r instanceof FailedTransactionMetadata) throw { code: -32002, message: 'failed', data: { err: String(r.err()), logs: r.meta().logs() } }; done.push({ signature: m.signature, m, time: 1798583400 + done.length * 60 }); return m.signature;
  };
  const account = (a) => { const x = svm.getAccount(a); return x?.exists === false || !x ? null : x; };
  const pack = (x) => ({ data: [Buffer.from(x.data).toString('base64'), 'base64'], owner: x.programAddress ?? x.owner, lamports: Number(x.lamports), executable: x.executable, space: x.data.length }), info = (a) => { const x = account(a); return x && pack(x); };
  const node = { getGenesisHash: () => GENESIS[net], getLatestBlockhash: () => ({ value: { blockhash: svm.latestBlockhash(), lastValidBlockHeight: 250 } }), getBlockHeight: () => mode.height, getBalance: ([a]) => ({ value: Number(svm.getBalance(a) ?? 0) }),
    getSignatureStatuses: ([[s]]) => { const t = done.find((t) => t.signature === s); return { value: [t && mode.hold-- <= 0 ? { err: null, confirmationStatus: 'confirmed' } : null] }; },
    getTokenAccountsByOwner: ([owner, { mint }]) => ({ value: [...tokens.values()].filter((t) => t.owner === owner && t.mint === mint).map((t) => ({ pubkey: t.at, account: { data: { parsed: { info: { state: 'initialized', tokenAmount: { amount: String(units(t.at)), decimals: t.decimals } } } } } })) }),
    getAccountInfo: ([a]) => ({ value: info(a) }), getMultipleAccounts: ([list]) => ({ value: list.map(info) }),
    getFeeForMessage: () => ({ value: mode.fee ?? 5000 }),
    getSignaturesForAddress: ([a, o]) => done.filter((t) => t.m.keys.includes(a)).reverse().slice(0, o?.limit ?? 1000).map((t) => ({ signature: t.signature, err: t.err ?? null, blockTime: t.time, memo: t.memo ?? (t.m.instructions.filter((i) => i.program.startsWith('Memo')).map((i) => `[${i.data.length}] ${new TextDecoder().decode(i.data)}`).join('; ') || null) })),
    getTransaction: ([s]) => { const t = done.find((t) => t.signature === s); if (t?.odd) throw { code: -32015, message: 'version' }; return t ? { blockTime: t.time, meta: { err: t.err ?? null }, transaction: { message: { header: { numRequiredSignatures: t.m.signers }, accountKeys: t.m.keys, instructions: t.m.instructions.map((i) => ({ programIdIndex: t.m.keys.indexOf(i.program), accounts: i.accounts, data: base58(i.data) })) } } } : null; },
    simulateTransaction: ([b, o]) => { const tx = new Uint8Array(Buffer.from(b, 'base64')), m = open(tx); return { value: sim(tx, m, o?.accounts?.addresses) }; },
    sendTransaction: ([b]) => put(new Uint8Array(Buffer.from(b, 'base64'))) };
  const sim = (tx, m, watch) => { // the same runtime, but signatures do not count yet
    svm.withSigverify(false); try { const r = svm.simulateTransaction({ messageBytes: tx.slice(1 + 64 * m.signers), signatures: Object.fromEntries(m.keys.slice(0, m.signers).map((k) => [k, new Uint8Array(64)])) }); return r instanceof FailedTransactionMetadata ? { err: String(r.err()), logs: r.meta().logs() } : { err: null, logs: [], unitsConsumed: 1000, accounts: watch?.map((a) => { const x = r.postAccounts().find((p) => p.address === a); return x ? pack(x) : info(a); }) }; } finally { svm.withSigverify(true); } };
  const units = (a) => { const x = account(a); return x ? new DataView(Uint8Array.from(x.data).buffer).getBigUint64(64, true) : 0n; };
  const le = (n, size) => { const b = Buffer.alloc(size); let v = BigInt(n); for (let i = 0; i < size; i++) { b[i] = Number(v & 255n); v >>= 8n; } return b; };
  const set = (address, data, owner = TOKEN) => svm.setAccount({ address, data: new Uint8Array(data), executable: false, lamports: 10_000_000n, programAddress: owner, space: BigInt(data.length) });
  const mint = (address, decimals) => set(address, Buffer.concat([Buffer.alloc(36), le(10n ** 15n, 8), Buffer.from([decimals, 1]), Buffer.alloc(36)]));
  const give = (at, mintAt, owner, amount, decimals) => { set(at, Buffer.concat([Buffer.from(unbase58(mintAt)), Buffer.from(unbase58(owner)), le(amount, 8), Buffer.alloc(36), Buffer.from([1]), Buffer.alloc(56)])); tokens.set(at, { at, owner, mint: mintAt, decimals }); };
  const program = (address, file) => svm.addProgram(address, new Uint8Array(gunzipSync(fs.readFileSync(new URL(file, import.meta.url))))), clock = (now) => { const c = svm.getClock(); c.unixTimestamp = BigInt(Math.floor(now)); svm.setClock(c); };
  const server = port && await serve(port, (q, { method, params }) => { if (mode.down) return [500, {}]; if (!node[method]) return [200, { error: { code: -32601, message: method } }]; try { return [200, { result: node[method](params) }]; } catch (e) { return [200, { error: typeof e?.code === 'number' ? e : { code: -32002, message: String(e) } }]; } });
  return { svm, put, program, clock, account, done, mode, mint, give, units, server, tokens };
}
export const person = (svm, sol = 0) => { const { publicKey, privateKey } = generateKeyPairSync('ed25519'), address = base58(publicKey.export({ format: 'der', type: 'spki' }).subarray(-32)); if (sol) svm.airdrop(address, BigInt(sol));
  return { address, text: (t) => sign(null, Buffer.from(t), privateKey), sign: (tx) => { const t = Uint8Array.from(tx), m = open(t); t.set(sign(null, t.slice(1 + 64 * m.signers), privateKey), 1 + 64 * m.keys.indexOf(address)); return t; } }; };

export async function app(port, env = {}) {
  const dir = process.env.TLS_DIR, all = { ...process.env, ...env }; for (const k of ['HTTP_PROXY', 'http_proxy', 'NODE_USE_ENV_PROXY']) delete all[k];
  fs.rmSync('.next/cache/fetch-cache', { recursive: true, force: true }); // answers of an earlier test must not count
  const next = spawn('node', ['node_modules/next/dist/bin/next', 'start', '-p', port], { stdio: 'ignore', env: all });
  const proxy = https.createServer({ key: fs.readFileSync(dir + '/key.pem'), cert: fs.readFileSync(dir + '/cert.pem') }, (q, s) => { q.pipe(http.request({ port, path: q.url, method: q.method, headers: q.headers }, (r) => { s.writeHead(r.statusCode, r.headers); r.pipe(s); }).on('error', () => s.writeHead(502).end())); }).listen(port + 1);
  for (let i = 0; i < 80; i++) { if (await fetch(`http://localhost:${port}/how`).then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 200)); }
  const browser = await chromium.launch(), url = `https://localhost:${port + 1}`;
  /** Opens a page, with a wallet if `who` is given. `behave` can refuse or change what is signed. */
  const visit = async (options = {}, who, { behave, chains = ['solana:mainnet', 'solana:devnet'] } = {}) => {
    const context = await browser.newContext({ ...options, ignoreHTTPSErrors: true, extraHTTPHeaders: { 'x-real-ip': String(Math.random()) }, permissions: ['clipboard-read', 'clipboard-write'] }), page = await context.newPage(), problems = []; page.on('pageerror', (e) => problems.push(String(e))); page.on('console', (m) => m.type() === 'error' && !/Failed to load resource|WebGL/i.test(m.text()) && problems.push(m.text()));
    await page.addInitScript(() => { window.shift = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.shift += e.value; (window.moved ??= []).push(e.value.toFixed(3) + ' ' + [...new Set(e.sources.map((s) => s.node?.className || s.node?.nodeName))].join(', ')); } }).observe({ type: 'layout-shift', buffered: true }); });
    if (who) { await context.exposeFunction('signIt', (tx) => { const r = behave?.(tx); if (r === 'reject') return null; return [...(r ?? who.sign(tx))]; });
      await context.exposeFunction('signText', (t) => behave?.(t) === 'reject' ? null : [...who.text(t)]);
      await context.addInitScript(([address, chains]) => { const account = { address, chains, features: ['solana:signTransaction', 'solana:signMessage'] };
        const w = { name: 'Test Wallet', icon: 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg"/>'), chains: ['solana:mainnet', 'solana:devnet'], accounts: [], features: { 'solana:signMessage': { signMessage: async ({ message }) => { const text = new TextDecoder().decode(message); window.askedText = text; const s = await window.signText(text); if (!s) throw Object.assign(Error('User rejected the request.'), { code: 4001 }); return [{ signedMessage: message, signature: Uint8Array.from(s) }]; } }, 'standard:connect': { connect: async () => ({ accounts: [account] }) }, 'solana:signTransaction': { signTransaction: async ({ transaction, chain }) => { window.askedChain = chain; const t = await window.signIt([...transaction]); if (!t) throw Object.assign(Error('User rejected the request.'), { code: 4001 }); return [{ signedTransaction: Uint8Array.from(t) }]; } } } };
        const cb = ({ register }) => register(w); window.dispatchEvent(new CustomEvent('wallet-standard:register-wallet', { detail: cb })); window.addEventListener('wallet-standard:app-ready', (e) => cb(e.detail)); }, [who.address, chains]); }
    const fits = () => page.evaluate(() => { const wide = document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll('main .card, main .card :is(.tile,.btn,.addr,.lines,input,output)')].some((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1 && !e.closest('[inert],.table'); }), small = [...document.querySelectorAll('main button, main select, main input:not([type=radio],[type=checkbox]), .links a, .links button, .tools a')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.height < 43.5) && !e.closest('[inert]'); }).map((e) => `${e.textContent || e.tagName} ${e.getBoundingClientRect().height}`); return { wide, small }; });
    return { page, context, problems, fits };
  };
  return { url, browser, visit, stop: async () => { await browser.close(); proxy.close(); proxy.closeAllConnections(); next.kill(); } };
}
