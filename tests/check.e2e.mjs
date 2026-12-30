// TLS_DIR=... node tests/check.e2e.mjs [folder for screenshots] : Check and Break it in the production build over HTTPS, with the real verifier. Run `npm run build` first.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import http from 'node:http'; import https from 'node:https'; import { spawn } from 'node:child_process'; import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright'), dir = process.env.TLS_DIR, shots = process.argv[2], PORT = 4320, URL_ = 'https://localhost:4321/check';
const app = spawn('node', ['node_modules/next/dist/bin/next', 'start', '-p', PORT], { stdio: 'ignore' });
const proxy = https.createServer({ key: fs.readFileSync(dir + '/key.pem'), cert: fs.readFileSync(dir + '/cert.pem') }, (q, s) => {
  q.pipe(http.request({ port: PORT, path: q.url, method: q.method, headers: q.headers }, (r) => { s.writeHead(r.statusCode, r.headers); r.pipe(s); }).on('error', () => s.writeHead(502).end()));
}).listen(4321);
const file = (n) => fs.readFileSync('public/verifier/' + n), KEY = 'key-switch-vector0', PAY = 'payment-2x2';
let browser;
try {
  for (let i = 0; i < 60; i++) { if (await fetch(`http://localhost:${PORT}/`).then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 250)); }
  browser = await chromium.launch();
  const open = async (options = {}, prepare) => {
    const context = await browser.newContext({ ...options, ignoreHTTPSErrors: true }), page = await context.newPage(), problems = [], sent = [];
    page.on('console', (m) => m.type() === 'error' && problems.push(m.text())); page.on('pageerror', (e) => problems.push(String(e))); page.on('request', (r) => sent.push(r));
    await prepare?.(page); await page.goto(URL_, { waitUntil: 'networkidle' });
    const ends = async (state) => { await page.waitForFunction(() => !['busy', 'idle'].includes(document.querySelector('.result').dataset.state), null, { timeout: 45000 }); assert.equal(await page.locator('.result').getAttribute('data-state'), state, await page.locator('.result').innerText()); return page.locator('.result').innerText(); };
    const shot = async (name) => { if (shots) { await page.waitForTimeout(300); await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true }); } };
    return { context, page, problems, sent, ends, shot, check: () => page.click('text="Check proof"'), smash: () => page.click('text="Change one byte and check"') };
  };
  // Both test proofs, whole and broken, on three screens.
  for (const [size, options] of [['desktop', { viewport: { width: 1440, height: 900 } }], ['phone', devices['iPhone 15']], ['small', { viewport: { width: 320, height: 640 } }]]) {
    const t = await open(options);
    await t.check(); assert.match(await t.ends('VALID'), /18b3a519bfa3/); await t.page.waitForTimeout(600); assert.ok(await t.page.locator('.verdict').evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), size + ': the answer is off the screen'); await t.shot(size + '-valid');
    for (const at of ['0', '55349', '']) { await t.page.fill('.breaker input', at); await t.smash(); await t.ends('INVALID'); }
    await t.shot(size + '-invalid');
    await t.check(); await t.ends('VALID'); // the original is still whole
    if (size !== 'small') { await t.page.click('.pick label:nth-of-type(2)'); await t.check(); await t.ends('VALID'); await t.page.fill('.breaker input', ''); await t.smash(); await t.ends('INVALID'); }
    assert.equal(await t.page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, size + ' is wider than the screen');
    assert.deepEqual(t.problems, []); assert.ok(t.sent.every((r) => r.method() === 'GET' && r.url().startsWith('https://localhost:4321/'))); console.log('ok', size); await t.context.close();
  }
  // Own files, good and hostile.
  { const t = await open(); await t.page.click('.pick label:nth-of-type(3)'); const [proof, pub] = [t.page.locator('.files input').nth(0), t.page.locator('.files input').nth(1)];
    await t.check(); assert.match(await t.ends('error'), /Choose the public data file/);
    const cases = [['right files', file(KEY + '.proof'), file(KEY + '.public'), 'VALID'], ['other public data', file(KEY + '.proof'), Buffer.alloc(96, 1), 'INVALID'], ['proof of another type', file(PAY + '.proof'), file(KEY + '.public'), 'INVALID'],
      ['cut short', file(KEY + '.proof').subarray(0, -1), file(KEY + '.public'), 'INVALID'], ['one byte more', Buffer.concat([file(KEY + '.proof'), Buffer.alloc(1)]), file(KEY + '.public'), 'INVALID'], ['noise', Buffer.alloc(55350, 7), file(KEY + '.public'), 'INVALID'],
      ['unknown type', file(KEY + '.proof'), Buffer.alloc(97), 'UNSUPPORTED'], ['empty proof', Buffer.alloc(0), file(KEY + '.public'), 'error'], ['too large', Buffer.alloc(256 * 1024 + 1), file(KEY + '.public'), 'error'], ['bad public data', file(PAY + '.proof'), Buffer.alloc(202, 255), 'error']];
    for (const [name, a, b, want] of cases) { await proof.setInputFiles({ name: 'x', mimeType: '', buffer: a }); await pub.setInputFiles({ name: 'y', mimeType: '', buffer: b }); await t.check(); await t.ends(want); console.log('ok own files:', name, '->', want); }
    assert.ok(t.sent.every((r) => r.method() === 'GET')); assert.deepEqual(t.problems, []); await t.shot('own-files'); await t.context.close(); }
  // A verifier that is missing, changed or crashed never gives a result.
  const wasm = file('verifier.wasm'), other = Buffer.from(wasm); other[other.length - 1] ^= 1; const worker = file('worker.js').toString();
  for (const [name, path, answer, says] of [
    ['verifier missing', '**/verifier.wasm*', { status: 404 }, /could not be downloaded/], ['verifier changed', '**/verifier.wasm*', { body: other }, /not the pinned one/],
    ['worker missing', '**/worker.js', { status: 404 }, /could not run/],
    ['crash', '**/worker.js', { contentType: 'text/javascript', body: worker.replace('wasm.verify(kind', '(() => { throw new WebAssembly.RuntimeError("unreachable") })(kind') }, /crashed/],
    ['odd answer', '**/worker.js', { contentType: 'text/javascript', body: worker.replace('wasm.verify(kind, a', '((..._) => 7)(kind, a') }, /could not start/]]) {
    const t = await open({}, (page) => page.route(path, (r) => r.fulfill(answer))); await t.check(); assert.match(await t.ends('error'), says); console.log('ok could not check:', name); await t.context.close(); }
  // A check that never ends is stopped by the time limit, and by the button.
  { const t = await open({}, async (page) => { await page.clock.install(); await page.route('**/worker.js', (r) => r.fulfill({ contentType: 'text/javascript', body: 'onmessage = () => { for (;;); }' })); });
    await t.check(); await t.page.waitForSelector('text="Loading the verifier…"'); await t.page.clock.fastForward(59_000); assert.equal(await t.page.locator('.result').getAttribute('data-state'), 'busy');
    await t.page.clock.fastForward(2_000); assert.match(await t.ends('error'), /took too long/);
    await t.check(); await t.page.waitForSelector('text="Loading the verifier…"'); await t.page.click('text="Stop"'); assert.equal(await t.page.locator('.result').getAttribute('data-state'), 'idle'); console.log('ok time limit and stop'); await t.context.close(); }
} finally { await browser?.close(); proxy.close(); proxy.closeAllConnections(); app.kill(); }
