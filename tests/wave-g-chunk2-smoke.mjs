// Smoke CDP Wave G chunk 2 — screenshot ke ~/workspace/design-screenshots/wave-g-chunk2/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/wave-g-chunk2');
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
// Smoke CDP Wave G chunk 2: proyek tersimpan eksplisit (photo/csv/
// markdown), offline per tool ringan + konfirmasi berat + buka saat
// offline CDP, Pusat Privasi, konfirmasi Hapus riwayat beranda.
// Screenshot ke ~/workspace/design-screenshots/wave-g-chunk2/.
const hasil = {};
const cek = (nama, nilai) => { hasil[nama] = nilai; console.log(nama, JSON.stringify(nilai)); };
const shot = async (nama) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, nama), Buffer.from(r.result.data, 'base64'));
  console.log('shot', nama);
};
const pergi = async (path, tunggu = 1600) => {
  await send('Page.navigate', { url: `${BASE}${path}` });
  await sleep(tunggu);
};
const tungguTeks = async (sel, pola, maks = 30000) => {
  const mulai = Date.now();
  while (Date.now() - mulai < maks) {
    const t = await evalJs(`document.querySelector('${sel}')?.textContent ?? ''`);
    if (pola.test(t)) return t;
    await sleep(400);
  }
  throw new Error(`timeout menunggu ${pola} di ${sel}`);
};

// --- 1. Photo Editor: simpan/duplikat/hapus duplikat/buka proyek ---
await pergi('/tools/photo-editor/', 2000);
cek('photo-panel', await evalJs(`[...document.querySelectorAll('[data-editor-panel]')].map(p=>p.dataset.editorPanel)`));
await evalJs(`(() => {
  const slot = document.querySelector('[data-proyek-slot]');
  slot.scrollIntoView({block:'center'});
  slot.querySelector('[data-proyek-nama]').value = 'Uji Proyek Foto';
  slot.querySelector('[data-proyek-simpan]').click();
})()`);
cek('photo-simpan', await tungguTeks('[data-proyek-status]', /tersimpan di perangkat/));
cek('photo-daftar', await evalJs(`document.querySelector('[data-proyek-daftar]').textContent.replace(/\\s+/g,' ').slice(0,220)`));
await shot('desktop-photo-proyek.png');
await evalJs(`document.querySelector('[data-proyek-duplikat]').click()`);
await tungguTeks('[data-proyek-status]', /Duplikat tersimpan/);
cek('photo-duplikat', await evalJs(`document.querySelectorAll('.proyek-item').length`));
// Hapus duplikat (item pertama = terbaru), konfirmasi sebaris.
await evalJs(`document.querySelector('[data-proyek-hapus]').click()`);
await sleep(400);
await evalJs(`document.querySelector('[data-proyek-hapus-ya]').click()`);
await tungguTeks('[data-proyek-status]', /dihapus/);
cek('photo-sesudah-hapus', await evalJs(`document.querySelectorAll('.proyek-item').length`));
await evalJs(`document.querySelector('[data-proyek-buka]').click()`);
cek('photo-buka', await tungguTeks('[data-proyek-status]', /dibuka/));

// --- 2. CSV Studio: contoh -> simpan -> muat ulang -> buka proyek ---
await pergi('/tools/csv-studio/', 1500);
await evalJs(`document.querySelector('[data-sample]').click()`);
await sleep(900);
await evalJs(`(() => {
  document.querySelector('.csvs-proyek').open = true;
  const slot = document.querySelector('[data-proyek-slot]');
  slot.querySelector('[data-proyek-nama]').value = 'Uji CSV UMKM';
  slot.querySelector('[data-proyek-simpan]').click();
})()`);
cek('csv-simpan', await tungguTeks('[data-proyek-status]', /tersimpan/));
await pergi('/tools/csv-studio/', 1500);
await evalJs(`(() => {
  document.querySelector('.csvs-proyek').open = true;
  document.querySelector('[data-proyek-buka]').click();
})()`);
await sleep(900);
cek('csv-buka', await evalJs(`({
  workspaceTampil: !document.querySelector('[data-workspace]').hidden,
  status: document.querySelector('[data-status]').textContent.slice(0,120),
})`));

// --- 3. Markdown Suite: simpan + buka ---
await pergi('/tools/markdown-suite/', 1500);
await evalJs(`(() => {
  const slot = document.querySelector('[data-proyek-slot]');
  slot.querySelector('[data-proyek-nama]').value = 'Uji Markdown';
  slot.querySelector('[data-proyek-simpan]').click();
})()`);
cek('md-simpan', await tungguTeks('[data-proyek-status]', /tersimpan/));

