// Smoke CDP Wave B2: dokumen-bisnis-umkm, pdf-atur-halaman-pro,
// audio-joiner-silence — interaksi nyata + screenshot desktop/mobile/
// fullscreen ke ~/workspace/design-screenshots/jellykit-wave-b2/.
// Pakai sesudah build: node tests/jellykit-wave-b2-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/jellykit-wave-b2');
mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.pdf': 'application/pdf', '.mjs': 'text/javascript' };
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
let seq = 0; const pending = new Map(); const exceptions = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.method === 'Runtime.exceptionThrown') exceptions.push(JSON.stringify(msg.params.exceptionDetails).slice(0, 300));
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
};
const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function evalJs(expr) {
  const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) throw new Error('eval: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 600));
  return res.result?.result?.value;
}
async function waitFor(expr, timeout = 45000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if (await evalJs(`Boolean(${expr})`)) return true; await sleep(250); }
  throw new Error('timeout menunggu: ' + label);
}
await send('Page.enable'); await send('Runtime.enable');
async function setViewport(width, height) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: width < 600 ? 2 : 1, mobile: width < 600 });
  await sleep(450);
}
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) process.exitCode = 1;
}
async function goto(path) {
  await send('Page.navigate', { url: BASE + path });
  await waitFor(`document.readyState === 'complete'`, 20000, 'load ' + path);
  await sleep(800);
}
async function shot(name) {
  const cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, name), Buffer.from(cap.result.data, 'base64'));
  console.log('  📸', name);
}
async function audit(slug, rootSel) {
  const a = await evalJs(`(() => {
    const root = document.querySelector('${rootSel}');
    const bad = [];
    root.querySelectorAll('button, select, input:not([type=file]):not([type=checkbox])').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) return;
      if (el.closest('[data-editor-region="inspector"]') && innerWidth <= 900) return; // sheet tertutup
      if (r.height < 43.5) bad.push((el.textContent || el.tagName).trim().slice(0, 24) + ' ' + Math.round(r.height));
    });
    return { bad: bad.slice(0, 6), overflow: document.documentElement.scrollWidth - innerWidth };
  })()`);
  check(`${slug}: sentuh ≥44 + overflow 0 @${await evalJs('innerWidth')}`, a.bad.length === 0 && a.overflow <= 1, JSON.stringify(a));
}
async function fullscreenShot(slug, rootSel) {
  await evalJs(`document.querySelector('${rootSel} [data-ed-fullscreen]').click()`);
  await sleep(900);
  const active = await evalJs(`document.fullscreenElement !== null || document.querySelector('${rootSel}').classList.contains('ed-expanded')`);
  check(`${slug}: fullscreen/expanded aktif`, active === true);
  await shot(`${slug}-fullscreen.png`);
  await evalJs(`document.querySelector('${rootSel} [data-ed-fullscreen]').click()`);
  await sleep(600);
}

// --- 1. Dokumen Bisnis UMKM ---
await setViewport(1280, 900);
await goto('/tools/dokumen-bisnis-umkm/');
await evalJs(`localStorage.clear(); location.reload()`);
await sleep(1200);
await waitFor(`document.querySelector('[data-preview]')?.textContent.includes('SURAT PENAWARAN')`);
check('dokumen: pratinjau penawaran + total chip', await evalJs(`document.querySelector('[data-total-chip]').textContent.includes('Rp')`));
await evalJs(`document.querySelector('[data-dokumen-bisnis]').scrollIntoView()`);
await sleep(400);
await shot('dokumen-bisnis-umkm-desktop.png');
await audit('dokumen-bisnis-umkm', '[data-dokumen-bisnis]');
await evalJs(`document.querySelector('[data-jenis="surat-jalan"]').click()`);
await sleep(400);
check('dokumen: surat jalan tanpa harga', await evalJs(`!document.querySelector('[data-preview]').textContent.includes('Harga satuan') && document.querySelector('[data-preview]').textContent.includes('SURAT JALAN')`));
await evalJs(`document.querySelector('[data-jenis="credit-note"]').click()`);
await sleep(300);
check('dokumen: credit note total kredit', await evalJs(`document.querySelector('[data-preview]').textContent.includes('Total kredit')`));
await evalJs(`document.documentElement.classList.add('dark')`);
await sleep(300);
await shot('dokumen-bisnis-umkm-dark.png');
await evalJs(`document.documentElement.classList.remove('dark'); document.querySelector('[data-jenis="penawaran"]').click()`);
await fullscreenShot('dokumen-bisnis-umkm', '[data-dokumen-bisnis]');
await setViewport(390, 844);
await evalJs(`document.querySelector('[data-dokumen-bisnis]').scrollIntoView()`);
await sleep(500);
await shot('dokumen-bisnis-umkm-mobile.png');
await audit('dokumen-bisnis-umkm', '[data-dokumen-bisnis]');

