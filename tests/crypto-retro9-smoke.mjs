// Smoke CDP RETRO-9 kripto B (390px terisi + screenshot desktop/mobile).
// Pakai sesudah build: node tests/crypto-retro9-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || '/tmp/retro9-shots';
mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = normalize(join(DIST, pathname));
  if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file) && existsSync(file + '.html')) file += '.html';
  if (!existsSync(file)) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const port = 9900 + Math.floor(Math.random() * 200);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, '--window-size=1280,900', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('devtools timeout')), 20000);
  proc.stderr.on('data', (d) => { if (String(d).includes('DevTools listening')) { clearTimeout(to); res(); } });
});
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function evalJs(expr) {
  const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) throw new Error('eval: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 600));
  return res.result?.result?.value;
}
async function waitFor(expr, timeout = 60000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if (await evalJs(`Boolean(${expr})`)) return true; await sleep(250); }
  throw new Error('timeout: ' + label + ' :: ' + await evalJs(`document.body.innerText.slice(0,400)`).catch(() => '?'));
}
await send('Page.enable'); await send('Runtime.enable');
async function setViewport(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: w < 600 ? 2 : 1, mobile: w < 600 }); await sleep(450); }
await setViewport(390, 844);
const results = [];
function check(name, ok, detail = '') { results.push(ok); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`); if (!ok) process.exitCode = 1; }
async function goto(slug) { await send('Page.navigate', { url: `${BASE}/tools/${slug}/` }); await waitFor(`document.readyState==='complete'`, 20000, slug); await sleep(800); }
const TOUCH = `(() => { const root=document.querySelector('[data-crypto-tool]'); const bad=[];
  root.querySelectorAll('button,select,input[type=text],input[type=password],input[type=number],input[type=range]').forEach(el=>{
    if(el.type==='hidden'||el.type==='file')return; const r=el.getBoundingClientRect();
    if(!r.width&&!r.height)return; if(r.height<43.5)bad.push((el.id||el.className||el.tagName)+' '+Math.round(r.width)+'x'+Math.round(r.height));});
  const prim=[...root.querySelectorAll('.btn-primary')].filter(e=>e.getBoundingClientRect().height>0);
  return {bad, overflow:document.documentElement.scrollWidth-innerWidth,
    primaryH: prim.length?Math.min(...prim.map(e=>Math.round(e.getBoundingClientRect().height))):0,
    storage: [...Object.keys(localStorage),...Object.keys(sessionStorage)].filter(k=>/secret|password|key|token/i.test(k)).length, keys:[...Object.keys(localStorage)]}; })()`;
async function audit(slug) { const a = await evalJs(TOUCH); check(`${slug}: sentuh≥44 primer≥52 overflow0 storage0`, a.bad.length === 0 && a.overflow <= 0 && (a.primaryH===0||a.primaryH>=52) && a.storage === 0, JSON.stringify(a)); }
async function shots(slug) {
  await evalJs(`document.querySelector('[data-crypto-tool]').scrollIntoView()`); await sleep(400);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('[data-crypto-tool]').scrollIntoView()`); await sleep(500);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}
const setVal = (sel, v) => `(() => { const el=document.querySelector('${sel}'); el.value=${JSON.stringify(v)}; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); return el.value; })()`;
const click = (sel) => `document.querySelector('${sel}').click()`;
const sample = `document.querySelector('[data-crypto-tool] [data-action="sample"]')?.click()`;

// AES
await goto('aes-gcm-encryptor'); await evalJs(sample);
await evalJs(setVal('#aes-password', 'frasa-sandi-panjang-uji-2026!'));
await evalJs(setVal('#aes-password-confirm', 'frasa-sandi-panjang-uji-2026!'));
let info = await evalJs(`document.querySelector('#aes-entropy-fill').style.width + ' ' + document.querySelector('#aes-password-entropy').textContent`);
check('aes: meter entropi hidup', parseFloat(info) > 30, info);
await evalJs(click('#aes-run'));
await waitFor(`document.querySelector('[data-aes-result] .r9-segbar')`, 60000, 'aes envelope');
info = await evalJs(`document.querySelector('[data-aes-result]').innerText.slice(0,220)`);
check('aes: envelope tersegmentasi salt/IV/tag', /Salt PBKDF2 16 B/.test(info) && /Tag autentikasi 16 B/.test(info), info.replace(/\n/g, ' '));
await audit('aes-gcm-encryptor'); await shots('aes-gcm-encryptor');

// Key pair (Ed25519 cepat; RSA tetap tombol)
await goto('key-pair-generator'); await evalJs(click('#keygen-run'));
await waitFor(`!document.querySelector('[data-keygen-hero]').hidden`, 60000, 'keygen hero');
info = await evalJs(`document.querySelector('[data-keygen-hero]').innerText + ' || ' + document.querySelector('[data-keygen-jwk]').innerText.slice(0,120)`);
check('keypair: hero algoritma/fingerprint + chip JWK', /Ed25519/.test(info) && /kty:/.test(info), info.replace(/\n/g, ' '));
await audit('key-pair-generator'); await shots('key-pair-generator');

// PQ
await goto('post-quantum-key-generator');
await waitFor(`document.querySelectorAll('[data-pq-bars] .r9-bar-row').length>=6`, 60000, 'pq bars');
await evalJs(click('#pq-keygen'));
await waitFor(`document.querySelector('[data-pq-public] .r9-segbar')`, 60000, 'pq key');
await evalJs(click('[data-pq-fmt="hex"]'));
info = await evalJs(`document.querySelector('[data-pq-fmt="hex"]').getAttribute('aria-pressed') + ' ' + document.querySelector('[data-pq-bars]').innerText.replace(/\\n/g,' ') + ' ' + document.querySelector('[data-pq-public]').innerText.slice(0,100)`);
check('pq: batang vs RSA + toggle hex aria-pressed + tersegmentasi', info.startsWith('true') && /RSA-2048/.test(info) && /Hex/.test(info), info);
await audit('post-quantum-key-generator'); await shots('post-quantum-key-generator');