// --- 4. Offline ringan: kalkulator-ppn tanpa konfirmasi berat ---
await pergi('/tools/kalkulator-ppn/', 1800);
cek('offline-bar-awal', await evalJs(`document.querySelector('[data-offline-teks]').textContent`));
await shot('desktop-offline-bar.png');
await evalJs(`document.querySelector('[data-offline-simpan]').click()`);
cek('offline-ringan', await tungguTeks('[data-offline-teks]', /Tersimpan untuk offline/, 60000));
cek('offline-registri', await evalJs(`Object.keys(JSON.parse(localStorage.getItem('free.offline')||'{}'))`));

// --- 5. Offline berat: merge-pdf wajib konfirmasi, lalu batal ---
await pergi('/tools/merge-pdf/', 1800);
await evalJs(`document.querySelector('[data-offline-simpan]').click()`);
await sleep(600);
cek('offline-berat-konfirmasi', await evalJs(
  `document.querySelector('[data-offline-panel]').textContent.replace(/\\s+/g,' ').slice(0,260)`));
await shot('desktop-offline-berat.png');
await evalJs(`document.querySelector('[data-offline-batal]').click()`);
await sleep(500);
cek('offline-berat-batal', await evalJs(
  `JSON.parse(localStorage.getItem('free.offline')||'{}')['merge-pdf'] ?? null`));