// --- 2. PDF Atur Halaman Pro ---
await setViewport(1280, 900);
await goto('/tools/pdf-atur-halaman-pro/');
await evalJs(`document.querySelector('[data-sample]').click()`);
await waitFor(`document.querySelectorAll('[data-grid] .ppx-page').length === 8`, 45000, 'thumbnail contoh');
check('pdf-pro: 8 thumbnail contoh tampil', true);
check('pdf-pro: pratinjau N-up 2 lembar', await evalJs(`document.querySelector('[data-nup-preview]').textContent.includes('2 lembar')`));
await evalJs(`document.querySelector('[data-pdf-pro]').scrollIntoView()`);
await sleep(400);
await shot('pdf-atur-halaman-pro-desktop.png');
await audit('pdf-atur-halaman-pro', '[data-pdf-pro]');
await evalJs(`document.querySelector('[data-inspector]')?.scrollIntoView(); document.querySelectorAll('[data-run]')[1].click()`);
await waitFor(`document.querySelector('[data-result] a') !== null`, 45000, 'hasil N-up');
check('pdf-pro: N-up hasil unduhan 2 halaman', await evalJs(`document.querySelector('[data-result] a').textContent.includes('2 halaman')`),
  await evalJs(`document.querySelector('[data-status]').textContent`));
await fullscreenShot('pdf-atur-halaman-pro', '[data-pdf-pro]');
await setViewport(390, 844);
await evalJs(`document.querySelector('[data-pdf-pro]').scrollIntoView()`);
await sleep(500);
await shot('pdf-atur-halaman-pro-mobile.png');
await audit('pdf-atur-halaman-pro', '[data-pdf-pro]');

// --- 3. Audio Joiner & Silence ---
await setViewport(1280, 900);
await goto('/tools/audio-joiner-silence/');
await evalJs(`document.querySelector('[data-sample]').click()`);
await sleep(700);
check('audio: contoh 2 klip + chip durasi', await evalJs(`document.querySelector('[data-duration-chip]').textContent.includes('2 klip')`),
  await evalJs(`document.querySelector('[data-duration-chip]').textContent`));
check('audio: segmen senyap terdeteksi', await evalJs(`document.querySelector('[data-silence-stats]').textContent.includes('segmen senyap')`),
  await evalJs(`document.querySelector('[data-silence-stats]').textContent`));
await evalJs(`document.querySelector('[data-audio-joiner]').scrollIntoView()`);
await sleep(400);
await shot('audio-joiner-silence-desktop.png');
await audit('audio-joiner-silence', '[data-audio-joiner]');
await fullscreenShot('audio-joiner-silence', '[data-audio-joiner]');
await setViewport(390, 844);
await evalJs(`document.querySelector('[data-audio-joiner]').scrollIntoView()`);
await sleep(500);
await shot('audio-joiner-silence-mobile.png');
await audit('audio-joiner-silence', '[data-audio-joiner]');

check('tanpa exception runtime', exceptions.length === 0, exceptions.join(' | '));
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} cek lolos; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
