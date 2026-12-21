// Smoke CDP Studio 3D: template tampil, tambah primitif, pilih,
// boolean Sculta di worker (CSP ketat), render/ekspor tidak error,
// screenshot desktop + mobile 390 + sheet + fullscreen + gelap,
// console error 0, overflow mobile 0.
// Screenshot ke ~/workspace/design-screenshots/studio-3d/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/studio-3d');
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
const port = 12400 + Math.floor(Math.random() * 200);
const proc = spawn(CHROME, ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  `--remote-debugging-port=${port}`, '--window-size=1440,1000', 'about:blank'],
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
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 800));
  return r.result?.result?.value;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (nama) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, nama), Buffer.from(r.result.data, 'base64'));
  console.log('shot', nama);
};
const cek = (nama, nilai) => console.log(nama, JSON.stringify(nilai));

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',
  { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
await sleep(3500);
cek('awal', await evalJs(`({
  status: document.querySelector('[data-status]').textContent,
  objek: document.querySelectorAll('[data-tree-id]').length,
  panel: [...document.querySelectorAll('[data-editor-panel]')].map(p => p.dataset.editorPanel),
  meta: document.querySelector('[data-scene-meta]').textContent,
})`));
await evalJs(`document.querySelector('[data-stage-wrap]').scrollIntoView({block:'center'})`);
await sleep(400);
await shot('desktop-awal.png');

// Tambah kubus + bola, pilih kubus, boolean potong bola.
await evalJs(`document.querySelector('[data-primitive="kubus"]').click()`);
await sleep(700);
await evalJs(`document.querySelector('[data-primitive="bola"]').click()`);
await sleep(700);
cek('tambah', await evalJs(`({
  status: document.querySelector('[data-status]').textContent,
  objek: document.querySelectorAll('[data-tree-id]').length,
  terpilih: document.querySelector('[data-obj-name]').value,
})`));
// Pilih kubus baru (baris kedua terakhir), B = bola (terakhir).
await evalJs(`(() => {
  const items = [...document.querySelectorAll('[data-tree-id]')];
  items[items.length - 2].click();
})()`);
await sleep(400);
await evalJs(`(() => {
  const sel = document.querySelector('[data-boolean-b]');
  sel.selectedIndex = sel.options.length - 1;
  document.querySelector('[data-boolean="potong"]').click();
})()`);
await sleep(5000);
cek('boolean', await evalJs(`({
  status: document.querySelector('[data-status]').textContent,
  objek: [...document.querySelectorAll('[data-tree-id]')].map(b => b.textContent.trim()),
  terpilih: document.querySelector('[data-obj-name]').value,
})`));
await evalJs(`document.querySelector('[data-stage-wrap]').scrollIntoView({block:'center'})`);
await sleep(400);
await shot('desktop-boolean.png');

// Render PNG + ekspor GLB (unduhan headless tidak diverifikasi berkasnya,
// yang dicek status sukses + tanpa error konsol).
await evalJs(`document.querySelector('[data-render-png]').click()`);
await sleep(1500);
cek('render', await evalJs(`document.querySelector('[data-status]').textContent`));
await evalJs(`document.querySelector('[data-export-glb]').click()`);
await sleep(1500);
cek('ekspor', await evalJs(`document.querySelector('[data-status]').textContent`));

// Fullscreen (fallback expanded bila API ditolak headless).
await evalJs(`document.querySelector('[data-ed-fullscreen]').click()`);
await sleep(900);
cek('fullscreen', await evalJs(`({
  fs: !!document.fullscreenElement,
  expanded: document.querySelector('[data-studio3d]').classList.contains('ed-expanded'),
})`));
await shot('desktop-fullscreen.png');
await evalJs(`document.querySelector('[data-ed-fullscreen]').click()`);
await sleep(600);

// Mobile 390 + sheet panel.
await send('Emulation.setDeviceMetricsOverride',
  { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
for (let i = 0; i < 40; i++) {
  await sleep(500);
  const siap = await evalJs(`!!document.querySelector('[data-status]')`).catch(() => false);
  if (siap) break;
}
await sleep(2500);
cek('mobile', await evalJs(`({
  status: document.querySelector('[data-status]')?.textContent,
  overflow: document.documentElement.scrollWidth - 390,
  dock: [...document.querySelectorAll('.ed-dock button')].map(b => b.textContent.trim()),
})`));
await evalJs(`document.querySelector('[data-stage-wrap]').scrollIntoView({block:'start'})`);
await sleep(400);
await shot('mobile-awal.png');
await evalJs(`[...document.querySelectorAll('.ed-dock button')].find(b => b.textContent.trim() === 'Buat')?.click()`);
await sleep(600);
await shot('mobile-sheet-buat.png');
cek('mobile-overflow', await evalJs(`document.documentElement.scrollWidth - 390`));

// Gelap desktop.
await send('Emulation.setDeviceMetricsOverride',
  { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await evalJs(`document.documentElement.classList.add('dark')`);
await sleep(500);
await evalJs(`document.querySelector('[data-stage-wrap]').scrollIntoView({block:'center'})`);
await sleep(300);
await shot('desktop-gelap.png');

cek('consoleErrors', consoleErrors);
ws.close();
proc.kill();
server.close();
if (consoleErrors.length) process.exitCode = 1;
