// node scripts/art.mjs : draws the sharing picture from the pictures of the site.
import http from 'node:http'; import { existsSync, readFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import { extname } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'), root = new URL('../', import.meta.url), TYPES = { '.webp': 'image/webp', '.woff2': 'font/woff2' };
const page0 = '<!doctype html>';
const server = http.createServer((q, s) => {
  if (q.url === '/') return s.writeHead(200, { 'content-type': 'text/html' }).end(page0);
  const f = new URL('.' + q.url, root); if (!existsSync(f)) return s.writeHead(404).end();
  s.writeHead(200, { 'content-type': TYPES[extname(q.url)] ?? 'text/plain' }).end(readFileSync(f));
}).listen(4390);
const b = await chromium.launch();
try {
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } }); p.on('pageerror', (e) => console.error(e)); await p.goto('http://localhost:4390/');
  await p.setContent(`<style>@font-face{font-family:F;font-weight:100 900;src:url(http://localhost:4390/node_modules/@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2)}@font-face{font-family:F;font-style:italic;font-weight:100 900;src:url(http://localhost:4390/node_modules/@fontsource-variable/inter-tight/files/inter-tight-latin-wght-italic.woff2)}
  body{margin:0;width:1200px;height:630px;background:#fff;color:#121410;position:relative;overflow:hidden;font-family:F;text-align:center}.v{position:absolute;left:0;bottom:0;width:1200px;height:450px;object-fit:cover;object-position:50% 80%;-webkit-mask:linear-gradient(transparent 6%,rgb(0 0 0/.25) 26%,#000 44%)}.a,.b{position:absolute;width:400px}.a{left:-90px;top:30px}.b{right:-110px;top:44px}h1{position:absolute;left:0;right:0;top:112px;margin:0;font:450 70px/1.02 F;letter-spacing:-.045em}em{color:#4d6a10;font-weight:500}p{position:absolute;left:0;right:0;top:26px;margin:0;font:560 30px F;letter-spacing:-.03em;display:flex;gap:14px;align-items:center;justify-content:center}p img{width:74px}</style>
  <img class=v src=http://localhost:4390/public/art/valley.webp><img class=a src=http://localhost:4390/public/art/cloud-a.webp><img class=b src=http://localhost:4390/public/art/cloud-b.webp><p><img src=http://localhost:4390/public/art/logo.webp>Hinoki Client</p><h1>Quantum-safe proofs for Zcash,<br><em>checked by you.</em></h1>`, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: new URL('public/art/og.jpg', root).pathname, type: 'jpeg', quality: 88 });
} finally { await b.close(); server.close(); server.closeAllConnections(); }