// --- 6. Mode offline CDP: tool tersimpan tetap terbuka ---
await pergi('/tools/kalkulator-ppn/', 1800);
await evalJs(`navigator.serviceWorker.ready.then(() => true)`);
await sleep(600);
await send('Network.enable');
await send('Network.emulateNetworkConditions',
  { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
await send('Page.reload', { ignoreCache: false });
await sleep(2500);
cek('offline-mode', await evalJs(`({
  judul: document.querySelector('h1')?.textContent,
  bar: document.querySelector('[data-offline-teks]')?.textContent?.slice(0,160),
  online: navigator.onLine,
})`));
await shot('desktop-offline-mode.png');
await send('Network.emulateNetworkConditions',
  { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
await sleep(800);

// --- 7. Pusat Privasi: proyek + offline terdaftar, hapus proyek ---
await pergi('/pusat-privasi/', 2200);
cek('pp-proyek', await evalJs(
  `document.querySelector('#pp-proyek').textContent.replace(/\\s+/g,' ').slice(0,320)`));
cek('pp-offline', await evalJs(
  `document.querySelector('#pp-offline').textContent.replace(/\\s+/g,' ').slice(0,260)`));
await evalJs(`document.querySelector('#pp-proyek-judul').scrollIntoView()`);
await sleep(400);
await shot('desktop-pusat-privasi.png');
await evalJs(`(() => {
  const btn = [...document.querySelectorAll('[data-pp-proyek-hapus]')]
    .find((b) => b.closest('tr').textContent.includes('Uji Markdown'));
  btn.click();
})()`);
await sleep(500);
await evalJs(`document.querySelector('[data-pp-proyek-hapus-ya]').click()`);
await sleep(800);
cek('pp-proyek-sesudah-hapus', await evalJs(
  `document.querySelector('#pp-proyek').textContent.includes('Uji Markdown')`));

// --- 8. Beranda: Hapus riwayat berkonfirmasi cakupan ---
await pergi('/', 1800);
await evalJs(`localStorage.setItem('free.recent', JSON.stringify(['kalkulator-ppn']))`);
await pergi('/', 1800);
await evalJs(`document.querySelector('#clear-personal')?.click()`);
await sleep(400);
cek('beranda-konfirmasi', await evalJs(
  `document.querySelector('#clear-personal-confirm')?.textContent.replace(/\\s+/g,' ').slice(0,260)`));
await evalJs(`document.querySelector('#clear-personal-yes').click()`);
await sleep(600);
cek('beranda-sesudah', await evalJs(`({
  recent: localStorage.getItem('free.recent'),
  proyekTetapAda: null,
})`));
cek('proyek-bertahan', await evalJs(`new Promise((res) => {
  const req = indexedDB.open('free-toolkits-proyek');
  req.onsuccess = () => {
    const tx = req.result.transaction('proyek').objectStore('proyek').getAll();
    tx.onsuccess = () => res(tx.result.map((p) => p.nama));
  };
  req.onerror = () => res('gagal');
})`));

// --- 8b. Adapter tersisa: PRA, Edit PDF, Social, Screenshot ---
await pergi('/tools/pdf-reader-annotator/', 3500);
await evalJs(`(() => {
  const slot = document.querySelector('[data-proyek-slot]');
  slot.querySelector('[data-proyek-nama]').value = 'Uji Annotator';
  slot.querySelector('[data-proyek-simpan]').click();
})()`);
cek('pra-simpan', await tungguTeks('[data-proyek-status]', /tersimpan/));
await evalJs(`document.querySelector('[data-proyek-buka]').click()`);
cek('pra-buka', await tungguTeks('[data-proyek-status]', /dibuka/));

await pergi('/tools/edit-pdf/', 3500);
await evalJs(`(() => {
  document.querySelector('.ep-proyek').open = true;
  const slot = document.querySelector('[data-proyek-slot]');
  slot.querySelector('[data-proyek-nama]').value = 'Uji Edit PDF';
  slot.querySelector('[data-proyek-simpan]').click();
})()`);
cek('ep-simpan', await tungguTeks('[data-proyek-status]', /tersimpan/));
await evalJs(`document.querySelector('[data-proyek-buka]').click()`);
cek('ep-buka', await tungguTeks('[data-proyek-status]', /dibuka/, 30000));

await pergi('/tools/social-image-maker/', 2500);
await evalJs(`(() => {
  const slot = document.querySelector('[data-proyek-slot]');
  slot.querySelector('[data-proyek-nama]').value = 'Uji Social';
  slot.querySelector('[data-proyek-simpan]').click();
})()`);
cek('si-simpan', await tungguTeks('[data-proyek-status]', /tersimpan/));
await evalJs(`(() => {
  document.querySelector('[data-si-judul]').value = 'Judul Berubah';
  document.querySelector('[data-proyek-buka]').click();
})()`);
await tungguTeks('[data-proyek-status]', /dibuka/);
cek('si-buka-judul', await evalJs(`document.querySelector('[data-si-judul]').value`));

await pergi('/tools/screenshot-studio/', 2000);
await evalJs(`(() => {
  const slot = document.querySelector('[data-proyek-slot]');
  slot.querySelector('[data-proyek-nama]').value = 'Uji Screenshot';
  slot.querySelector('[data-proyek-simpan]').click();
})()`);
cek('ss-simpan', await tungguTeks('[data-proyek-status]', /tersimpan/));
await evalJs(`document.querySelector('[data-proyek-buka]').click()`);
cek('ss-buka', await tungguTeks('[data-proyek-status]', /dibuka/));

// --- 9. Mobile 390: overflow + screenshot studio & Pusat Privasi ---
await send('Emulation.setDeviceMetricsOverride',
  { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
for (const path of ['/tools/photo-editor/', '/tools/kalkulator-ppn/', '/pusat-privasi/', '/tools/csv-studio/']) {
  await pergi(path, 1800);
  cek(`overflow ${path}`, await evalJs(
    `document.documentElement.scrollWidth - document.documentElement.clientWidth`));
  if (path.includes('photo')) await shot('mobile-photo-editor.png');
  if (path.includes('pusat')) await shot('mobile-pusat-privasi.png');
  if (path.includes('kalkulator')) await shot('mobile-offline-bar.png');
}

cek('console-errors', consoleErrors);
const gagal = [];
if (hasil['photo-duplikat'] !== 2) gagal.push('duplikat photo');
if (hasil['photo-sesudah-hapus'] !== 1) gagal.push('hapus duplikat photo');
if (!hasil['csv-buka']?.workspaceTampil) gagal.push('buka proyek csv');
if (!String(hasil['offline-berat-konfirmasi']).includes('berkas berat')) gagal.push('konfirmasi berat');
if (hasil['offline-berat-batal'] !== null) gagal.push('batal berat tetap menyimpan');
if (!hasil['offline-mode']?.judul) gagal.push('mode offline tidak membuka tool');
if (hasil['pp-proyek-sesudah-hapus'] !== false) gagal.push('hapus proyek Pusat Privasi');
if (hasil['si-buka-judul'] === 'Judul Berubah') gagal.push('buka proyek social tidak memulihkan judul');
if (!Array.isArray(hasil['proyek-bertahan']) || !hasil['proyek-bertahan'].includes('Uji Proyek Foto')) {
  gagal.push('proyek hilang oleh Hapus riwayat');
}
for (const [k, v] of Object.entries(hasil)) {
  if (k.startsWith('overflow') && v > 0) gagal.push(`${k}=${v}`);
}
if (consoleErrors.length) gagal.push(`console errors: ${consoleErrors.join(' | ')}`);
console.log(gagal.length ? `SMOKE GAGAL: ${gagal.join('; ')}` : 'SMOKE OK');
ws.close(); proc.kill(); server.close();
process.exit(gagal.length ? 1 : 0);