// Password hash
await goto('password-hash-generator');
await evalJs(setVal('#pw-password', 'sandi-uji-retro9'));
await evalJs(`[...document.querySelectorAll('[data-chip]')].find(b=>b.value==='kuat').click()`);
info = await evalJs(`document.querySelector('#pw-memory').value + '/' + document.querySelector('#pw-time').value`);
check('pw: preset Kuat menyinkronkan slider+input', info === '65536/3', info);
await evalJs(`[...document.querySelectorAll('[data-chip]')].find(b=>b.value==='owasp').click()`);
await evalJs(click('#pw-run'));
await waitFor(`document.querySelector('[data-pw-result] .r9-segbar')`, 90000, 'phc');
info = await evalJs(`document.querySelector('[data-pw-result]').innerText.slice(0,240)`);
check('pw: PHC terurai berwarna m/t/p/salt/hash', /Memori \(19\.0 MiB\): m=19456/.test(info) && /Hash:/.test(info), info.replace(/\n/g, ' '));
await audit('password-hash-generator'); await shots('password-hash-generator');

// Base
await goto('base-encoder-decoder'); await evalJs(sample);
await waitFor(`document.querySelectorAll('[data-base-cards] .r9-card').length===6`, 60000, 'base cards');
info = await evalJs(`[...document.querySelectorAll('[data-base-cards] .r9-card')].map(c=>c.querySelector('h4').textContent+':'+c.querySelector('code').textContent.slice(0,16)).join(' | ') + ' || ' + document.querySelector('[data-base-result]').innerText.slice(-80)`);
check('base: 6 kartu hidup + batang ekspansi', /base64:SGVsbG8/.test(info) && /×/.test(info), info);
await audit('base-encoder-decoder'); await shots('base-encoder-decoder');

// UUID
await goto('uuid-ulid-nanoid-generator');
await waitFor(`document.querySelectorAll('[data-id-row]').length>=10 && document.querySelector('[data-id-inspector] .r9-segbar')`, 60000, 'uuid live');
await evalJs(click('#uuid-kind-ulid'));
await waitFor(`document.querySelector('[data-id-inspector]').innerText.includes('ULID')`, 60000, 'ulid anatomy');
info = await evalJs(`document.querySelector('[data-id-inspector]').innerText.replace(/\\n/g,' ').slice(0,200)`);
check('uuid: regenerasi hidup ULID + inspektor anatomi', /Timestamp 48 bit/.test(info), info);
await audit('uuid-ulid-nanoid-generator'); await shots('uuid-ulid-nanoid-generator');

// X509 live
await goto('x509-csr-decoder'); await evalJs(sample);
await waitFor(`document.querySelector('[data-x509d-summary] .r9-timeline')`, 90000, 'x509 timeline');
info = await evalJs(`document.querySelector('[data-x509d-summary]').innerText.replace(/\\n/g,' ').slice(0,260) + ' || ' + [...document.querySelectorAll('[data-x509d-sections] .r9-chip')].map(c=>c.textContent).join(',')`);
check('x509: decode hidup + linimasa + chip SAN', /hari tersisa|Kedaluwarsa|Belum berlaku/.test(info) && /DNS:/.test(info), info);
await audit('x509-csr-decoder'); await shots('x509-csr-decoder');

// SSH live + randomart + compare
await goto('ssh-fingerprint-inspector'); await evalJs(sample);
await waitFor(`document.querySelector('.r9-art')`, 90000, 'ssh art');
const fp = await evalJs(`document.querySelector('[data-sshfp-results] code').textContent`);
await evalJs(setVal('#sshfp-compare', fp));
info = await evalJs(`document.querySelector('[data-sshfp-results]').innerText.slice(0,200)`);
check('ssh: randomart + chip COCOK hidup', /COCOK/.test(info), info.replace(/\n/g, ' '));
await audit('ssh-fingerprint-inspector'); await shots('ssh-fingerprint-inspector');

// HMAC tab + diff
await goto('hmac-generator'); await evalJs(click('#hmac-rfc-sample'));
await waitFor(`document.querySelector('[data-hmac-result] .r9-code')`, 60000, 'hmac');
const hex = await evalJs(`document.querySelector('[data-hmac-result] .r9-code').textContent.trim()`);
await evalJs(click('#hmac-mode-verify'));
await evalJs(setVal('#hmac-expected', hex.slice(0, -2) + (hex.endsWith('00') ? 'ff' : '00')));
await waitFor(`document.querySelector('[data-hmac-result] .r9-diff-bad')`, 60000, 'hmac diff');
await evalJs(`[...document.querySelectorAll('[data-hmac-result] [data-fmt]')].find(b=>b.dataset.fmt==='b64').click()`);
info = await evalJs(`document.querySelector('[data-hmac-result]').innerText.replace(/\\n/g,' ').slice(0,220)`);
check('hmac: tab Base64 + strip + sorot diff', /Base64/.test(info) && /HMAC-SHA256/.test(info), info);
await audit('hmac-generator'); await shots('hmac-generator');

console.log(`\nRETRO-9 smoke: ${results.filter(Boolean).length}/${results.length} lolos · shots ${SHOTS}`);
ws.close(); proc.kill(); server.close();
