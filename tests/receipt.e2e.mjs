// TLS_DIR=... node --experimental-strip-types tests/receipt.e2e.mjs [folder for screenshots] : from a check to a receipt on the public list, over HTTPS,
// with a stand-in wallet and a local copy of Solana. Also hostile wallets and a server that fails. Run `npm run build` first.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import http from 'node:http'; import https from 'node:https'; import { generateKeyPairSync, sign } from 'node:crypto'; import { spawn } from 'node:child_process'; import { createRequire } from 'node:module';
import { FailedTransactionMetadata, LiteSVM } from 'litesvm'; import { base58, build, DEVNET, LIST, open, write } from '../lib/receipt.ts'; import { verifier } from '../lib/verifier.ts';
const { chromium, devices } = createRequire(import.meta.url)('playwright'), dir = process.env.TLS_DIR, shots = process.argv[2], PORT = 4360, SOL = 1_000_000_000;

// A small Solana: the real runtime in memory, with the few questions our server asks.
const svm = new LiteSVM(), done = [], mode = { genesis: DEVNET.genesis, down: false, hold: 0, height: 100, refuse: false };
const node = { getGenesisHash: () => mode.genesis, getLatestBlockhash: () => ({ value: { blockhash: svm.latestBlockhash(), lastValidBlockHeight: 250 } }), getBlockHeight: () => mode.height,
  getBalance: ([a]) => ({ value: Number(svm.getBalance(a) ?? 0) }),
  getSignatureStatuses: ([[s]]) => { const t = done.find((t) => t.signature === s); return { value: [t && mode.hold-- <= 0 ? { err: null, confirmationStatus: 'confirmed' } : null] }; },
  sendTransaction: ([b]) => { const tx = new Uint8Array(Buffer.from(b, 'base64')); return put(tx); },
  getSignaturesForAddress: ([a, { limit }]) => done.filter((t) => t.m.keys.includes(a)).reverse().slice(0, limit).map((t) => ({ signature: t.signature, blockTime: t.time, err: null, memo: t.memo ?? '[1] ' + new TextDecoder().decode(t.m.instructions.at(-1).data) })),
  getTransaction: ([s]) => { if (s.startsWith('odd')) throw -32015; const { m } = done.find((t) => t.signature === s); return { meta: { err: null }, transaction: { message: { header: { numRequiredSignatures: m.signers }, accountKeys: m.keys, instructions: m.instructions.map((i) => ({ programIdIndex: m.keys.indexOf(i.program), accounts: i.accounts, data: base58(i.data) })) } } }; } };
function put(tx) {
  const m = open(tx), at = 1 + 64 * m.signers; if (mode.refuse) throw 0; if (done.some((t) => t.signature === m.signature)) return m.signature;
  const r = svm.sendTransaction({ messageBytes: tx.slice(at), signatures: { [m.keys[0]]: tx.slice(1, 65) } }); if (r instanceof FailedTransactionMetadata) throw 0; done.push({ signature: m.signature, m, time: 1798583400 + done.length * 60 }); return m.signature;
}
const rpc = http.createServer(async (q, s) => { let b = ''; for await (const c of q) b += c; const { method, params } = JSON.parse(b); if (mode.down) return s.writeHead(500).end(); let out; try { out = { result: node[method](params) }; } catch (e) { out = { error: { code: typeof e === 'number' && e ? e : -32002, message: 'refused' } }; } s.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(out)); }).listen(4362);
const person = (sol) => { const { publicKey, privateKey } = generateKeyPairSync('ed25519'), address = base58(publicKey.export({ format: 'der', type: 'spki' }).subarray(-32)); if (sol) svm.airdrop(address, BigInt(sol)); return { address, sign: (tx) => { const t = Uint8Array.from(tx); t.set(sign(null, t.slice(65), privateKey), 1); return t; } }; };

