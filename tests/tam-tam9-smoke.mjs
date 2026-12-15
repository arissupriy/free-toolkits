// Smoke CDP TAM-9: ocr-pdf + redaksi-pdf di dist.
// Redaksi: contoh slip gaji, cari-teks 3201 semua
// kemunculan, seret kotak manual, proses raster, panel
// verifikasi sebelum/sesudah bersih, unduh PDF.
// OCR-PDF: contoh scan 2 halaman, unduhan berlabel,
// strip progres terisi, sorot kata, statistik, unduh
// searchable + txt. Sentuh >=44/primer >=52, overflow
// 390, 0 console error, 0 request eksternal.
// Screenshot ke ~/workspace/design-screenshots/ekspansi-fase6-tam9/.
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
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase6-tam9');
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
       .filter((b) => !b.hidden && !b.classList.contains('op-kotak') && !b.classList.contains('rd-handle') && b.getBoundingClientRect().height > 0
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
  // ---------- redaksi-pdf ----------
  await setViewport(1280, 900);
  await goto('/tools/redaksi-pdf/', '[data-file-tool="redaksi-pdf"]');
  check('redaksi banner permanen + silang crop/PII',
    (await teks('[data-file-tool="redaksi-pdf"] .rd-banner')).includes('Redaksi permanen'));
  await waitFor(`document.querySelector('[data-rd-nav-info]').textContent.includes('Halaman 1 dari 3')`,
    30000, 'contoh redaksi termuat');
  check('redaksi contoh 3 halaman tampil', true, await teks('[data-rd-nav-info]'));
  // Cari-teks 3201 -> semua kemunculan.
  await aturNilai('[data-rd-cari-input]', '3201');
  await klik('[data-rd-cari-form] button[type="submit"]');
  await waitFor(`document.querySelector('[data-rd-cari-note]').textContent.includes('ditemukan')`,
    30000, 'cari 3201');
  const cariNote = await teks('[data-rd-cari-note]');
  check('cari-teks 3201 menemukan kemunculan multi-halaman',
    /ditemukan [2-9]/.test(cariNote), cariNote);
  await klik('[data-rd-cari-semua]');
  await sleep(400);
  const jumlahArea = await evalJs(
    `document.querySelectorAll('[data-rd-area-list] .rd-area-item').length`);
  check('redaksi semua kemunculan menambah area', jumlahArea >= 2, `${jumlahArea} area`);
  check('kotak hitam tampil di halaman aktif',
    await evalJs(`document.querySelectorAll('.rd-kotak').length`) >= 1);
  // Seret kotak manual di halaman aktif (pointer events sintetis).
  await evalJs(`(() => {
    const el = document.querySelector('[data-rd-halaman]');
    const r = el.getBoundingClientRect();
    const buat = (type, x, y) => new PointerEvent(type, {
      bubbles: true, pointerId: 7, clientX: r.left + x * r.width,
      clientY: r.top + y * r.height, isPrimary: true });
    el.dispatchEvent(buat('pointerdown', 0.12, 0.55));
    el.dispatchEvent(buat('pointermove', 0.55, 0.62));
    el.dispatchEvent(buat('pointerup', 0.55, 0.62));
  })()`);
  await sleep(400);
  const jumlahArea2 = await evalJs(
    `document.querySelectorAll('[data-rd-area-list] .rd-area-item').length`);
  check('seret manual menambah kotak + stepper tampil',
    jumlahArea2 === jumlahArea + 1
    && await evalJs(`!document.querySelector('[data-rd-stepper-wrap]').hidden`),
    `${jumlahArea} -> ${jumlahArea2}`);
  await shots('redaksi-pdf-kotak', '[data-file-tool="redaksi-pdf"]', '.rd-panggung');
  // Proses + verifikasi.
  await setViewport(1280, 900);
  await klik('[data-rd-proses]');
  await waitFor(`!document.querySelector('[data-rd-verifikasi]').hidden`,
    60000, 'panel verifikasi');
  const verif = await teks('[data-rd-verifikasi-isi]');
  check('panel verifikasi: 3201 tidak ditemukan sesudah',
    verif.includes('"3201"') && verif.includes('tidak ditemukan'), verif.slice(0, 220));
  check('panel verifikasi: halaman raster tanpa lapisan teks',
    verif.includes('tanpa lapisan teks'));
  check('panel verifikasi: metadata dibersihkan',
    verif.includes('Metadata judul') && verif.includes('Dokumen teredaksi'));
  check('status redaksi terverifikasi',
    (await teks('[data-rd-status]')).includes('terverifikasi'),
    await teks('[data-rd-status]'));
  await klik('[data-rd-unduh]');
  await sleep(600);
  const unduhRed = await unduhInfo();
  check('unduh PDF teredaksi berlabel',
    unduhRed && unduhRed.nama.endsWith('-teredaksi.pdf') && unduhRed.awal.startsWith('%PDF'),
    JSON.stringify(unduhRed));
  await shots('redaksi-pdf-verifikasi', '[data-file-tool="redaksi-pdf"]', '[data-rd-verifikasi]');
  let audit = await sentuhAudit('[data-file-tool="redaksi-pdf"]',
    ['Redaksi permanen', 'Unduh contoh-slip-gaji']);
  check('redaksi sentuh >=44 primer >=52', audit.ok, JSON.stringify(audit.kecil));
  check('redaksi overflow 390 nol', await overflow390());

  // ---------- ocr-pdf ----------
  await setViewport(1280, 900);
  await goto('/tools/ocr-pdf/', '[data-file-tool="ocr-pdf"]');
  check('ocr-pdf banner tanpa unggah + silang',
    (await teks('[data-file-tool="ocr-pdf"] .op-banner')).includes('tidak diunggah'));
  await waitFor(`document.querySelector('[data-op-nav-info]').textContent.includes('Halaman 1 dari 2')`,
    30000, 'contoh scan termuat');
  const labelAwal = await teks('[data-op-jalan]');
  check('tombol OCR menyebut unduhan pertama + halaman',
    /Unduh engine|OCR 2 halaman/.test(labelAwal), labelAwal);
  check('strip thumbnail 2 halaman', await evalJs(
    `document.querySelectorAll('[data-op-strip] .op-thumb').length`) === 2);
  await klik('[data-op-jalan]');
  await waitFor(`document.querySelector('[data-op-status]').textContent.includes('OCR selesai')`,
    180000, 'OCR contoh selesai');
  const stat = await teks('[data-op-stat]');
  check('statistik kata/keyakinan tampil', /kata dari 2 halaman/.test(stat), stat);
  check('sorot kata di halaman aktif',
    await evalJs(`document.querySelectorAll('.op-kotak').length`) >= 5,
    `${await evalJs(`document.querySelectorAll('.op-kotak').length`)} kotak`);
  check('strip progres selesai per halaman', await evalJs(
    `[...document.querySelectorAll('.op-thumb-status')].every((e) => e.textContent.includes('kata'))`));
  await evalJs(`window.__unduh = null`);
  await klik('[data-op-unduh]');
  await sleep(600);
  const unduhOcr = await unduhInfo();
  check('unduh PDF searchable berlabel',
    unduhOcr && unduhOcr.nama.endsWith('-searchable.pdf') && unduhOcr.awal.startsWith('%PDF'),
    JSON.stringify(unduhOcr));
  await evalJs(`window.__unduh = null`);
  await klik('[data-op-unduh-lain]');
  await sleep(600);
  const unduhTxt = await unduhInfo();
  check('unduh .txt hasil OCR', unduhTxt && unduhTxt.nama.endsWith('-ocr.txt'),
    JSON.stringify(unduhTxt));
  await shots('ocr-pdf-hasil', '[data-file-tool="ocr-pdf"]', '.op-panggung');
  audit = await sentuhAudit('[data-file-tool="ocr-pdf"]',
    ['Unduh contoh-scan-searchable.pdf']);
  check('ocr-pdf sentuh >=44 primer >=52', audit.ok, JSON.stringify(audit.kecil));
  check('ocr-pdf overflow 390 nol', await overflow390());

  check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
  check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
} finally {
  console.log(`\n${results.filter(Boolean).length}/${results.length} smoke lolos`);
  try { ws.close(); } catch {}
  proc.kill(); server.close();
}
