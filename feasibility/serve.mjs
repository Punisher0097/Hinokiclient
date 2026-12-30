// HTTPS server for the test page. Needs TLS_DIR with key.pem and cert.pem (never in the repo).
import https from 'node:https'; import fs from 'node:fs'; import path from 'node:path';
const roots = ['web', '../vectors', '../public/verifier'].map((d) => path.join(import.meta.dirname, d)), dir = process.env.TLS_DIR;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm' };
export const serve = (port = 0) => new Promise((ready) => {
  const server = https.createServer({ key: fs.readFileSync(dir + '/key.pem'), cert: fs.readFileSync(dir + '/cert.pem') }, (q, s) => {
    const name = path.basename(q.url.split('?')[0]) || 'index.html';
    const f = name.endsWith('.witness') ? undefined : roots.map((r) => path.join(r, name)).find((p) => fs.existsSync(p));
    if (!f) return s.writeHead(404).end();
    s.setHeader('content-type', types[path.extname(f)] ?? 'application/octet-stream');
    s.setHeader('strict-transport-security', 'max-age=31536000; includeSubDomains; preload');
    s.setHeader('content-security-policy', "default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; style-src 'unsafe-inline'");
    fs.createReadStream(f).pipe(s);
  }).listen(port, () => ready(server));
});
if (import.meta.main) { const s = await serve(+process.argv[2] || 8443); console.log('https://localhost:' + s.address().port); }
