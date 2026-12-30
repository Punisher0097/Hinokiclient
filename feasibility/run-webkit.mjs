// TLS_DIR=... node run-webkit.mjs <checks> <changed bits> : the same page in WebKitGTK over HTTPS.
// WebKitGTK shares Safari's engine family (WebKit, JavaScriptCore). It is not Safari.
import { spawn } from 'node:child_process'; import { setTimeout as sleep } from 'node:timers/promises'; import { serve } from './serve.mjs';
const [runs = 5, flips = 32, only] = process.argv.slice(2).map(Number);
const server = await serve();
const env = { ...process.env, WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: '1', no_proxy: 'localhost', NO_PROXY: 'localhost' };
delete env.HTTPS_PROXY; delete env.https_proxy; delete env.HTTP_PROXY; delete env.http_proxy; // this browser only ever opens localhost
const driver = spawn('xvfb-run', ['-a', 'WebKitWebDriver', '--port=4555'], { env, detached: true, stdio: 'ignore' });
const call = async (method, url, body) => { const r = await (await fetch('http://127.0.0.1:4555' + url, { method, body: body && JSON.stringify(body) })).json(); if (r.value?.error) throw new Error(JSON.stringify(r.value).slice(0, 500)); return r.value; };
try {
  for (let i = 0; ; i++) try { await call('GET', '/status'); break; } catch (e) { if (i > 40) throw e; await sleep(250); }
  const { sessionId, capabilities } = await call('POST', '/session', { capabilities: { alwaysMatch: { acceptInsecureCerts: true, 'webkitgtk:browserOptions': { binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } });
  const s = '/session/' + sessionId;
  await call('POST', s + '/timeouts', { script: 110000 });
  await call('POST', s + '/url', { url: `https://localhost:${server.address().port}/` });
  console.log('WebKitGTK', capabilities.browserVersion, 'secure context:', await call('POST', s + '/execute/sync', { script: 'return isSecureContext', args: [] }));
  for (const i of only === undefined ? [0, 1] : [only])
    console.log(JSON.stringify(await call('POST', s + '/execute/async', { script: 'const [i,r,f,done]=arguments; measure(CASES[i],r,f).then(done,e=>done({error:e.message}))', args: [i, runs, flips] })));
  await call('DELETE', s);
} finally { process.kill(-driver.pid); server.close(); }
