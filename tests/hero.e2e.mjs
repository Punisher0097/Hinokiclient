// TLS_DIR=... node --experimental-strip-types tests/hero.e2e.mjs [folder for screenshots] : the start page on many screens, with reduced motion, and the panels. Run `npm run build` first.
import assert from 'node:assert/strict'; import { app, devices } from './_app.mjs';
const shots = process.argv[2], a = await app(4350), at = (width, height) => ({ viewport: { width, height } });
const run = async ([name, options]) => {
  const { page, context, problems } = await a.visit(options);
  await page.goto(a.url, { waitUntil: 'load' }); await page.waitForTimeout(1500);
  const boxes = await page.evaluate(() => { const r = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }; return { brand: r('.brand'), tools: r('.tools'), links: r('.track'), h1: r('h1'), row: r('.hero .row'), sub: r('.sub'), wide: document.documentElement.scrollWidth > innerWidth }; }), apart = (x, y) => x[2] <= y[0] || y[2] <= x[0] || x[3] <= y[1] || y[3] <= x[1];
  for (const [x, y] of [['brand', 'tools'], ['brand', 'links'], ['tools', 'links'], ['h1', 'links'], ['row', 'links'], ['sub', 'links'], ['h1', 'brand']]) assert.ok(apart(boxes[x], boxes[y]), `${name}: ${x} and ${y} overlap ${JSON.stringify(boxes)}`); assert.equal(boxes.wide, false, name + ' is wider than the screen');
  const sign = await page.locator('.notice').boundingBox(); if (sign) { // the small notice board: covers nothing, opens the big one and gives the focus back
    const s = [sign.x, sign.y, sign.x + sign.width, sign.y + sign.height]; for (const y of ['links', 'row', 'h1', 'sub']) assert.ok(apart(s, boxes[y]), `${name}: the notice board covers ${y} ${s} ${boxes[y]}`); await page.click('.notice'); await page.waitForSelector('dialog.pins[open] .pin'); await page.waitForTimeout(400); if (shots) await page.screenshot({ path: `${shots}/hero-${name}-pins.png` }); assert.ok(await page.locator('.pin a').count() > 0); await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('dialog.pins').open && document.activeElement.className === 'notice'); }
  assert.ok(await page.locator('.brand .mark img').isVisible(), `${name}: no logo`);
  if (shots) await page.screenshot({ path: `${shots}/hero-${name}.png` });
  await page.locator('.proof').scrollIntoViewIfNeeded(); assert.equal(await page.locator('.proof .flower').getAttribute('data-look'), 'open');
  for (const [button, verdict, look] of [['Check a proof', 'VALID', 'valid'], ['Break it', 'INVALID', 'invalid']]) { await page.click(`.proof >> text="${button}"`); await page.waitForSelector(`.live[data-verdict=${verdict}]`, { timeout: 30000 }); assert.equal(await page.locator('.proof .flower').getAttribute('data-look'), look); assert.equal(await page.locator('.top .mark').getAttribute('data-state'), verdict === 'VALID' ? 'closed' : 'crack'); }
  if (shots) { await page.waitForTimeout(900); await page.screenshot({ path: `${shots}/hero-${name}-broken.png` }); }
  const shift = await page.evaluate(() => [window.shift, window.moved?.join(' | ')]); assert.ok(shift[0] < 0.01, `${name}: layout shift ${shift}`);
  assert.equal(await page.locator('.swap').count(), 0, 'Swap has its own page');
  const wide = page.viewportSize().width > 860; for (const n of [1, 2, 3, 0]) { const li = page.locator('.tools-row li').nth(n); if (wide) { await li.locator('button').focus(); await page.waitForFunction((n) => [...document.querySelectorAll('.tools-row li')].every((l, i) => (l.dataset.open === 'true') === (i === n)), n); } await li.locator('a').waitFor({ state: 'visible' }); }
  // The walk: tickets hidden at the top and in place at the end of the first part. With reduced motion everything simply stands there.
  const ticket = () => page.evaluate(() => { const d = document.querySelector('.numbers dl div'); return +getComputedStyle(d).opacity; }), held = name !== 'calm' && page.viewportSize().height >= 560;
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(500); assert.equal(await ticket(), held ? 0 : 1, name);
  await page.evaluate(() => { const w = document.querySelector('.walk'); scrollTo({ top: w.offsetHeight - innerHeight, behavior: 'instant' }); }); await page.waitForTimeout(500); assert.equal(await ticket(), 1);
  if (held) { const out = await page.evaluate(() => [...document.querySelectorAll('.numbers dl div')].map((d) => d.getBoundingClientRect()).filter((r) => r.left < 0 || r.right > innerWidth || r.top < 60 || r.bottom > innerHeight).length); assert.equal(out, 0, `${name}: a ticket is off the screen`); }
  if (name !== 'calm') { await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(900); assert.equal(await page.locator('.stage-3d video').count(), 1); } else assert.equal(await page.locator('.stage-3d video').count(), 0);
  await page.click('.hero .row >> text="Check a proof"'); await page.waitForURL('**/check');
  assert.deepEqual(problems, []); console.log('ok', name, 'shift', shift[0].toFixed(4)); await context.close();
};
const all = [['1920', at(1920, 1080)], ['1440', at(1440, 900)], ['1024', at(1024, 768)], ['861', at(861, 700)], ['landscape', at(844, 390)], ['iphone', { ...devices['iPhone 15'], viewport: { width: 390, height: 780 } }], ['small', at(360, 640)], ['320', at(320, 568)], ['calm', { ...at(1280, 800), reducedMotion: 'reduce' }]];
try { while (all.length) await Promise.all(all.splice(0, 3).map(run)); } catch (e) { console.error(e); process.exitCode = 1; } finally { await a.stop(); process.exit(process.exitCode ?? 0); }
