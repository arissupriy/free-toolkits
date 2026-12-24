// Smoke CDP Studio 3D Advanced Fase 9: sculpt ringan + cat verteks.
// Bola ditambah -> masuk sculpt -> coretan kembungkan mengubah geometri
// (status + info segitiga/verteks dicat terukur) -> cat warna -> undo
// per coretan -> redo -> remesh target -> ekspor GLB/STL -> analyzer
// tetap jalan -> mobile 390px sheet jempol + tab tetap 10 -> EN.
// Screenshot ke ~/workspace/design-screenshots/studio-advanced/fase9/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/studio-advanced/fase9');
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
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; worker-src 'self' data: blob:; connect-src 'self' blob: data:; font-src 'self' data:; frame-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'" });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const port = 12900 + Math.floor(Math.random() * 200);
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
const status = () => evalJs(`document.querySelector('.s3d-status').textContent`);
const dragCanvas = async (dx = 90, dy = 30, yFrac = 0.5) => {
  const rect = await evalJs(`(() => { const r = document.querySelector('[data-canvas]').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height * ${yFrac} }; })()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rect.x - dx / 2, y: rect.y - dy / 2, button: 'left', clickCount: 1 });
  for (let i = 1; i <= 8; i++) {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved',
      x: rect.x - dx / 2 + (dx * i) / 8, y: rect.y - dy / 2 + (dy * i) / 8, button: 'left' });
    await sleep(60);
  }
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rect.x + dx / 2, y: rect.y + dy / 2, button: 'left', clickCount: 1 });
  await sleep(900);
};

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',
  { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
for (let i = 0; i < 24; i++) {
  await sleep(700);
  if (await evalJs(`/siap diedit/.test(document.querySelector('[data-status]')?.textContent ?? '')`)) break;
}

// Mulai kosong, tambah bola (tengah panggung), bingkai, masuk sculpt.
await evalJs(`document.querySelector('[data-template="kosong"]').click()`);
await sleep(900);
await evalJs(`document.querySelector('[data-primitive="bola"]').click()`);
await sleep(900);
await evalJs(`document.querySelector('[data-frame]').click()`);
await sleep(400);
await evalJs(`document.querySelector('[data-tab="edit"]').click()`);
await sleep(300);
cek('entri-sculpt', await evalJs(`({
  info: document.querySelector('[data-sculpt-entry-info]').textContent,
  tombolAktif: !document.querySelector('[data-sculpt-enter]').disabled,
  terpilih: document.querySelector('[data-obj-name]').value,
})`));
await evalJs(`document.querySelector('[data-sculpt-enter]').click()`);
await sleep(1200);
const masuk = await evalJs(`({
  sheet: !document.querySelector('[data-sculpt-sheet]').hidden,
  info: document.querySelector('[data-sculpt-info]').textContent,
  judul: document.querySelector('[data-sculpt-title]').textContent,
  alat: document.querySelectorAll('[data-sculpt-tool]').length,
  status: document.querySelector('.s3d-status').textContent,
})`);
cek('masuk-sculpt', masuk);
wajib('sheet kuas tampil', masuk.sheet && masuk.alat === 10, masuk.info);
await shot('desktop-sculpt-sheet.png');

// Coretan kembungkan di tengah panggung: geometri berubah, jadi mesh.
await dragCanvas(110, 40);
const sesudahSculpt = await evalJs(`({
  status: document.querySelector('.s3d-status').textContent,
  info: document.querySelector('[data-sculpt-info]').textContent,
  entri: document.querySelector('[data-sculpt-entry-info]').textContent,
  undoAktif: !document.querySelector('[data-undo]').disabled,
})`);
cek('coretan-kembungkan', sesudahSculpt);
wajib('coretan sculpt diterapkan + jadi mesh',
  /Coretan Kembungkan diterapkan/.test(sesudahSculpt.status)
  && /sudah mesh hasil sculpt/.test(sesudahSculpt.entri) && sesudahSculpt.undoAktif,
  sesudahSculpt.status);
await shot('desktop-sculpt-hasil.png');

// Cat warna merah: verteks dicat > 0 terukur.
await evalJs(`document.querySelector('[data-sculpt-tool="warna"]').click()`);
await sleep(250);
await evalJs(`document.querySelector('[data-sculpt-color="#ef4444"]').click()`);
await dragCanvas(-90, 50);
const sesudahCat = await evalJs(`({
  status: document.querySelector('.s3d-status').textContent,
  info: document.querySelector('[data-sculpt-info]').textContent,
})`);
cek('cat-warna', sesudahCat);
const dicat = Number((sesudahCat.info.match(/· ([\d.]+) verteks dicat/) ?? [])[1]?.replace(/\./g, '') ?? 0);
wajib('cat warna mengubah verteks', /Coretan Cat warna diterapkan/.test(sesudahCat.status) && dicat > 0,
  `${sesudahCat.info} dicat=${dicat}`);
await shot('desktop-cat-hasil.png');

// Cat kasar (PBR per-verteks) lalu undo per coretan -> keluar mode, redo.
await evalJs(`document.querySelector('[data-sculpt-tool="kasar"]').click()`);
await sleep(250);
await dragCanvas(70, -40);
cek('cat-kasar', await status());
wajib('cat kasar diterapkan', /Coretan Cat kasar diterapkan/.test(await status()));
await evalJs(`document.querySelector('[data-undo]').click()`);
await sleep(1200);
const sesudahUndo = await evalJs(`({
  status: document.querySelector('.s3d-status').textContent,
  sheet: !document.querySelector('[data-sculpt-sheet]').hidden,
})`);
cek('undo', sesudahUndo);
wajib('undo per coretan + sheet tutup', /Diurungkan/.test(sesudahUndo.status) && !sesudahUndo.sheet);
await evalJs(`document.querySelector('[data-redo]').click()`);
await sleep(1200);
wajib('redo', /Diulangi/.test(await status()));

// Masuk lagi (cat selamat dari dokumen), remesh detail lalu ringan.
await evalJs(`(() => { const items=[...document.querySelectorAll('[data-tree-id]')];
  items[items.length-1].click(); })()`);
await sleep(400);
await evalJs(`document.querySelector('[data-tab="edit"]').click()`);
await evalJs(`document.querySelector('[data-sculpt-enter]').click()`);
await sleep(1200);
const masukLagi = await evalJs(`document.querySelector('[data-sculpt-info]').textContent`);
cek('masuk-lagi', masukLagi);
wajib('cat selamat sesudah undo/redo + masuk lagi', dicat > 0 && !/· 0 verteks dicat/.test(masukLagi), masukLagi);
const triAwal = Number((masukLagi.match(/^([\d.]+) segitiga/) ?? [])[1]?.replace(/\./g, '') ?? 0);
await evalJs(`(() => { document.querySelector('[data-sculpt-remesh-target]').value='detail';
  document.querySelector('[data-sculpt-remesh]').click(); })()`);
await sleep(1500);
const remeshDetail = await evalJs(`({
  status: document.querySelector('.s3d-status').textContent,
  info: document.querySelector('[data-sculpt-info]').textContent })`);
cek('remesh-detail', remeshDetail);
const triDetail = Number((remeshDetail.info.match(/^([\d.]+) segitiga/) ?? [])[1]?.replace(/\./g, '') ?? 0);
wajib('remesh naik menuju detail', /Remesh .* diterapkan/.test(remeshDetail.status) && triDetail > triAwal,
  `${triAwal} -> ${triDetail}`);
await evalJs(`(() => { document.querySelector('[data-sculpt-remesh-target]').value='ringan';
  document.querySelector('[data-sculpt-remesh]').click(); })()`);
await sleep(1500);
const remeshRingan = await evalJs(`document.querySelector('[data-sculpt-info]').textContent`);
const triRingan = Number((remeshRingan.match(/^([\d.]+) segitiga/) ?? [])[1]?.replace(/\./g, '') ?? 0);
cek('remesh-ringan', remeshRingan);
wajib('remesh turun menuju ringan', triRingan < triDetail && triRingan > 0,
  `${triDetail} -> ${triRingan}`);

// Selesai -> ekspor GLB + STL -> analyzer tetap jalan.
await evalJs(`document.querySelector('[data-sculpt-done]').click()`);
await sleep(1200);
wajib('selesai sculpt', /Sculpt\/cat selesai/.test(await status()), await status());
await evalJs(`document.querySelector('[data-menu-btn="render"]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-menu="render"] [data-export-glb]').click()`);
await sleep(1800);
cek('ekspor-glb', await status());
wajib('ekspor GLB hasil sculpt', /GLB|diunduh|diekspor/i.test(await status()), await status());
await evalJs(`document.querySelector('[data-tab="periksa"]').click()`);
await sleep(1800);
const health = await evalJs(`({
  skor: document.querySelector('[data-health-ring]')?.style.getPropertyValue('--score'),
  teks: document.querySelector('[data-panel="periksa"]').textContent.slice(0, 120),
})`);
cek('analyzer', health);
wajib('analyzer jalan sesudah sculpt', health.skor !== '' && health.skor != null, JSON.stringify(health));
await shot('desktop-periksa.png');

// Mobile 390px: sheet jempol, tab tetap 10, tanpa overflow.
await send('Emulation.setDeviceMetricsOverride',
  { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await sleep(700);
await evalJs(`document.querySelector('[data-bottom-tab="edit"]').click()`);
await sleep(500);
await evalJs(`document.querySelector('[data-sculpt-enter]').click()`);
await sleep(1200);
const mobile = await evalJs(`(() => {
  const sheet = document.querySelector('[data-sculpt-sheet]').getBoundingClientRect();
  const canvas = document.querySelector('[data-canvas]').getBoundingClientRect();
  return {
    sheetTampil: !document.querySelector('[data-sculpt-sheet]').hidden,
    sheetBawah: Math.round(sheet.bottom), sheetLebar: Math.round(sheet.width),
    canvasTinggi: Math.round(canvas.height),
    tabBawah: document.querySelectorAll('[data-bottom-tab]').length,
    overflow: document.documentElement.scrollWidth,
    status: document.querySelector('.s3d-status').textContent,
  };
})()`);
cek('mobile-sculpt', mobile);
wajib('mobile sheet tampil + tab 10 + tanpa overflow',
  mobile.sheetTampil && mobile.tabBawah === 10 && mobile.overflow <= 390,
  JSON.stringify(mobile));
await shot('mobile-sculpt-sheet.png');
await dragCanvas(70, 24, 0.3);
cek('mobile-coretan', await status());
wajib('coretan mobile diterapkan', /diterapkan/.test(await status()), await status());
await shot('mobile-sculpt-hasil.png');

// EN: label Inggris, sheet bisa dibuka.
await send('Emulation.setDeviceMetricsOverride',
  { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${BASE}/en/tools/studio-3d/` });
for (let i = 0; i < 24; i++) {
  await sleep(700);
  if (await evalJs(`/ready to edit/i.test(document.querySelector('[data-status]')?.textContent ?? '')`)) break;
}
await evalJs(`document.querySelector('[data-tab="edit"]').click()`);
await sleep(400);
const en = await evalJs(`({
  tombol: document.querySelector('[data-sculpt-enter]').textContent.trim(),
  judul: [...document.querySelectorAll('[data-panel="edit"] h3')].map(h=>h.textContent.trim()),
  alat: [...document.querySelectorAll('[data-sculpt-tool]')].map(b=>b.textContent.trim()),
})`);
cek('en', en);
wajib('EN label sculpt Inggris',
  en.tombol === 'Start sculpt & paint' && en.alat.some((a) => /Inflate/.test(a))
  && en.alat.some((a) => /Paint color/.test(a)), JSON.stringify(en.alat));
await shot('desktop-en-edit.png');

cek('console-errors', consoleErrors);
wajib('console error 0', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 400));
console.log(gagal.length ? `\nGAGAL: ${gagal.join(', ')}` : '\nSEMUA OK');
ws.close(); proc.kill(); server.close();
process.exit(gagal.length ? 1 : 0);
