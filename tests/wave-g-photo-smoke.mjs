// Smoke CDP Wave G chunk 1: Photo Editor lurus/perspektif/kuas/
// penghapus/bingkai. Interaksi pointer nyata di kanvas contoh,
// screenshot desktop + mobile 390 + fullscreen, console error 0,
// overflow mobile 0. Screenshot ke
// ~/workspace/design-screenshots/wave-g-photo/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/wave-g-photo');
mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.mjs': 'text/javascript' };
const server = createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = normalize(join(DIST, pathname));
  if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self' blob: data:; font-src 'self' data:; frame-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'" });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const port = 12100 + Math.floor(Math.random() * 200);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu',
  `--remote-debugging-port=${port}`, '--window-size=1280,1000', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] });
await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('devtools timeout')), 20000);
  proc.stderr.on('data', (d) => {
    if (String(d).includes('DevTools listening')) { clearTimeout(to); res(); }
  });
});
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0; const pending = new Map(); const consoleErrors = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    consoleErrors.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
  }
  if (m.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(m.params.exceptionDetails?.exception?.description ?? 'exception');
  }
};
const send = (method, params = {}) => new Promise((resolve) => {
  const id = ++seq; pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params }));
});
const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 600));
  return r.result?.result?.value;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',
  { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${BASE}/tools/photo-editor/` });
await sleep(1800);

const hasil = {};
const cek = (nama, nilai) => { hasil[nama] = nilai; console.log(nama, JSON.stringify(nilai)); };
const rectKanvas = () => evalJs(`(() => { const r = document.querySelector('[data-pe-kanvas]').getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`);
const mouse = async (type, x, y) => {
  await send('Input.dispatchMouseEvent',
    { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
};
const seret = async (x1, y1, x2, y2, langkah = 8) => {
  await mouse('mousePressed', x1, y1);
  for (let i = 1; i <= langkah; i++) {
    await mouse('mouseMoved', x1 + (x2 - x1) * i / langkah, y1 + (y2 - y1) * i / langkah);
    await sleep(30);
  }
  await mouse('mouseReleased', x2, y2);
  await sleep(250);
};
const shot = async (nama) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, nama), Buffer.from(r.result.data, 'base64'));
  console.log('shot', nama);
};

cek('awal', await evalJs(`({ status: document.querySelector('[data-pe-status]').textContent,
  alat: [...document.querySelectorAll('button[data-pe-alat]')].map(b => b.dataset.peAlat),
  panel: [...document.querySelectorAll('[data-editor-panel]')].map(p => p.dataset.editorPanel) })`));

// 1. Luruskan 6 derajat + panduan grid.
await evalJs(`(() => { const i = document.querySelector('[data-pe-lurus]');
  i.value = 6; i.dispatchEvent(new Event('input', { bubbles: true }));
  i.dispatchEvent(new Event('change', { bubbles: true }));
  const g = document.querySelector('[data-pe-panduan]');
  g.checked = true; g.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await sleep(400);
cek('lurus', await evalJs(`({ nilai: document.querySelector('[data-pe-lurus-nilai]').textContent,
  status: document.querySelector('[data-pe-status]').textContent })`));
await evalJs(`document.querySelector('[data-pe-kanvas]').scrollIntoView({block:'center'})`);
await sleep(300);
await shot('desktop-lurus-grid.png');

// 2. Perspektif: seret sudut kiri-atas ke dalam.
await evalJs(`document.querySelector('[data-pe-alat="perspektif"]').click()`);
await sleep(300);
let r = await rectKanvas();
await seret(r.x + 4, r.y + 4, r.x + r.w * 0.16, r.y + r.h * 0.14);
r = await rectKanvas();
await seret(r.x + r.w - 4, r.y + 4, r.x + r.w * 0.9, r.y + r.h * 0.1);
cek('perspektif', await evalJs(`({ status: document.querySelector('[data-pe-status]').textContent,
  undoAktif: !document.querySelector('[data-pe-undo]').disabled })`));
await shot('desktop-perspektif.png');

// 3. Kuas: coret garis merah melengkung.
await evalJs(`document.querySelector('[data-pe-alat="kuas"]').click()`);
await sleep(200);
r = await rectKanvas();
await mouse('mousePressed', r.x + r.w * 0.2, r.y + r.h * 0.75);
for (let i = 1; i <= 10; i++) {
  await mouse('mouseMoved', r.x + r.w * (0.2 + 0.05 * i),
    r.y + r.h * (0.75 - 0.18 * Math.sin(i / 10 * Math.PI)));
  await sleep(30);
}
await mouse('mouseReleased', r.x + r.w * 0.7, r.y + r.h * 0.75);
await sleep(300);
cek('kuas', await evalJs(`({ status: document.querySelector('[data-pe-status]').textContent,
  layer: [...document.querySelectorAll('.pe-baris-nama')].map(b => b.textContent) })`));

// 4. Penghapus: hapus tengah coretan.
await evalJs(`document.querySelector('[data-pe-alat="penghapus"]').click()`);
await sleep(200);
r = await rectKanvas();
await seret(r.x + r.w * 0.42, r.y + r.h * 0.58, r.x + r.w * 0.52, r.y + r.h * 0.6);
cek('penghapus', await evalJs(`document.querySelector('[data-pe-status]').textContent`));

// 5. Bingkai polaroid + matikan grid, alat pilih.
await evalJs(`(() => { document.querySelector('[data-pe-bingkai-jenis="polaroid"]').click();
  const g = document.querySelector('[data-pe-panduan]');
  g.checked = false; g.dispatchEvent(new Event('change', { bubbles: true }));
  document.querySelector('[data-pe-alat="pilih"]').click(); })()`);
await sleep(400);
cek('bingkai', await evalJs(`document.querySelector('[data-pe-status]').textContent`));
await shot('desktop-hasil.png');

// 6. Undo bingkai, redo.
await evalJs(`document.querySelector('[data-pe-undo]').click()`);
await sleep(300);
cek('undo', await evalJs(`document.querySelector('[data-pe-status]').textContent`));
await evalJs(`document.querySelector('[data-pe-redo]').click()`);
await sleep(300);
cek('redo', await evalJs(`document.querySelector('[data-pe-status]').textContent`));

// 7. Ekspor PNG resolusi penuh: tangkap unduhan lewat blob URL.
cek('ekspor', await evalJs(`(async () => {
  const asli = URL.createObjectURL.bind(URL);
  let blobInfo = null;
  URL.createObjectURL = (b) => { blobInfo = { type: b.type, size: b.size }; return asli(b); };
  document.querySelector('[data-pe-unduh-png]').click();
  await new Promise(r => setTimeout(r, 1200));
  URL.createObjectURL = asli;
  return { blobInfo, status: document.querySelector('[data-pe-status]').textContent };
})()`));

// 8. Fullscreen (API atau fallback expanded).
await evalJs(`window.scrollTo(0, 0)`);
await sleep(200);
await evalJs(`document.querySelector('[data-ed-fullscreen]').click()`);
await sleep(700);
cek('fullscreen', await evalJs(`({ fs: !!document.fullscreenElement,
  expanded: document.querySelector('[data-editor-root]').classList.contains('ed-expanded') })`));
await shot('desktop-fullscreen.png');
await evalJs(`document.querySelector('[data-ed-fullscreen]').click()`);
await sleep(500);

// 9. Mobile 390: overflow, dock panel, alat kuas sentuh.
await send('Emulation.setDeviceMetricsOverride',
  { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: `${BASE}/tools/photo-editor/` });
await sleep(1800);
cek('mobile', await evalJs(`({ overflow: document.documentElement.scrollWidth - 390,
  dock: [...document.querySelectorAll('.ed-dock button')].map(b => b.textContent),
  rail: [...document.querySelectorAll('button[data-pe-alat]')].map(b => b.textContent.trim()) })`));
await evalJs(`document.querySelector('[data-pe-kanvas]').scrollIntoView({block:'center'})`);
await sleep(300);
await shot('mobile-awal.png');
// Buka sheet Kuas dari dock lalu coret dengan sentuh.
await evalJs(`[...document.querySelectorAll('.ed-dock button')].find(b => b.textContent === 'Kuas').click()`);
await sleep(500);
await shot('mobile-sheet-kuas.png');
await evalJs(`document.querySelector('[data-pe-alat-panel="kuas"]').click()`);
await evalJs(`[...document.querySelectorAll('.ed-dock button')].find(b => b.textContent === 'Kuas').click()`);
await sleep(400);
r = await rectKanvas();
await send('Input.dispatchTouchEvent', { type: 'touchStart',
  touchPoints: [{ x: r.x + r.w * 0.25, y: r.y + r.h * 0.7, id: 1 }] });
for (let i = 1; i <= 6; i++) {
  await send('Input.dispatchTouchEvent', { type: 'touchMove',
    touchPoints: [{ x: r.x + r.w * (0.25 + 0.08 * i), y: r.y + r.h * 0.7, id: 1 }] });
  await sleep(40);
}
await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await sleep(400);
cek('mobileCoret', await evalJs(`({ status: document.querySelector('[data-pe-status]').textContent,
  layer: [...document.querySelectorAll('.pe-baris-nama')].map(b => b.textContent) })`));
await shot('mobile-coret.png');

console.log('consoleErrors', JSON.stringify(consoleErrors));
ws.close(); proc.kill(); server.close();
const gagal = consoleErrors.length
  || !String(hasil.lurus?.status).includes('lurus 6')
  || !String(hasil.perspektif?.status).includes('perspektif aktif')
  || !hasil.kuas?.layer?.some((n) => n.includes('Coretan'))
  || !String(hasil.bingkai).includes('bingkai polaroid')
  || !hasil.ekspor?.blobInfo
  || hasil.mobile?.overflow > 0
  || !hasil.mobileCoret?.layer?.some((n) => n.includes('Coretan'));
console.log(gagal ? 'SMOKE GAGAL' : 'SMOKE OK');
process.exit(gagal ? 1 : 0);
