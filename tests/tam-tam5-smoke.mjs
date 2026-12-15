// Smoke CDP Sprint TAM-5 (Fase 6): excel-ke-json +
// sqlite-viewer di dist hasil build. Excel: contoh grid+
// chip sheet, ganti kunci/tipe pratinjau JSON hidup,
// salin+unduh JSON/CSV, arah balik JSON->XLSX unduhan
// asli, berkas .xls/bukan-xlsx ditolak. SQLite: contoh
// skema+pratinjau, query chip, sortir header, query
// tulis ditolak, error SQLite apa adanya, ekspor
// CSV/JSON asli, bukan-SQLite ditolak magic bytes.
// Sentuh >=44/primer >=52, overflow 390, 0 console
// error, 0 request eksternal. Screenshot desktop+mobile
// berinteraksi ke ~/workspace/design-screenshots/ekspansi-fase6-tam5/.
// Safari/Firefox/perangkat nyata UNVERIFIED headless.
// Jalankan sesudah build: node tests/tam-tam5-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase6-tam5');
mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.mjs': 'text/javascript' };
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
const port = 12100 + Math.floor(Math.random() * 200);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu',
  `--remote-debugging-port=${port}`, '--window-size=1280,900', 'about:blank'],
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
let seq = 0; const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
};
const send = (method, params = {}) => new Promise((resolve) => {
  const id = ++seq; pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params }));
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function evalJs(expr) {
  const res = await send('Runtime.evaluate',
    { expression: expr, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) {
    throw new Error('eval: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 700));
  }
  return res.result?.result?.value;
}
async function waitFor(expr, timeout = 30000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await evalJs(`Boolean(${expr})`)) return true;
    await sleep(200);
  }
  throw new Error('timeout: ' + label);
}
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__salin = null; window.__unduh = null;
  try {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: (t) => { window.__salin = t; return Promise.resolve(); } },
    });
  } catch { /* clipboard asli */ }
  const origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.download) {
      window.__unduh = { nama: this.download, href: this.href };
      return;
    }
    return origClick.call(this);
  };
