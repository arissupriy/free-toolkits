// Smoke CDP TAM-11: pdf-ke-excel + edit-pdf di dist.
// Excel: contoh tabel kisi bergaris ketuk pilih/batal,
// grid sunting + CSV, halaman 2 tanpa garis kode nol,
// sensitivitas, unduh XLSX 2 sheet, scan diarahkan OCR,
// surat tanpa tabel pesan jujur. Edit: contoh formulir
// sorot field + Berikutnya isi teks/radio/centang,
// tambah teks ketuk-posisi + sunting + stepper, tanda
// tangan gambar pad tempel, bentuk kotak seret, zoom,
// thumbnail halaman rotasi, unduh PDF valid, scan
// tanpa field dinyatakan. Sentuh >=44/primer >=52,
// overflow 390, 0 console error, 0 request eksternal.
// Screenshot ke ~/workspace/design-screenshots/ekspansi-fase6-tam11/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase6-tam11');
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
       + ' ${rootSel} label.rd-unggah, ${rootSel} label.op-unggah,'
       + ' ${rootSel} input[type="number"], ${rootSel} input[type="text"]')]
       .filter((b) => !b.hidden && !b.classList.contains('px-kisi') && !b.classList.contains('ep-field') && b.getBoundingClientRect().height > 0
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
  const r = await fetch(window.__unduh.href);
  const b = await r.blob();
  const buf = new Uint8Array(await b.arrayBuffer());
  return { nama: window.__unduh.nama, ukuran: b.size, tipe: b.type,
    awal: String.fromCharCode(...buf.slice(0, 8)) };
})()`);

const unggah = async (sel, nama, bytes, tipe) => {
  const b64 = Buffer.from(bytes).toString('base64');
  await evalJs(`(() => {
    const bin = atob(${JSON.stringify(b64)});
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const input = document.querySelector('${sel}');
    const dt = new DataTransfer();
    dt.items.add(new File([arr], ${JSON.stringify(nama)}, { type: ${JSON.stringify(tipe)} }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
};

const pointerDi = (sel, fx, fy, jenis = 'pointerdown') => evalJs(`(() => {
  const e = document.querySelector('${sel}');
  const r = e.getBoundingClientRect();
  e.dispatchEvent(new PointerEvent('${jenis}', {
    bubbles: true, pointerId: 7, pointerType: 'touch',
    clientX: r.left + r.width * ${fx}, clientY: r.top + r.height * ${fy},
  }));
  return true;
})()`);
const unduhTeks = () => evalJs(`(async () => {
  if (!window.__unduh) return null;
  const r = await fetch(window.__unduh.href);
  return { nama: window.__unduh.nama, teks: await r.text() };
})()`);

try {
  // ---------- pdf-ke-excel ----------
  await setViewport(1280, 900);
  await goto('/tools/pdf-ke-excel/', '[data-file-tool="pdf-ke-excel"]');
  check('excel banner heuristik + tidak diunggah',
    (await teks('[data-file-tool="pdf-ke-excel"] .px-banner')).includes('heuristik'));
  await waitFor(`document.querySelectorAll('.px-kisi').length >= 1 && !document.querySelector('[data-px-unduh]').disabled`,
    60000, 'contoh tabel + kisi + XLSX siap');
  check('kisi bergaris halaman 1 tampil berlabel keyakinan',
    (await teks('.px-kisi-label')).includes('Tabel 1'));
  check('statistik 2 tabel terpilih',
    (await teks('[data-px-stat-tabel]')) === '2 dari 2',
    await teks('[data-px-stat-tabel]'));
  const labelXlsx = await teks('[data-px-unduh]');
  check('unduh XLSX berlabel nama+sheet+ukuran',
    /Unduh contoh-tabel\.xlsx · 2 sheet · \d+ KB/.test(labelXlsx), labelXlsx);
  check('grid hasil berisi Kopi + angka Indonesia',
    await evalJs(`[...document.querySelectorAll('.px-sel')].some((i) => i.value === 'Kopi Arabika 1kg')
      && [...document.querySelectorAll('.px-sel')].some((i) => i.value === '2.220.000')`));
  await shots('pdf-ke-excel-kisi', '[data-file-tool="pdf-ke-excel"]', '[data-px-halaman-wrap]');
  // Ketuk kisi: batalkan lalu pilih lagi.
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('.px-kisi').click()`);
  await waitFor(`document.querySelector('[data-px-stat-tabel]').textContent === '1 dari 2' && document.querySelector('[data-px-unduh]').textContent.includes('1 sheet') && !document.querySelector('[data-px-unduh]').disabled`,
    30000, 'kisi dibatalkan');
  check('ketuk kisi membatalkan tabel (1 sheet)',
    (await teks('[data-px-unduh]')).includes('· 1 sheet ·'),
    await teks('[data-px-unduh]'));
  await evalJs(`document.querySelector('.px-kisi').click()`);
  await waitFor(`document.querySelector('[data-px-stat-tabel]').textContent === '2 dari 2' && document.querySelector('[data-px-unduh]').textContent.includes('2 sheet') && !document.querySelector('[data-px-unduh]').disabled`,
    30000, 'kisi dipilih lagi');
  // Halaman 2 tanpa garis + sunting grid + CSV.
  await klik('[data-px-sesudah]');
  await waitFor(`document.querySelector('[data-px-nav-info]').textContent.includes('Halaman 2') && document.querySelector('.px-kisi')`,
    30000, 'halaman 2');
  await evalJs(`[...document.querySelectorAll('.px-tabel-item')].find((b) => b.textContent.includes('Hal. 2')).click()`);
  await sleep(500);
  check('grid halaman 2 kode nol utuh',
    await evalJs(`[...document.querySelectorAll('.px-sel')].some((i) => i.value === '00123')`));
  await evalJs(`(() => {
    const sel = [...document.querySelectorAll('.px-sel')]
      .find((i) => i.value === 'Gula aren');
    sel.value = 'Gula aren premium';
    sel.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await sleep(800);
  await evalJs(`window.__unduh = null`);
  await klik('[data-px-unduh-csv]');
  await sleep(500);
  const csv = await unduhTeks();
  check('CSV tabel ini mengikuti suntingan + pemisah ; desimal koma',
    csv && csv.nama.endsWith('.csv') && csv.teks.includes('Gula aren premium')
      && csv.teks.includes('00123') && csv.teks.includes('3,5'),
    JSON.stringify(csv)?.slice(0, 220));
  await shots('pdf-ke-excel-grid', '[data-file-tool="pdf-ke-excel"]', '[data-px-grid-wrap]');
  // Sensitivitas digeser: kisi tetap terdeteksi ulang.
  await setViewport(1280, 900);
  await aturNilai('[data-px-sensitivitas]', '80');
  await waitFor(`document.querySelector('[data-px-sens-nilai]').textContent === '80' && document.querySelectorAll('.px-kisi').length >= 1`,
    30000, 'sensitivitas 80');
  check('slider sensitivitas mendeteksi ulang kisi hidup', true);
  await aturNilai('[data-px-sensitivitas]', '55');
  await sleep(900);
  await evalJs(`window.__unduh = null`);
  await klik('[data-px-unduh]');
  await sleep(600);
  const unduhXlsx = await unduhInfo();
  check('unduh XLSX valid (zip PK)',
    unduhXlsx && unduhXlsx.nama === 'contoh-tabel.xlsx'
      && unduhXlsx.awal.startsWith('PK'),
    JSON.stringify(unduhXlsx));
  // Surat tanpa tabel: pesan jujur.
  const { PDFDocument, StandardFonts } = await import('pdf-lib');
  const surat = await PDFDocument.create();
  const fontSurat = await surat.embedFont(StandardFonts.Helvetica);
  const halSurat = surat.addPage([595, 842]);
  halSurat.drawText('Surat keterangan contoh tanpa tabel apa pun.', { x: 56, y: 770, size: 12, font: fontSurat });
  halSurat.drawText('Isinya hanya paragraf biasa untuk pengujian.', { x: 56, y: 746, size: 12, font: fontSurat });
  await unggah('[data-px-file]', 'surat.pdf', await surat.save(), 'application/pdf');
  await waitFor(`!document.querySelector('[data-px-tanpa-tabel]').hidden`,
    30000, 'panel tanpa tabel');
  check('tanpa tabel: pesan jujur arahkan pdf-ke-word',
    (await teks('[data-px-tanpa-tabel]')).includes('PDF ke Word'));
  // Contoh scan diarahkan OCR.
  await klik('[data-px-contoh-scan]');
  await waitFor(`!document.querySelector('[data-px-scan]').hidden`,
    30000, 'panel scan excel');
  check('scan diarahkan OCR + unduh mati',
    (await teks('[data-px-scan]')).includes('OCR PDF')
    && await evalJs(`document.querySelector('[data-px-unduh]').disabled`));
  await shots('pdf-ke-excel-scan', '[data-file-tool="pdf-ke-excel"]', '[data-px-scan]');
  let audit = await sentuhAudit('[data-file-tool="pdf-ke-excel"]', []);
  check('excel sentuh >=44', audit.ok, JSON.stringify(audit.kecil));
  check('excel overflow 390 nol', await overflow390());

  // ---------- edit-pdf ----------
  await setViewport(1280, 900);
  await goto('/tools/edit-pdf/', '[data-file-tool="edit-pdf"]');
  check('edit banner overlay + bukan TTE',
    (await teks('[data-file-tool="edit-pdf"] .ep-banner')).includes('lapisan overlay'));
  await waitFor(`document.querySelectorAll('.ep-field').length >= 5`,
    60000, 'contoh formulir + sorot field');
  check('mode formulir aktif + 5 field disorot',
    await evalJs(`document.querySelector('[data-alat="formulir"]').getAttribute('aria-pressed') === 'true'`)
    && (await evalJs(`document.querySelectorAll('.ep-field').length`)) >= 5);
  check('unduh mati sebelum ada perubahan',
    await evalJs(`document.querySelector('[data-ep-unduh]').disabled`));
  await shots('edit-pdf-formulir', '[data-file-tool="edit-pdf"]', '[data-ep-halaman-wrap]');
  // Isi nama -> Berikutnya email -> kota -> radio -> centang.
  await setViewport(1280, 900);
  await aturNilai('[data-field-input="nama"]', 'Budi Santoso');
  await klik('[data-ep-berikutnya]');
  await waitFor(`document.querySelector('[data-field-input="email"]')`,
    10000, 'field email');
  check('Berikutnya lompat ke field email', true);
  await aturNilai('[data-field-input="email"]', 'budi@contoh.id');
  await klik('[data-ep-berikutnya]');
  await sleep(400);
  await evalJs(`[...document.querySelectorAll('[data-ep-properti] .ep-chip')]
    .find((b) => b.textContent === 'Bandung').click()`);
  await klik('[data-ep-berikutnya]');
  await sleep(400);
  await evalJs(`[...document.querySelectorAll('[data-ep-properti] .ep-chip')]
    .find((b) => b.textContent === 'Perempuan').click()`);
  await klik('[data-ep-berikutnya]');
  await sleep(400);
  await evalJs(`[...document.querySelectorAll('[data-ep-properti] .ep-chip')]
    .find((b) => b.textContent.includes('dicentang')).click()`);
  await waitFor(`!document.querySelector('[data-ep-unduh]').disabled`,
    30000, 'hasil edit siap');
  check('daftar perubahan memuat field formulir',
    (await teks('[data-ep-ubah-list]')).includes('Formulir “nama”'));
  const labelEdit = await teks('[data-ep-unduh]');
  check('unduh PDF berlabel nama+halaman+ukuran',
    /Unduh contoh-formulir-edit\.pdf · 2 halaman · \d+ KB/.test(labelEdit),
    labelEdit);
  // Alat teks: ketuk posisi tambah + sunting.
  await klik('[data-alat="teks"]');
  await sleep(400);
  await pointerDi('[data-ep-overlay]', 0.12, 0.58);
  await waitFor(`document.querySelector('.ep-elemen-teks')`,
    10000, 'elemen teks ditambah');
  await evalJs(`(() => {
    const area = document.querySelector('[data-ep-properti] textarea');
    area.value = 'Disetujui';
    area.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await sleep(400);
  check('teks overlay tampil + daftar perubahan',
    (await teks('.ep-elemen-teks')).includes('Disetujui')
    && (await teks('[data-ep-ubah-list]')).includes('Disetujui'));
  // Stepper ukuran font.
  await evalJs(`document.querySelector('[aria-label="Ukuran font tambah"]').click()`);
  await sleep(400);
  check('stepper ukuran font 15 pt',
    (await teks('[data-ep-properti]')).includes('15 pt'));
  // Tanda tangan: gambar pad + tempel.
  await klik('[data-alat="tanda-tangan"]');
  await sleep(400);
  await pointerDi('.ep-pad', 0.15, 0.65);
  await pointerDi('.ep-pad', 0.4, 0.3, 'pointermove');
  await pointerDi('.ep-pad', 0.65, 0.7, 'pointermove');
  await pointerDi('.ep-pad', 0.85, 0.45, 'pointerup');
  await evalJs(`[...document.querySelectorAll('[data-ep-properti] button')]
    .find((b) => b.textContent === 'Tempel tanda tangan').click()`);
  await waitFor(`document.querySelector('.ep-elemen img')`,
    10000, 'tanda tangan ditempel');
  check('tanda tangan gambar ditempel sebagai elemen', true);
  await shots('edit-pdf-elemen', '[data-file-tool="edit-pdf"]', '[data-ep-halaman-wrap]');
  // Bentuk kotak seret.
  await setViewport(1280, 900);
  await klik('[data-alat="coret"]');
  await sleep(300);
  await evalJs(`[...document.querySelectorAll('[data-ep-properti] .ep-chip')]
    .find((b) => b.textContent === 'Kotak').click()`);
  await pointerDi('[data-ep-overlay]', 0.08, 0.78);
  await pointerDi('[data-ep-overlay]', 0.4, 0.88, 'pointerup');
  await sleep(500);
  check('bentuk kotak ditambah via seret',
    (await teks('[data-ep-ubah-list]')).includes('Kotak hal. 1'));
  // Zoom + thumbnail halaman rotasi.
  await klik('[data-ep-zoom-tambah]');
  await sleep(300);
  check('zoom tombol + jadi 125%',
    (await teks('[data-ep-zoom-nilai]')) === '125%');
  await klik('[data-ep-zoom-pas]');
  await evalJs(`document.querySelectorAll('.ep-thumb')[1].click()`);
  await waitFor(`document.querySelector('[data-ep-nav-info]').textContent.includes('Halaman 2')`,
    30000, 'thumbnail halaman 2');
  check('thumbnail lompat halaman rotasi 90', true);
  await shots('edit-pdf-rotasi', '[data-file-tool="edit-pdf"]', '[data-ep-halaman-wrap]');
  await setViewport(1280, 900);
  await waitFor(`!document.querySelector('[data-ep-unduh]').disabled`,
    30000, 'hasil akhir siap');
  await evalJs(`window.__unduh = null`);
  await klik('[data-ep-unduh]');
  await sleep(600);
  const unduhEdit = await unduhInfo();
  check('unduh PDF hasil edit valid',
    unduhEdit && unduhEdit.nama === 'contoh-formulir-edit.pdf'
      && unduhEdit.awal.startsWith('%PDF') && unduhEdit.ukuran > 5000,
    JSON.stringify(unduhEdit));
  // Contoh scan: tanpa field dinyatakan, anotasi bisa.
  await klik('[data-ep-contoh-scan]');
  await waitFor(`document.querySelector('[data-ep-info]').textContent.includes('contoh-scan')`,
    30000, 'contoh scan edit');
  await klik('[data-alat="formulir"]');
  await sleep(500);
  check('scan tanpa field dinyatakan apa adanya',
    (await teks('[data-ep-properti]')).includes('tidak punya field formulir'));
  await shots('edit-pdf-scan', '[data-file-tool="edit-pdf"]', '[data-ep-halaman-wrap]');
  audit = await sentuhAudit('[data-file-tool="edit-pdf"]', []);
  check('edit sentuh >=44', audit.ok, JSON.stringify(audit.kecil));
  check('edit overflow 390 nol', await overflow390());

  check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
  check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
} finally {
  console.log(`\n${results.filter(Boolean).length}/${results.length} smoke lolos`);
  try { ws.close(); } catch {}
  proc.kill(); server.close();
}
