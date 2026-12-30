// TLS_DIR=... node run-chrome.mjs <checks> <changed bits> [prove] [cpu slowdown] [case]
import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [runs = 5, flips = 32, prove = 0, slow = 1, only] = process.argv.slice(2).map(Number);
const server = await serve();
const browser = await chromium.launch(); const context = await browser.newContext({ ignoreHTTPSErrors: true }); const page = await context.newPage();
page.on('console', (m) => m.type() === 'error' && console.error('page:', m.text()));
await page.goto(`https://localhost:${server.address().port}/`);
console.log('Chromium', browser.version(), 'secure context:', await page.evaluate(() => isSecureContext), 'cpu slowdown (page thread only):', slow);
for (const i of Number.isNaN(only) || only === undefined ? [0, 1] : [only])
  console.log(JSON.stringify(await page.evaluate(([i, r, f, p]) => (p ? measureProving(CASES[i]) : measure(CASES[i], r, f)).catch((e) => ({ error: e.message })), [i, runs, flips, prove])));
await browser.close(); server.close();