` });
const consoleErrors = [];
const externalReqs = [];
const origOnMessage = ws.onmessage;
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    consoleErrors.push(JSON.stringify(m.params.args).slice(0, 200));
  }
  if (m.method === 'Runtime.exceptionThrown') {
    consoleErrors.push('exception: ' + JSON.stringify(m.params.exceptionDetails).slice(0, 200));
  }
  if (m.method === 'Network.requestWillBeSent') {
    const url = m.params.request.url;
    if (!url.startsWith(BASE) && !url.startsWith('data:') && !url.startsWith('blob:')) {
      externalReqs.push(url);
    }
  }
  origOnMessage(ev);
};
async function setViewport(w, h) {
  await send('Emulation.setDeviceMetricsOverride',
    { width: w, height: h, deviceScaleFactor: w < 600 ? 2 : 1, mobile: w < 600 });
  await sleep(450);
}
const results = [];
function check(name, ok, detail = '') {
  results.push(ok);
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) process.exitCode = 1;
}
async function goto(path, rootSel) {
  await send('Page.navigate', { url: `${BASE}${path}` });
  await waitFor(`document.readyState==='complete' && document.querySelector('${rootSel}')`,
    30000, path);
  await sleep(800);
}
async function shots(name, rootSel, gulirSel) {
  await setViewport(390, 844);
  await evalJs(
    `(() => { const e = document.querySelector('${rootSel} ${gulirSel}');
       window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 110); })()`);
  await sleep(500);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(
    `(() => { const e = document.querySelector('${rootSel} ${gulirSel}');
       window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 110); })()`);
  await sleep(500);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  console.log(`  screenshot ${name}-mobile.png + ${name}-desktop.png`);
  await setViewport(390, 844);
}
const klik = (sel) => evalJs(`document.querySelector('${sel}').click()`);
const teks = (sel) => evalJs(
  `document.querySelector('${sel}')?.textContent?.trim() ?? ''`);
const aturNilai = (sel, nilai) => evalJs(`(() => {
  const e = document.querySelector('${sel}');
  e.value = ${JSON.stringify(nilai)};
  e.dispatchEvent(new Event('input', { bubbles: true }));
  return e.value;
})()`);
const overflow390 = () => evalJs(`document.documentElement.scrollWidth <= 391`);
async function sentuhAudit(rootSel, primerAwal) {
  const daftar = await evalJs(
    `[...document.querySelectorAll(
       '${rootSel} button, ${rootSel} select, ${rootSel} input[type="range"],'
       + ' ${rootSel} label.tw-unggah, ${rootSel} label.qr-unggah,'
       + ' ${rootSel} input[type="number"], ${rootSel} input[type="text"]')]
       .filter((b) => !b.hidden && b.getBoundingClientRect().height > 0
         && b.offsetParent !== null)
       .map((b) => ({ teks: (b.textContent || b.value || '').trim().slice(0, 34),
         tinggi: Math.round(b.getBoundingClientRect().height) }))`);
  const kecil = daftar.filter((b) => b.tinggi < 44);
  return {
    daftar, kecil,
    ok: kecil.length === 0
      && primerAwal.every((p) =>
        daftar.some((b) => b.teks.startsWith(p) && b.tinggi >= 52)),
  };
}
const unduhInfo = () => evalJs(`(async () => {
  if (!window.__unduh) return null;
  const buf = new Uint8Array(await (await fetch(window.__unduh.href)).arrayBuffer());
  return { nama: window.__unduh.nama, bytes: buf.length,
    magic: [...buf.slice(0, 4)],
    teks: new TextDecoder().decode(buf.slice(0, 400)) };
})()`);
const unduhDimensi = () => evalJs(`(async () => {
  if (!window.__unduh) return null;
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej;
    img.src = window.__unduh.href; });
  return { nama: window.__unduh.nama, w: img.naturalWidth, h: img.naturalHeight };
})()`);

// ---------- Excel ke JSON ----------
const XJ = '[data-file-tool="excel-ke-json"]';
await setViewport(390, 844);
await goto('/tools/excel-ke-json/', XJ);
check('excel contoh grid + chip 2 sheet + JSON hidup',
  await evalJs(`document.querySelectorAll('${XJ} [data-xj-sheets] button').length === 2
    && document.querySelector('${XJ} [data-xj-grid-wrap]').textContent.includes('Kopi Arabika')
    && document.querySelector('${XJ} [data-xj-json]').textContent.includes('"harga_satuan": 185000')`),
  await teks(`${XJ} [data-xj-info]`));
await shots('excel-ke-json', XJ, '[data-xj-grid-wrap]');
const sentuhXj = await sentuhAudit(XJ, ['Pilih berkas', 'Unduh JSON', 'Unduh CSV']);
check('excel sentuh >=44 primer >=52', sentuhXj.ok,
  JSON.stringify(sentuhXj.kecil.slice(0, 5)));
check('excel overflow 390 nol', await overflow390());
// Ganti kunci + tipe: pratinjau berubah seketika.
await evalJs(`(() => {
  const input = document.querySelectorAll('${XJ} .xj-peta-baris input')[1];
  input.value = 'nama_produk';
  input.dispatchEvent(new Event('input', { bubbles: true }));
})()`);
await sleep(300);
check('excel ganti kunci JSON hidup',
  (await teks(`${XJ} [data-xj-json]`)).includes('"nama_produk": "Kopi Arabika 1kg"'));
// Chip sheet kedua.
await evalJs(`document.querySelectorAll('${XJ} [data-xj-sheets] button')[1].click()`);
await sleep(300);
check('excel chip sheet Stok',
  (await teks(`${XJ} [data-xj-grid-wrap]`)).includes('gudang')
  && (await teks(`${XJ} [data-xj-json]`)).includes('"stok": 140'));
await evalJs(`document.querySelectorAll('${XJ} [data-xj-sheets] button')[0].click()`);
await sleep(300);
// Salin + unduh JSON/CSV asli.
await evalJs(`window.__salin = null`);
await klik(`${XJ} [data-xj-salin]`);
await sleep(300);
check('excel salin JSON', await evalJs(
  `window.__salin?.includes('"produk": "Kopi Arabika 1kg"')`));
await evalJs(`window.__unduh = null`);
await klik(`${XJ} [data-xj-unduh-json]`);
await sleep(500);
const unduhJson = await unduhInfo();
check('excel unduh JSON berlabel sheet',
  unduhJson?.nama === 'contoh-penjualan-Penjualan.json'
  && unduhJson.teks.includes('Kopi Arabika'), unduhJson?.nama);
await evalJs(`window.__unduh = null`);
await klik(`${XJ} [data-xj-unduh-csv]`);
await sleep(500);
const unduhCsv = await unduhInfo();
check('excel unduh CSV header+baris',
  unduhCsv?.nama.endsWith('.csv')
  && unduhCsv.teks.includes('tanggal,produk,jumlah'), unduhCsv?.nama);
// Berkas bukan XLSX + .xls lama ditolak (DataTransfer sintetis).
await evalJs(`(() => {
  const dt = new DataTransfer();
  dt.items.add(new File(['halo'], 'bukan.xlsx'));
  const input = document.querySelector('${XJ} [data-xj-file]');
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await sleep(600);
check('excel bukan-XLSX ditolak dari isi',
  (await teks(`${XJ} [data-xj-warn]`)).includes('bukan XLSX'));
await evalJs(`(() => {
  const dt = new DataTransfer();
  const ole = new Uint8Array([0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1,1,2]);
  dt.items.add(new File([ole], 'lama.xls'));
  const input = document.querySelector('${XJ} [data-xj-file]');
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await sleep(600);
check('excel .xls lama dilabeli tak didukung',
  (await teks(`${XJ} [data-xj-warn]`)).includes('.xls lama'));
// Arah balik JSON -> XLSX unduhan asli (engine lazy).
await evalJs(`document.querySelector('${XJ} [data-mode="balik"]').click()`);
await sleep(400);
check('excel balik grid dari contoh JSON',
  (await teks(`${XJ} [data-xj-balik-grid]`)).includes('Kopi Arabika')
  && (await teks(`${XJ} [data-xj-balik-status]`)).includes('2 baris'));
await evalJs(`window.__unduh = null`);
await klik(`${XJ} [data-xj-unduh-xlsx]`);
await waitFor(`window.__unduh !== null`, 30000, 'unduh xlsx');
const unduhXlsx = await unduhInfo();
check('excel balik unduh XLSX asli (magic PK)',
  unduhXlsx?.nama === 'hasil-json-ke-excel.xlsx'
  && unduhXlsx.magic[0] === 0x50 && unduhXlsx.magic[1] === 0x4b
  && unduhXlsx.bytes > 1000,
  `${unduhXlsx?.nama} ${unduhXlsx?.bytes}B`);

// ---------- SQLite viewer ----------
const SQ = '[data-file-tool="sqlite-viewer"]';
await goto('/tools/sqlite-viewer/', SQ);
await waitFor(
  `document.querySelector('${SQ} [data-sq-skema]').textContent.includes('produk')`,
  30000, 'skema contoh sqlite');
await waitFor(
  `document.querySelector('${SQ} [data-sq-grid]').textContent.includes('Kopi Arabika')`,
  30000, 'pratinjau produk');
check('sqlite contoh skema tabel/view/index + pratinjau',
  (await teks(`${SQ} [data-sq-skema]`)).includes('ringkasan')
  && (await teks(`${SQ} [data-sq-skema]`)).includes('idx_pesanan_produk')
  && (await teks(`${SQ} [data-sq-info]`)).includes('hanya-baca'),
  await teks(`${SQ} [data-sq-info]`));
await shots('sqlite-viewer', SQ, '[data-sq-grid]');
const sentuhSq = await sentuhAudit(SQ,
  ['Pilih berkas database', 'Jalankan query', 'Ekspor CSV', 'Ekspor JSON']);
check('sqlite sentuh >=44 primer >=52', sentuhSq.ok,
  JSON.stringify(sentuhSq.kecil.slice(0, 5)));
check('sqlite overflow 390 nol', await overflow390());
// Ketuk tabel pesanan -> pratinjau + definisi SQL.
await evalJs(`[...document.querySelectorAll('${SQ} [data-sq-skema] button')]
  .find((b) => b.textContent === 'pesanan').click()`);
await waitFor(
  `document.querySelector('${SQ} [data-sq-grid]').textContent.includes('2026-12-01')`,
  20000, 'pratinjau pesanan');
check('sqlite ketuk tabel pratinjau + definisi SQL',
  (await teks(`${SQ} [data-sq-sql-skema]`)).includes('CREATE TABLE pesanan'));
// Query JOIN kustom + sortir header.
await aturNilai(`${SQ} [data-sq-query]`,
  'SELECT p.nama, SUM(o.jumlah) AS total FROM pesanan o JOIN produk p ON p.id = o.produk_id GROUP BY p.nama ORDER BY total DESC;');
await klik(`${SQ} [data-sq-jalan]`);
await waitFor(
  `document.querySelector('${SQ} [data-sq-status]').textContent.includes('baris dalam')`,
  20000, 'query join');
check('sqlite query JOIN hasil benar',
  (await teks(`${SQ} [data-sq-grid]`)).includes('Teh Melati')
  && (await teks(`${SQ} [data-sq-hasil-note]`)).includes('3 baris'));
await evalJs(`document.querySelectorAll('${SQ} [data-sq-grid] thead button')[2].click()`);
await sleep(300);
check('sqlite sortir ketuk header panah tampil',
  (await teks(`${SQ} [data-sq-grid] thead`)).includes('total ↑'));
// Query tulis ditolak, data utuh.
await aturNilai(`${SQ} [data-sq-query]`, 'DELETE FROM produk;');
await klik(`${SQ} [data-sq-jalan]`);
await sleep(400);
check('sqlite query tulis ditolak hanya-baca',
  (await teks(`${SQ} [data-sq-status]`)).includes('hanya-baca'));
// Error SQLite apa adanya.
await aturNilai(`${SQ} [data-sq-query]`, 'SELECT * FROM tidakada;');
await klik(`${SQ} [data-sq-jalan]`);
await waitFor(
  `document.querySelector('${SQ} [data-sq-status]').textContent.includes('no such table')`,
  20000, 'error sqlite');
check('sqlite error apa adanya',
  (await teks(`${SQ} [data-sq-status]`)).includes('SQLite: no such table: tidakada'));
// Chip contoh + ekspor CSV/JSON asli.
await evalJs(`[...document.querySelectorAll('${SQ} [data-sq-chips] button')]
  .find((b) => b.textContent.startsWith('SELECT produk')).click()`);
await waitFor(
  `document.querySelector('${SQ} [data-sq-grid]').textContent.includes('Kakao')`,
  20000, 'chip select produk');
await evalJs(`window.__unduh = null`);
await klik(`${SQ} [data-sq-unduh-csv]`);
await sleep(500);
const unduhSqCsv = await unduhInfo();
check('sqlite ekspor CSV asli',
  unduhSqCsv?.nama === 'hasil-query-sqlite.csv'
  && unduhSqCsv.teks.includes('Kopi Arabika'), unduhSqCsv?.nama);
await evalJs(`window.__unduh = null`);
await klik(`${SQ} [data-sq-unduh-json]`);
await sleep(500);
const unduhSqJson = await unduhInfo();
check('sqlite ekspor JSON asli',
  unduhSqJson?.nama === 'hasil-query-sqlite.json'
  && unduhSqJson.teks.includes('"nama": "Kopi Arabika 1kg"'),
  unduhSqJson?.nama);
// Riwayat sesi tampil.
check('sqlite riwayat query sesi',
  (await teks(`${SQ} [data-sq-riwayat]`)).includes('SELECT'));
// Bukan SQLite ditolak magic bytes.
await evalJs(`(() => {
  const dt = new DataTransfer();
  dt.items.add(new File(['bukan database'], 'palsu.db'));
  const input = document.querySelector('${SQ} [data-sq-file]');
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await sleep(600);
check('sqlite bukan-SQLite ditolak magic bytes',
  (await teks(`${SQ} [data-sq-warn]`)).includes('magic bytes'));

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
console.log(`\n${results.filter(Boolean).length}/${results.length} smoke TAM-5 lolos; screenshot di ${SHOTS}`);
ws.close();
proc.kill();
server.close();
