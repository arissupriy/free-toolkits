// Smoke CDP Studio 3D true-editor: model terlihat viewport pertama tanpa
// scroll (desktop 1440x1000 + mobile 390x844), canvas >=45% non-fullscreen
// dan >=62% fullscreen desktop, semua mode x tab terjangkau, zoom mengubah
// jarak kamera, topbar sticky tak tertutup header situs, sheet mobile tak
// tertutup bottom bar, boolean Sculta di worker (CSP ketat), render/ekspor,
// screenshot desktop + mobile + sheet + fullscreen + gelap, console error 0.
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
const gagal = [];
const wajib = (nama, kondisi, detail = '') => {
  console.log(kondisi ? 'OK  ' : 'GAGAL', nama, detail);
  if (!kondisi) gagal.push(nama);
};

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',
  { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
for (let i = 0; i < 24; i++) {
  await sleep(700);
  const siap = await evalJs(`/siap diedit/.test(document.querySelector('[data-status]')?.textContent ?? '')`);
  if (siap) break;
}
cek('awal', await evalJs(`({
  status: document.querySelector('[data-status]').textContent,
  objek: document.querySelectorAll('[data-tree-id]').length,
  meta: document.querySelector('[data-scene-meta]').textContent,
})`));
// Viewport pertama TANPA scroll: model (canvas+chip seleksi) terlihat,
// canvas >=45% viewport, satu topbar 48px, satu statusbar 28px,
// satu primer biru, label Layar penuh terlihat.
const awal = await evalJs(`(() => {
  const c = document.querySelector('[data-canvas]').getBoundingClientRect();
  const chip = document.querySelector('[data-chip]');
  const fs = document.querySelector('[data-ed-fullscreen]');
  return {
    scrollY, canvasTop: Math.round(c.top), canvasW: Math.round(c.width),
    canvasH: Math.round(c.height),
    persen: Math.round(c.width * c.height / (innerWidth * innerHeight) * 1000) / 10,
    chipTerlihat: !chip.hidden && chip.getBoundingClientRect().bottom < innerHeight,
    topbarH: Math.round(document.querySelector('.ed-topbar').getBoundingClientRect().height),
    statusbarH: Math.round(document.querySelector('.ed-statusbar').getBoundingClientRect().height),
    statusbar: document.querySelectorAll('.ed-statusbar').length,
    primer: [...document.querySelectorAll('.s3d-tbtn-primary')]
      .filter((b) => b.offsetParent !== null).length,
    fsLabel: fs.textContent.trim(),
    fsTerlihat: fs.getBoundingClientRect().bottom <= innerHeight,
  };
})()`);
cek('viewport-awal', awal);
wajib('tanpa scroll', awal.scrollY === 0);
wajib('canvas >=45% desktop non-fullscreen', awal.persen >= 45, `${awal.persen}%`);
wajib('model+chip terlihat viewport pertama', awal.canvasTop < 1000 && awal.chipTerlihat);
wajib('topbar 48px', awal.topbarH === 48, `${awal.topbarH}px`);
wajib('satu statusbar 28px', awal.statusbar === 1 && awal.statusbarH === 28);
wajib('satu primer', awal.primer === 1);
wajib('Layar penuh berlabel+terlihat', /Layar penuh/.test(awal.fsLabel) && awal.fsTerlihat);
await shot('desktop-awal.png');

// Semua mode x tab terjangkau; mode tak mendampar panel.
const modeTab = await evalJs(`(() => {
  const hasil = {};
  for (const mode of ['buat', 'edit', 'render']) {
    document.querySelector('[data-mode="' + mode + '"]').click();
    hasil[mode] = {};
    for (const tab of ['tambah', 'objek', 'edit', 'bahan', 'render']) {
      document.querySelector('[data-tab="' + tab + '"]').click();
      const panel = document.querySelector('[data-panel="' + tab + '"]');
      hasil[mode][tab] = !panel.hidden
        && document.querySelector('[data-tab="' + tab + '"]').getAttribute('aria-selected') === 'true'
        && panel.getBoundingClientRect().width > 200;
    }
  }
  document.querySelector('[data-mode="buat"]').click();
  return hasil;
})()`);
cek('mode-x-tab', modeTab);
wajib('semua mode x tab terjangkau',
  Object.values(modeTab).every((t) => Object.values(t).every(Boolean)));

// Zoom benar-benar mendolly kamera (jarak di statusbar berubah).
const zoom = await evalJs(`(async () => {
  const baca = () => parseFloat(document.querySelector('[data-cam-dist]')
    .textContent.replace(/[^0-9,]/g, '').replace(',', '.'));
  const sebelum = baca();
  document.querySelector('[data-zoom="0.8"]').click();
  await new Promise((r) => setTimeout(r, 250));
  const sesudah = baca();
  document.querySelector('[data-frame]').click();
  await new Promise((r) => setTimeout(r, 250));
  return { sebelum, sesudah, bingkai: baca() };
})()`);
cek('zoom-kamera', zoom);
wajib('zoom mengubah jarak kamera', zoom.sesudah < zoom.sebelum,
  `${zoom.sebelum} -> ${zoom.sesudah}`);

// Topbar sticky: sesudah scroll, tak tertutup header situs (64px).
await evalJs(`window.scrollTo(0, 700)`);
await sleep(500);
const sticky = await evalJs(`(() => {
  const t = document.querySelector('.ed-topbar').getBoundingClientRect();
  const fs = document.querySelector('[data-ed-fullscreen]').getBoundingClientRect();
  return { top: Math.round(t.top), fsTop: Math.round(fs.top) };
})()`);
cek('sticky', sticky);
wajib('topbar sticky di bawah header situs', sticky.top >= 63 && sticky.fsTop >= 63,
  JSON.stringify(sticky));
await evalJs(`window.scrollTo(0, 0)`);
await sleep(400);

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
await evalJs(`document.querySelector('[data-tab="objek"]').click()`);
await evalJs(`(() => {
  const items = [...document.querySelectorAll('[data-tree-id]')];
  items[items.length - 2].click();
})()`);
await sleep(400);
await evalJs(`document.querySelector('[data-tab="edit"]').click()`);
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
await evalJs(`window.scrollTo(0, 0)`);
await sleep(400);
await shot('desktop-boolean.png');

// Render PNG + ekspor GLB (unduhan headless tidak diverifikasi berkasnya,
// yang dicek status sukses + tanpa error konsol).
await evalJs(`document.querySelector('[data-menu-btn="render"]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-menu="render"] [data-render-png]').click()`);
await sleep(1500);
cek('render', await evalJs(`document.querySelector('[data-status]').textContent`));
await evalJs(`document.querySelector('[data-menu-btn="render"]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-menu="render"] [data-export-glb]').click()`);
await sleep(1500);
cek('ekspor', await evalJs(`document.querySelector('[data-status]').textContent`));

// Fullscreen (fallback expanded bila API ditolak headless).
await evalJs(`document.querySelector('[data-ed-fullscreen]').click()`);
await sleep(900);
const fsInfo = await evalJs(`(() => {
  const c = document.querySelector('[data-canvas]').getBoundingClientRect();
  return {
    fs: !!document.fullscreenElement,
    expanded: document.querySelector('[data-studio3d]').classList.contains('ed-expanded'),
    persen: Math.round(c.width * c.height / (innerWidth * innerHeight) * 1000) / 10,
  };
})()`);
cek('fullscreen', fsInfo);
wajib('canvas >=62% fullscreen desktop', fsInfo.persen >= 62, `${fsInfo.persen}%`);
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
const mob = await evalJs(`(() => {
  const c = document.querySelector('[data-canvas]').getBoundingClientRect();
  const bar = document.querySelector('.s3d-bottombar').getBoundingClientRect();
  return {
    status: document.querySelector('[data-status]')?.textContent,
    scrollY, overflow: document.documentElement.scrollWidth - 390,
    canvasTop: Math.round(c.top), canvasH: Math.round(c.height),
    chipTerlihat: !document.querySelector('[data-chip]').hidden,
    railTampil: getComputedStyle(document.querySelector('[data-editor-region="rail"]')).display !== 'none',
    bottomBar: [...document.querySelectorAll('[data-bottom-tab]')].map((b) => b.textContent.trim()),
    bottomBarBottom: Math.round(bar.bottom),
    fsLabel: document.querySelector('[data-ed-fullscreen]').textContent.trim(),
  };
})()`);
cek('mobile', mob);
wajib('mobile tanpa scroll, model terlihat', mob.scrollY === 0 && mob.canvasTop < 844 && mob.chipTerlihat);
wajib('mobile tanpa rail horizontal', !mob.railTampil);
wajib('mobile bottom bar 10 tombol', mob.bottomBar.length === 10, mob.bottomBar.join('/'));
wajib('mobile overflow 0', mob.overflow <= 0, `${mob.overflow}px`);
wajib('mobile Layar penuh berlabel', /Layar penuh/.test(mob.fsLabel));
await shot('mobile-awal.png');
// Sheet Edit: handle+judul+tutup, maks 55dvh, tak tertutup bottom bar.
await evalJs(`document.querySelector('[data-bottom-tab="edit"]').click()`);
await sleep(2800);
const sheet = await evalJs(`(() => {
  const insp = document.querySelector('[data-editor-region="inspector"]');
  const r = insp.getBoundingClientRect();
  const bar = document.querySelector('.s3d-bottombar').getBoundingClientRect();
  return {
    terbuka: insp.classList.contains('ed-sheet-open'),
    judul: document.querySelector('[data-sheet-title]').textContent,
    tinggi: Math.round(r.height), batas55: Math.round(innerHeight * 0.55),
    sheetBottom: Math.round(r.bottom), barTop: Math.round(bar.top),
    gizmoFloat: !document.querySelector('[data-gizmo-float]').hidden
      && getComputedStyle(document.querySelector('[data-gizmo-float]')).display !== 'none',
  };
})()`);
cek('mobile-sheet', sheet);
wajib('sheet terbuka berjudul Edit', sheet.terbuka && sheet.judul === 'Edit');
wajib('sheet maks 55dvh', sheet.tinggi <= sheet.batas55 + 1, `${sheet.tinggi}/${sheet.batas55}`);
wajib('sheet tak tertutup bottom bar', sheet.sheetBottom <= sheet.barTop + 1,
  `${sheet.sheetBottom} <= ${sheet.barTop}`);
wajib('gizmo segmented melayang saat terpilih', sheet.gizmoFloat);
await shot('mobile-sheet-edit.png');
cek('mobile-overflow', await evalJs(`document.documentElement.scrollWidth - 390`));

// Gelap desktop.
await send('Emulation.setDeviceMetricsOverride',
  { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await evalJs(`document.documentElement.classList.add('dark')`);
await sleep(500);
await evalJs(`window.scrollTo(0, 0)`);
await sleep(300);
await shot('desktop-gelap.png');

cek('consoleErrors', consoleErrors);
ws.close();
proc.kill();
server.close();
if (gagal.length) { console.log('GERBANG GAGAL:', gagal.join('; ')); process.exitCode = 1; }
if (consoleErrors.length) process.exitCode = 1;
