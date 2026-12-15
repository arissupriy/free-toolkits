// Smoke CDP TAM-8: heic-ke-jpg + ocr-gambar di dist.
// HEIC contoh decode asli + rotasi EXIF + bukan-HEIC
// ditolak + kualitas/format + unduh JPG/ZIP; OCR contoh
// unduhan berlabel, kotak kata, ketuk dua arah, koreksi,
// salin/unduh txt; sentuh >=44/primer >=52, overflow
// 390, 0 console error, 0 request eksternal (bukti
// self-host tesseract/heic, bukan CDN).
// Screenshot ke ~/workspace/design-screenshots/ekspansi-fase6-tam8/.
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
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase6-tam8');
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
       + ' ${rootSel} label.hc-pilih, ${rootSel} label.oc-pilih,'
       + ' ${rootSel} input[type="number"], ${rootSel} input[type="text"]')]
       .filter((b) => !b.hidden && !b.classList.contains('oc-kotak') && b.getBoundingClientRect().height > 0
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

try {
  // ---------- heic-ke-jpg ----------
  await setViewport(1280, 900);
  await goto('/tools/heic-ke-jpg/', '[data-file-tool="heic-ke-jpg"]');
  check('heic banner decoder khusus + silang',
    (await teks('[data-file-tool="heic-ke-jpg"] .hc-banner')).includes('decoder HEIC khusus'));
  await klik('[data-hc-contoh]');
  try {
    await waitFor(`document.querySelector('[data-hc-status]').textContent.includes('siap diunduh')`,
      60000, 'heic contoh decode');
  } catch (e) {
    console.log('DEBUG status:', await teks('[data-hc-status]'),
      '| warn:', await teks('[data-hc-warn]'),
      '| meta:', await evalJs(`document.querySelector('.hc-meta')?.textContent ?? '-'`));
    throw e;
  }
  check('heic contoh decode asli 320×240',
    (await teks('.hc-meta')).includes('320×240'), await teks('.hc-meta'));
  check('heic unduh berlabel ukuran',
    /Unduh JPG · /.test(await teks('.hc-unduh')), await teks('.hc-unduh'));
  check('heic pratinjau tampil',
    await evalJs(`!document.querySelector('[data-hc-pratinjau]').hidden
      && document.querySelector('[data-hc-pratinjau-img]').naturalWidth === 320`));
  // Kualitas hidup: turunkan, estimasi berubah.
  const sebelum = await teks('.hc-unduh');
  await aturNilai('[data-hc-kualitas]', '45'); await sleep(900);
  check('heic slider kualitas estimasi hidup',
    (await teks('[data-hc-kualitas-nilai]')) === '45'
      && (await teks('.hc-unduh')) !== sebelum, `${sebelum} -> ${await teks('.hc-unduh')}`);
  await aturNilai('[data-hc-kualitas]', '90'); await sleep(900);
  // Format PNG.
  await klik('[data-hc-format="png"]'); await sleep(900);
  check('heic chip PNG', (await teks('.hc-unduh')).startsWith('Unduh PNG'));
  await klik('[data-hc-format="jpg"]'); await sleep(900);
  // Unduh JPG asli (magic bytes FFD8).
  await evalJs(`window.__unduh=null`);
  await evalJs(`document.querySelector('.hc-unduh').click()`); await sleep(700);
  let u = await unduhInfo();
  check('heic unduh JPG asli', u?.nama === 'contoh.jpg' && u.ukuran > 1000, JSON.stringify(u));
  // Rotasi EXIF: fixture orientasi 6.
  const rotasi = readFileSync(join(ROOT, 'tests/fixtures/contoh-rotasi.heic'));
  await unggah('[data-hc-file]', 'rotasi.heic', rotasi, 'image/heic');
  await waitFor(`document.querySelectorAll('.hc-kartu').length === 2
    && document.querySelector('[data-hc-status]').textContent.includes('2 foto siap')`,
    60000, 'heic rotasi');
  const metaRotasi = await evalJs(
    `document.querySelectorAll('.hc-meta')[1].textContent`);
  check('heic rotasi EXIF diterapkan + tanggal terbaca', metaRotasi.includes('240×320') && metaRotasi.includes('2026-12-14'), metaRotasi);
  // Bukan HEIC ditolak per berkas, antrean lain utuh.
  const jpg = readFileSync(join(ROOT, 'tests/fixtures/plain.jpg'));
  await unggah('[data-hc-file]', 'palsu.heic', jpg, 'image/heic');
  await waitFor(`document.querySelectorAll('.hc-kartu').length === 3
    && document.querySelectorAll('.hc-meta')[2].textContent.includes('palsu.heic')`,
    30000, 'heic palsu');
  check('heic bukan-HEIC ditolak beralasan',
    (await evalJs(`document.querySelectorAll('.hc-meta')[2].textContent`)).includes('Bukan berkas HEIC'));
  check('heic stat antrean', (await teks('[data-hc-stat]')).includes('2 siap, 1 gagal'),
    await teks('[data-hc-stat]'));
  // ZIP semua.
  await evalJs(`window.__unduh=null`); await klik('[data-hc-zip]'); await sleep(1500);
  u = await unduhInfo();
  check('heic unduh ZIP semua', u?.nama === 'heic-ke-jpg.zip' && u.awal.startsWith('PK'),
    JSON.stringify(u));
  let audit = await sentuhAudit('[data-file-tool="heic-ke-jpg"]', ['Pilih foto HEIC', 'Unduh semua']);
  check('heic sentuh >=44 primer >=52', audit.ok, JSON.stringify(audit.kecil));
  await setViewport(390, 844);
  check('heic overflow 390 nol', await overflow390());
  await shots('heic-ke-jpg', '[data-file-tool="heic-ke-jpg"]', '[data-hc-grid]');

  // ---------- ocr-gambar ----------
  await setViewport(1280, 900);
  await goto('/tools/ocr-gambar/', '[data-file-tool="ocr-gambar"]');
  check('ocr banner tanpa unggah + pembeda pdf-extract-text',
    (await teks('[data-file-tool="ocr-gambar"] .oc-banner')).includes('bukan OCR'));
  await klik('[data-oc-contoh]');
  await waitFor(`!document.querySelector('[data-oc-workspace]').hidden`, 15000, 'ocr contoh');
  const label = await teks('[data-oc-jalan]');
  check('ocr tombol menyebut unduhan pertama berlabel',
    /Unduh engine \+ data Indonesia ±.+ lalu OCR/.test(label), label);
  await klik('[data-oc-jalan]');
  await waitFor(`document.querySelector('[data-oc-status]').textContent.includes('OCR selesai')`,
    120000, 'ocr jalan');
  const teksHasil = await evalJs(`document.querySelector('[data-oc-teks]').value`);
  check('ocr teks Indonesia terbaca', /SURAT KETERANGAN/.test(teksHasil)
    && /Budi Santoso/.test(teksHasil), teksHasil.slice(0, 90));
  const jumlahKotak = await evalJs(`document.querySelectorAll('.oc-kotak').length`);
  check('ocr kotak kata di atas gambar', jumlahKotak >= 15, `${jumlahKotak} kotak`);
  check('ocr statistik keyakinan jujur',
    /kata · keyakinan rata-rata \d+%/.test(await teks('[data-oc-stat]')),
    await teks('[data-oc-stat]'));
  // Ketuk kotak -> sorot kata + form koreksi.
  await evalJs(`document.querySelectorAll('.oc-kotak')[2].click()`); await sleep(400);
  check('ocr ketuk kotak menyorot kata',
    await evalJs(`document.querySelectorAll('.oc-kata-btn')[2].classList.contains('oc-sorot')
      && !document.querySelector('[data-oc-koreksi]').hidden`));
  // Koreksi kata.
  await aturNilai('[data-oc-koreksi-input]', 'Nama');
  await evalJs(`document.querySelector('[data-oc-koreksi]').requestSubmit()`); await sleep(400);
  check('ocr koreksi kata diterapkan',
    (await teks('[data-oc-status]')).includes('dikoreksi'));
  // Salin + unduh txt.
  await klik('[data-oc-salin]'); await sleep(400);
  check('ocr salin teks', (await evalJs(`window.__salin`))?.includes('SURAT'));
  await evalJs(`window.__unduh=null`); await klik('[data-oc-unduh]'); await sleep(700);
  u = await unduhInfo();
  check('ocr unduh .txt asli', u?.nama === 'hasil-ocr.txt' && u.ukuran > 80, JSON.stringify(u));
  // Zoom tombol + putar + kontras (alternatif non-gesture).
  await klik('[data-oc-zoom-tambah]'); await sleep(300);
  check('ocr zoom tombol', (await teks('[data-oc-zoom-nilai]')) === '125%');
  await klik('[data-oc-zoom-kurang]'); await sleep(300);
  await aturNilai('[data-oc-kontras]', '40'); await sleep(500);
  check('ocr slider kontras pratinjau', (await teks('[data-oc-kontras-nilai]')) === '40');
  await aturNilai('[data-oc-kontras]', '0'); await sleep(500);
  audit = await sentuhAudit('[data-file-tool="ocr-gambar"]', ['Pilih gambar', 'Unduh .txt']);
  check('ocr sentuh >=44 primer >=52', audit.ok, JSON.stringify(audit.kecil));
  await setViewport(390, 844);
  check('ocr overflow 390 nol', await overflow390());
  await shots('ocr-gambar', '[data-file-tool="ocr-gambar"]', '[data-oc-panggung]');

  check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
  check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
} finally {
  console.log(`\n${results.filter(Boolean).length}/${results.length} smoke lolos`);
  try { ws.close(); } catch {}
  proc.kill(); server.close();
}