const env = { ...process.env, SOLANA_RPC_URL: 'http://localhost:4362' }; for (const k of ['HTTP_PROXY', 'http_proxy', 'NODE_USE_ENV_PROXY']) delete env[k];
const start = (port) => spawn('node', ['node_modules/next/dist/bin/next', 'start', '-p', port], { stdio: 'ignore', env }), app = start(PORT), up = async (port) => { for (let i = 0; i < 60; i++) { if (await fetch(`http://localhost:${port}/`).then((r) => r.ok, () => false)) return; await new Promise((r) => setTimeout(r, 250)); } };
const proxy = https.createServer({ key: fs.readFileSync(dir + '/key.pem'), cert: fs.readFileSync(dir + '/cert.pem') }, (q, s) => { q.pipe(http.request({ port: PORT, path: q.url, method: q.method, headers: q.headers }, (r) => { s.writeHead(r.statusCode, r.headers); r.pipe(s); }).on('error', () => s.writeHead(502).end())); }).listen(4361);
const U = 'https://localhost:4361'; let browser, other;
async function open_(options, who, behave) {
  const context = await browser.newContext({ ...options, ignoreHTTPSErrors: true }), page = await context.newPage(), problems = [];
  page.on('pageerror', (e) => problems.push(String(e)));
  if (who) {
    await context.exposeFunction('signIt', (tx) => { const r = behave?.(tx); if (r === 'reject') return null; return [...(r ?? who.sign(tx))]; });
    await context.addInitScript((address) => {
      const account = { address, chains: ['solana:devnet'], features: ['solana:signTransaction'] }, chains = ['solana:mainnet', 'solana:devnet'];
      const good = { name: 'Test Wallet', icon: 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg"/>'), chains, accounts: [], features: { 'standard:connect': { connect: async () => ({ accounts: [account] }) }, 'solana:signTransaction': { signTransaction: async ({ transaction, chain }) => { if (chain !== 'solana:devnet') throw Error('chain'); const t = await window.signIt([...transaction]); if (!t) throw Object.assign(Error('User rejected the request.'), { code: 4001 }); return [{ signedTransaction: Uint8Array.from(t) }]; } } } };
      const say = (w) => { const cb = ({ register }) => register(w); window.dispatchEvent(new CustomEvent('wallet-standard:register-wallet', { detail: cb })); window.addEventListener('wallet-standard:app-ready', (e) => cb(e.detail)); };
      say(good); say({ name: 'Mainnet Only', chains: ['solana:mainnet'], features: good.features }); say({ get chains() { throw Error('broken'); } }); say(null); window.dispatchEvent(new CustomEvent('wallet-standard:register-wallet', { detail: 'nonsense' }));
    }, who.address);
  }
  return { page, context, problems };
}
const check = async (page, button = 'Check proof') => { await page.goto(U + '/check', { waitUntil: 'networkidle' }); await page.click(`text="${button}"`); await page.waitForSelector('.receipt', { timeout: 30000 }); };
const signIt = async (page) => { await page.click('text="Test Wallet"'); await page.click('text="Sign receipt"', { timeout: 10000 }); };
const state = (page, s, timeout = 20000) => page.waitForSelector(`.receipt[data-state=${s}]`, { timeout });
const fits = async (page, name) => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, name + ' is too wide');
try {
  await up(PORT); browser = await chromium.launch();
  { const { page, context } = await open_({}); await page.goto(U + '/receipts'); await page.waitForSelector('text="No receipts yet"'); await check(page); await page.waitForSelector('text=No Solana wallet found'); assert.equal(await page.locator('text="Open in Phantom"').isVisible(), false); await context.close(); }
  { const { page, context } = await open_(devices['iPhone 15']); await check(page); const link = page.locator('text="Open in Phantom"'); await link.waitFor(); assert.equal(await link.getAttribute('href'), `https://phantom.com/ul/browse/${encodeURIComponent(U + '/check')}?ref=${encodeURIComponent(U)}`); await fits(page, 'phone without a wallet');
    if (shots) { await link.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${shots}/receipt-phone-nowallet.png` }); } console.log('ok empty list, no wallet, way to Phantom on a phone'); await context.close(); }
  for (const [name, options, button, verdict] of [['desktop', { viewport: { width: 1440, height: 900 } }, 'Check proof', 'VALID'], ['phone', devices['iPhone 15'], 'Change one byte and check', 'INVALID']]) {
    const who = person(SOL), { page, context, problems } = await open_(options, who); await check(page, button);
    assert.deepEqual(await page.locator('.receipt .row .btn').allInnerTexts(), ['Test Wallet']); // the broken and the mainnet wallet are not offered
    await page.click('text="Test Wallet"'); await page.waitForSelector('text="Sign receipt"'); const text = await page.locator('.receipt').innerText();
    for (const words of [verdict, 'Solana did not verify the proof', 'devnet', '0.000005', 'Everyone']) assert.ok(text.includes(words), words);
    if (shots) { await page.locator('.receipt').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${shots}/receipt-${name}-review.png` }); } await fits(page, name);
    mode.hold = 2; await page.click('text="Sign receipt"'); await state(page, 'done'); assert.equal(Number(svm.getBalance(who.address)), SOL - 5000);
    const sha = await page.locator('.result dd code').last().innerText(); assert.ok(done.at(-1).m.keys[0] === who.address && sha);
    if (shots) await page.screenshot({ path: `${shots}/receipt-${name}-done.png` }); assert.deepEqual(problems, []); console.log('ok receipt', name, verdict); await context.close();
  }
  { // people can write what they like: only signed, exact receipts are listed, and a false claim is marked
    const liar = person(SOL), known = { kind: 0, proof: 'ef20c595fd46ac6d12e102e7f654d7c8b3a348e4728798fa10e67d47907b793f', publicData: 'b8d508f070e56059d18b18fed2037a3501ecc4dbffd4fa234055ad63a6865749' }, before = done.length;
    put(liar.sign(build(liar.address, svm.latestBlockhash(), write({ ...known, verdict: 'INVALID', verifier: verifier.sha256 })))); put(liar.sign(build(liar.address, svm.latestBlockhash(), '<img src=x onerror=alert(1)> VALID'))); assert.equal(done.length, before + 2);
    // one transaction of a kind we cannot read, and 300 pieces of spam
    const m = done[0].m; done.push({ signature: 'odd', m, time: 1, memo: '[1] Hinoki Client receipt 1 | ' }, ...Array.from({ length: 300 }, (_, i) => ({ signature: 'spam' + i, m, time: 1, memo: '[1] buy now' })));
    await new Promise((r) => setTimeout(r, 10_500));
    for (const [name, options] of [['desktop', { viewport: { width: 1440, height: 900 } }], ['phone', devices['iPhone 15']], ['small', { viewport: { width: 320, height: 568 } }]]) {
      const { page, context, problems } = await open_(options); await page.goto(U + '/receipts'); await page.waitForSelector('.list li'); assert.equal(await page.locator('.list li').count(), 3); assert.equal(await page.locator('text=Our own check says valid').count(), 1);
      await fits(page, name); if (shots) await page.screenshot({ path: `${shots}/receipts-${name}.png`, fullPage: true });
      await page.click('.only >> text="Valid"'); assert.equal(await page.locator('.list li').count(), 1); await page.click('.only >> text="All"'); await page.fill('.filter input', liar.address); assert.equal(await page.locator('.list li').count(), 1); await page.fill('.filter input', 'zzz'); await page.waitForSelector('text="Nothing found"'); assert.deepEqual(problems, []); await context.close();
    } console.log('ok list, filter, false claims');
  }
  const count = done.length, who = person(SOL), stranger = person(SOL);
  const other_ = write({ verdict: 'VALID', kind: 1, proof: '0'.repeat(64), publicData: '1'.repeat(64), verifier: verifier.sha256 });
  for (const [name, behave, words, poor] of [
    ['closed by the visitor', () => 'reject', 'You closed the request'], ['other text', () => who.sign(build(who.address, svm.latestBlockhash(), other_)), 'changed the receipt'], ['other signer', (tx) => { const t = Uint8Array.from(tx); return stranger.sign(build(stranger.address, svm.latestBlockhash(), new TextDecoder().decode(open(t).instructions[1].data))); }, 'changed the receipt'],
    ['cut short', (tx) => tx.slice(0, 90), 'damaged receipt'], ['not signed', (tx) => tx, 'changed the receipt'], ['wrong signature', (tx) => { const t = who.sign(tx); t[9] ^= 1; return t; }, 'Solana refused']]) {
    const { page, context, problems } = await open_({}, who, behave); await check(page); await signIt(page); await state(page, 'error', 25000); assert.ok((await page.locator('.receipt').innerText()).includes(words), name + ': ' + await page.locator('.receipt').innerText()); assert.deepEqual(problems, []); console.log('ok wallet:', name); await context.close();
  }
  assert.equal(done.length, count, 'a bad wallet wrote something');
  { const { page, context } = await open_({}, person(0)); await check(page); await page.click('text="Test Wallet"'); await page.waitForSelector('text=no devnet SOL'); assert.equal(await page.locator('text="Sign receipt"').count(), 0); console.log('ok empty wallet'); await context.close(); }
  { const { page, context } = await open_({}, who, (tx) => { mode.height = 999; return who.sign(tx); }); await check(page); await signIt(page); await state(page, 'error'); assert.match(await page.locator('.receipt').innerText(), /expired/); mode.height = 100; console.log('ok expired'); await context.close(); }
  { const { page, context } = await open_({}, who, (tx) => { mode.down = true; return who.sign(tx); }); await check(page); await signIt(page); await state(page, 'unsure', 30000); console.log('ok lost connection -> not sure yet'); await page.goto(U + '/receipts'); await context.close(); mode.down = false; }
  for (const [name, body, status] of [['no JSON', 'x', 400], ['no receipt', JSON.stringify({ tx: 'AAAA', last: 1 }), 400], ['too large', JSON.stringify({ tx: 'A'.repeat(9000), last: 1 }), 413], ['foreign transaction', JSON.stringify({ tx: Buffer.from(who.sign(build(who.address, svm.latestBlockhash(), 'hello'))).toString('base64'), last: 1 }), 400]]) assert.equal((await fetch(`http://localhost:${PORT}/api/receipts`, { method: 'POST', body })).status, status, name);
  assert.equal((await fetch(`http://localhost:${PORT}/api/receipts/prepare?wallet=x`)).status, 400); console.log('ok server refuses everything else');
  mode.genesis = '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d'; other = start(4363); await up(4363); const r = await fetch('http://localhost:4363/api/receipts'); assert.equal(r.status, 503); assert.match(await r.text(), /not Solana devnet/); console.log('ok mainnet is refused');
  const flood = await Promise.all(Array.from({ length: 80 }, () => fetch(`http://localhost:${PORT}/api/receipts/prepare?wallet=${who.address}`, { headers: { 'x-real-ip': '192.0.2.7' } }).then((r) => r.status))); assert.equal(flood.filter((s) => s === 200).length, 60); assert.equal(flood.filter((s) => s === 429).length, 20); console.log('ok a flood is slowed down');
} finally { await browser?.close(); proxy.close(); proxy.closeAllConnections(); rpc.close(); rpc.closeAllConnections(); app.kill(); other?.kill(); }
