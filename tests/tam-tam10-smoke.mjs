// Smoke CDP TAM-10: word-ke-pdf + pdf-ke-word di dist.
// Word: contoh surat mammoth -> pratinjau lembar A4,
// chip orientasi mengubah layout, tab Excel contoh
// tabel, .doc lama ditolak berpesan, unduh PDF
// berlabel halaman+ukuran. PDF-ke-Word: contoh laporan
// blok berwarna judul/paragraf/tabel, ketuk blok,
// rentang kustom, saklar jeda baris, unduh DOCX,
// contoh scan diarahkan OCR. Sentuh >=44/primer >=52,
// overflow 390, 0 console error, 0 request eksternal.
// Screenshot ke ~/workspace/design-screenshots/ekspansi-fase6-tam10/.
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
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase6-tam10');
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
       .filter((b) => !b.hidden && !b.classList.contains('pw-blok') && b.getBoundingClientRect().height > 0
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
  // ---------- word-ke-pdf ----------
  await setViewport(1280, 900);
  await goto('/tools/word-ke-pdf/', '[data-file-tool="word-ke-pdf"]');
  check('word banner semantik + silang pdf-ke-word',
    (await teks('[data-file-tool="word-ke-pdf"] .wk-banner')).includes('tidak diunggah'));
  await waitFor(`document.querySelectorAll('.wk-lembar').length >= 1 && !document.querySelector('[data-wk-unduh]').disabled`,
    60000, 'contoh surat + PDF siap');
  check('pratinjau lembar contoh tampil',
    await evalJs(`document.querySelector('.wk-lembar').textContent.replace(/\s+/g,'').includes('SuratKeteranganContoh')`));
  const labelUnduh = await teks('[data-wk-unduh]');
  check('unduh PDF berlabel nama+halaman+ukuran',
    /Unduh contoh-surat\.pdf · 1 halaman · \d+ KB/.test(labelUnduh), labelUnduh);
  check('statistik dokumen terisi',
    (await teks('[data-wk-stat-tabel]')) === '1'
    && Number(await teks('[data-wk-stat-kata]')) > 80,
    `kata ${await teks('[data-wk-stat-kata]')}`);
  // Chip mendatar mengubah lembar.
  const lebarTegak = await evalJs(
    `document.querySelector('.wk-lembar').getBoundingClientRect().height`);
  await klik('[data-wk-orientasi] [data-orientasi="landscape"]');
  await sleep(700);
  const lebarMendatar = await evalJs(
    `document.querySelector('.wk-lembar').getBoundingClientRect().height`);
  check('chip mendatar mengubah lembar jadi landskap (lebih pendek)',
    lebarMendatar < lebarTegak * 0.75, `${Math.round(lebarTegak)} -> ${Math.round(lebarMendatar)}`);
  await klik('[data-wk-orientasi] [data-orientasi="portrait"]');
  await sleep(500);
  await shots('word-ke-pdf-pratinjau', '[data-file-tool="word-ke-pdf"]', '[data-wk-pratinjau]');
  // .doc lama ditolak berpesan.
  await setViewport(1280, 900);
  await unggah('[data-wk-file]', 'lama.doc',
    new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1, 2, 3, 4]), 'application/msword');
  await waitFor(`!document.querySelector('[data-wk-warn]').hidden`, 10000, 'peringatan .doc');
  check('.doc lama ditolak dengan arahan .docx',
    (await teks('[data-wk-warn]')).includes('Simpan Sebagai .docx'),
    await teks('[data-wk-warn]'));
  // Tab Excel contoh.
  await klik('[data-wk-mode="excel"]');
  await waitFor(`document.querySelector('.wk-lembar')?.textContent.replace(/\s+/g,'').includes('PenjualanContoh') && !document.querySelector('[data-wk-unduh]').disabled`,
    30000, 'contoh Excel');
  check('tab Excel: tabel contoh jadi lembar PDF',
    (await teks('[data-wk-unduh]')).includes('contoh-penjualan.pdf'),
    await teks('[data-wk-unduh]'));
  await shots('word-ke-pdf-excel', '[data-file-tool="word-ke-pdf"]', '[data-wk-pratinjau]');
  await setViewport(1280, 900);
  await evalJs(`window.__unduh = null`);
  await klik('[data-wk-unduh]');
  await sleep(600);
  const unduhWk = await unduhInfo();
  check('unduh PDF hasil Excel valid',
    unduhWk && unduhWk.nama === 'contoh-penjualan.pdf' && unduhWk.awal.startsWith('%PDF'),
    JSON.stringify(unduhWk));
  let audit = await sentuhAudit('[data-file-tool="word-ke-pdf"]',
    ['Unduh contoh-penjualan.pdf']);
  check('word sentuh >=44 primer >=52', audit.ok, JSON.stringify(audit.kecil));
  await setViewport(390, 844);
  check('word overflow 390 nol', await overflow390());

  // ---------- pdf-ke-word ----------
  await setViewport(1280, 900);
  await goto('/tools/pdf-ke-word/', '[data-file-tool="pdf-ke-word"]');
  check('pdf-ke-word banner rekonstruksi + silang',
    (await teks('[data-file-tool="pdf-ke-word"] .pw-banner')).includes('tidak diunggah'));
  await waitFor(`document.querySelectorAll('.pw-blok').length >= 5 && !document.querySelector('[data-pw-unduh]').disabled`,
    60000, 'contoh laporan + blok + DOCX siap');
  const jenisBlok = await evalJs(
    `[...document.querySelectorAll('.pw-blok')].map((b) => b.className)`);
  check('blok berwarna judul+paragraf+tabel tampil',
    jenisBlok.some((c) => c.includes('pw-blok-judul'))
    && jenisBlok.some((c) => c.includes('pw-blok-paragraf'))
    && jenisBlok.some((c) => c.includes('pw-blok-tabel')),
    `${jenisBlok.length} blok`);
  check('ringkasan 2 halaman 1 tabel',
    (await teks('[data-pw-stat-halaman]')) === '2'
    && (await teks('[data-pw-stat-tabel]')) === '1');
  check('peringatan fidelitas tampil sebelum unduh',
    (await teks('[data-pw-fidelitas]')).includes('bukan layout persis'));
  const labelDocx = await teks('[data-pw-unduh]');
  check('unduh DOCX berlabel nama+halaman+ukuran',
    /Unduh contoh-laporan\.docx · 2 halaman · \d+ KB/.test(labelDocx), labelDocx);
  // Ketuk blok tabel -> daftar blok aktif.
  await evalJs(`document.querySelector('.pw-blok-tabel').click()`);
  await sleep(400);
  check('ketuk blok menyorot item daftar',
    await evalJs(`document.querySelector('.pw-blok-item.pw-aktif')?.textContent.includes('Elektronik') ?? false`));
  await shots('pdf-ke-word-blok', '[data-file-tool="pdf-ke-word"]', '[data-pw-halaman-wrap]');
  // Rentang kustom halaman 2 saja.
  await setViewport(1280, 900);
  await klik('[data-pw-rentang] [data-rentang="kustom"]');
  await aturNilai('[data-pw-kustom]', '2');
  await waitFor(`document.querySelector('[data-pw-stat-halaman]').textContent === '1' && !document.querySelector('[data-pw-unduh]').disabled`,
    30000, 'rentang kustom 2');
  check('rentang kustom membatasi hasil 1 halaman',
    (await teks('[data-pw-unduh]')).includes('· 1 halaman ·'),
    await teks('[data-pw-unduh]'));
  await klik('[data-pw-rentang] [data-rentang="semua"]');
  await waitFor(`!document.querySelector('[data-pw-unduh]').disabled`, 30000, 'semua halaman lagi');
  // Saklar jeda baris: paragraf bertambah.
  const paragrafGabung = Number(await teks('[data-pw-stat-paragraf]'));
  await klik('[data-pw-gabung] [data-gabung="tidak"]');
  await waitFor(`Number(document.querySelector('[data-pw-stat-paragraf]').textContent) > ${paragrafGabung} && !document.querySelector('[data-pw-unduh]').disabled`, 30000, 'jeda baris');
  const paragrafJeda = Number(await teks('[data-pw-stat-paragraf]'));
  check('saklar jeda baris memecah paragraf',
    paragrafJeda > paragrafGabung, `${paragrafGabung} -> ${paragrafJeda}`);
  await klik('[data-pw-gabung] [data-gabung="ya"]');
  await waitFor(`!document.querySelector('[data-pw-unduh]').disabled`, 30000, 'gabung lagi');
  await evalJs(`window.__unduh = null`);
  await klik('[data-pw-unduh]');
  await sleep(600);
  const unduhPw = await unduhInfo();
  check('unduh DOCX valid (zip PK)',
    unduhPw && unduhPw.nama === 'contoh-laporan.docx' && unduhPw.awal.startsWith('PK'),
    JSON.stringify(unduhPw));
  // Contoh scan diarahkan OCR.
  await klik('[data-pw-contoh-scan]');
  await waitFor(`!document.querySelector('[data-pw-scan]').hidden`, 30000, 'panel scan');
  check('scan tanpa teks diarahkan OCR + unduh mati',
    (await teks('[data-pw-scan]')).includes('OCR PDF')
    && await evalJs(`document.querySelector('[data-pw-unduh]').disabled`));
  await shots('pdf-ke-word-scan', '[data-file-tool="pdf-ke-word"]', '[data-pw-scan]');
  audit = await sentuhAudit('[data-file-tool="pdf-ke-word"]', []);
  check('pdf-ke-word sentuh >=44', audit.ok, JSON.stringify(audit.kecil));
  check('pdf-ke-word overflow 390 nol', await overflow390());

  check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
  check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
} finally {
  console.log(`\n${results.filter(Boolean).length}/${results.length} smoke lolos`);
  try { ws.close(); } catch {}
  proc.kill(); server.close();
}
