// Smoke CDP Sprint TAM-2 (Fase 6): pdf-booklet +
// potong-halaman-pdf + bandingkan-pdf di dist hasil build.
// Booklet: contoh 8 halaman urutan [8,1], mode 2-up/4-up,
// kertas F4, unggah fixture 10 halaman (kosong dinyatakan),
// unduh PDF. Crop: preset margin otomatis/persegi, stepper
// mm, scope semua, strip 3 halaman, unggah fixture, unduh
// PDF, crop bukan redaksi. Bandingkan: contoh revisi
// berubah/baru, peta ketuk, slider, lompat perubahan,
// salin ringkasan, unduh laporan HTML. Sentuh >=44/primer
// >=52, overflow 390, 0 console error, 0 request eksternal.
// Screenshot desktop+mobile berinteraksi ke
// ~/workspace/design-screenshots/ekspansi-fase6-tam2/.
// Safari/Firefox/perangkat nyata UNVERIFIED headless.
// Jalankan sesudah build: node tests/tam-tam2-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument, StandardFonts } from 'pdf-lib';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase6-tam2');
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
       + ' ${rootSel} label.bk-unggah, ${rootSel} label.cp-unggah, ${rootSel} label.bp-unggah,'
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
// Fixture PDF dibuat lokal (pdf-lib) untuk unggah smoke.
async function fixtureB64(jumlah, judul) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (let i = 1; i <= jumlah; i++) {
    const page = doc.addPage([419.53, 595.28]);
    page.drawText(`${judul} ${i}`, { x: 56, y: 500, size: 26, font });
    page.drawText('Baris isi fixture untuk smoke TAM-2.', { x: 56, y: 460, size: 13, font });
  }
  return Buffer.from(await doc.save()).toString('base64');
}
const unggahPdf = (sel, b64, nama) => evalJs(`(async () => {
  const bin = atob(${JSON.stringify('B64')});
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const dt = new DataTransfer();
  dt.items.add(new File([bytes], ${JSON.stringify('NAMA')}, { type: 'application/pdf' }));
  const input = document.querySelector('${sel}');
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`.replace('B64', b64).replace('NAMA', nama));

// ---------- pdf-booklet ----------
const BK = '[data-file-tool="pdf-booklet"]';
await setViewport(390, 844);
await goto('/tools/pdf-booklet/', BK);
await waitFor(`document.querySelector('${BK} [data-bk-nav-info]')?.textContent.includes('Lembar 1 dari 4')`, 30000, 'contoh booklet');
const badgeBk = await evalJs(`[...document.querySelectorAll('${BK} .bk-nomor')].map((e) => e.textContent)`);
check('booklet contoh urutan lembar pertama [8,1] + garis lipat',
  JSON.stringify(badgeBk) === JSON.stringify(['hal. 8', 'hal. 1'])
  && await evalJs(`Boolean(document.querySelector('${BK} .bk-garis-lipat'))`),
  JSON.stringify(badgeBk));
await waitFor(`document.querySelector('${BK} [data-bk-unduh]')?.textContent.includes('KB')`, 30000, 'label ukuran booklet');
check('booklet petunjuk duplex sisi pendek + label unduh lembar/ukuran',
  (await teks(`${BK} [data-bk-duplex]`)).includes('sisi pendek')
  && /Unduh .* · 4 lembar · \d+ KB/.test(await teks(`${BK} [data-bk-unduh]`)),
  await teks(`${BK} [data-bk-unduh]`));
await klik(`${BK} [data-bk-sesudah]`);
await sleep(900);
const badgeBk2 = await evalJs(`[...document.querySelectorAll('${BK} .bk-nomor')].map((e) => e.textContent)`);
check('booklet lembar belakang [2,7]',
  JSON.stringify(badgeBk2) === JSON.stringify(['hal. 2', 'hal. 7'])
  && (await teks(`${BK} [data-bk-nav-info]`)).includes('sisi belakang'),
  JSON.stringify(badgeBk2));
await klik(`${BK} [data-bk-mode="4up"]`);
await sleep(900);
check('booklet mode 4-up 2 lembar potret',
  (await teks(`${BK} [data-bk-nav-info]`)).includes('Lembar 1 dari 2')
  && (await teks(`${BK} [data-bk-stat]`)).includes('potret'),
  await teks(`${BK} [data-bk-stat]`));
await klik(`${BK} [data-bk-mode="booklet"]`);
await klik(`${BK} [data-bk-kertas="F4"]`);
await sleep(900);
await unggahPdf(`${BK} [data-bk-file]`, await fixtureB64(10, 'Modul'), 'modul-10.pdf');
await waitFor(`document.querySelector('${BK} [data-bk-stat]')?.textContent.includes('10 halaman sumber')`, 30000, 'unggah booklet 10');
check('booklet unggah 10 halaman: 2 kosong dinyatakan',
  (await teks(`${BK} [data-bk-stat]`)).includes('2 halaman kosong ditambahkan'),
  await teks(`${BK} [data-bk-stat]`));
const sentuhBk = await sentuhAudit(BK, ['Unduh']);
check('booklet sentuh >=44/primer >=52', sentuhBk.ok, JSON.stringify(sentuhBk.kecil));
check('booklet overflow 390 = 0', await overflow390());
await shots('pdf-booklet', BK, '.bk-panggung');
await evalJs(`window.__unduh = null`);
await klik(`${BK} [data-bk-unduh]`);
await sleep(1200);
const unduhBk = await unduhInfo();
check('booklet unduh PDF asli',
  unduhBk?.nama === 'modul-10-booklet.pdf'
  && JSON.stringify(unduhBk.magic) === JSON.stringify([37, 80, 68, 70]),
  JSON.stringify(unduhBk));

// ---------- potong-halaman-pdf ----------
const CP = '[data-file-tool="potong-halaman-pdf"]';
await goto('/tools/potong-halaman-pdf/', CP);
await waitFor(`document.querySelector('${CP} [data-cp-nav-info]')?.textContent.includes('Halaman 1 dari 3')`, 30000, 'contoh crop');
check('crop contoh + banner bukan redaksi + strip 3 halaman',
  (await teks(`${CP} .cp-banner`)).includes('bukan redaksi')
  && await evalJs(`document.querySelectorAll('${CP} .cp-thumb').length`) === 3);
const dimensiAwal = await teks(`${CP} [data-cp-dimensi]`);
await klik(`${CP} [data-cp-preset="otomatis"]`);
await sleep(600);
check('crop preset margin otomatis mengubah dimensi tanpa peringatan teks',
  (await teks(`${CP} [data-cp-dimensi]`)) !== dimensiAwal
  && await evalJs(`document.querySelector('${CP} [data-cp-peringatan]').hidden`),
  await teks(`${CP} [data-cp-dimensi]`));
await klik(`${CP} [data-cp-preset="persegi"]`);
await sleep(400);
const dimensiPersegi = await teks(`${CP} [data-cp-dimensi]`);
check('crop preset persegi dimensi sama sisi', /→ sesudah potong (\d+)×\1 mm/.test(dimensiPersegi), dimensiPersegi);
await evalJs(`document.querySelector('${CP} [data-cp-tambah="kiri"]').click()`);
await klik(`${CP} [data-cp-scope="semua"]`);
await sleep(500);
check('crop stepper mm + scope semua halaman',
  (await teks(`${CP} [data-cp-scope-note]`)).includes('3 halaman'),
  await teks(`${CP} [data-cp-scope-note]`));
// Seret bingkai lewat pointer events sintetis.
await evalJs(`(() => {
  const b = document.querySelector('${CP} [data-cp-bingkai]');
  const r = b.getBoundingClientRect();
  const opts = (x, y) => ({ pointerId: 7, clientX: x, clientY: y, bubbles: true });
  b.dispatchEvent(new PointerEvent('pointerdown', opts(r.left + r.width / 2, r.top + r.height / 2)));
  const h = document.querySelector('${CP} [data-cp-halaman]');
  h.dispatchEvent(new PointerEvent('pointermove', opts(r.left + r.width / 2 + 24, r.top + r.height / 2)));
  h.dispatchEvent(new PointerEvent('pointerup', opts(r.left + r.width / 2 + 24, r.top + r.height / 2)));
})()`);
await sleep(400);
check('crop seret bingkai menggeser stepper kiri',
  Number(await evalJs(`document.querySelector('${CP} [data-cp-mm="kiri"]').value`)) > 0,
  await evalJs(`document.querySelector('${CP} [data-cp-mm="kiri"]').value`));
await unggahPdf(`${CP} [data-cp-file]`, await fixtureB64(2, 'Dokumen'), 'dokumen-2.pdf');
await waitFor(`document.querySelector('${CP} [data-cp-nav-info]')?.textContent.includes('dari 2')`, 30000, 'unggah crop');
check('crop unggah fixture lokal', (await teks(`${CP} [data-cp-file-note]`)).includes('dokumen-2.pdf'));
const sentuhCp = await sentuhAudit(CP, ['Unduh']);
check('crop sentuh >=44/primer >=52 (handle+stepper+strip)', sentuhCp.ok, JSON.stringify(sentuhCp.kecil));
check('crop overflow 390 = 0', await overflow390());
await shots('potong-halaman-pdf', CP, '.cp-panggung');
await evalJs(`window.__unduh = null`);
await klik(`${CP} [data-cp-unduh]`);
await sleep(1200);
const unduhCp = await unduhInfo();
check('crop unduh PDF asli + status bukan redaksi',
  unduhCp?.nama === 'dokumen-2-potong-margin.pdf'
  && JSON.stringify(unduhCp.magic) === JSON.stringify([37, 80, 68, 70])
  && (await teks(`${CP} [data-cp-status]`)).includes('crop bukan redaksi'),
  JSON.stringify(unduhCp));

// ---------- bandingkan-pdf ----------
const BP = '[data-file-tool="bandingkan-pdf"]';
await goto('/tools/bandingkan-pdf/', BP);
await waitFor(`document.querySelectorAll('${BP} .bp-sel').length === 5`, 30000, 'contoh banding');
check('bandingkan contoh: 2 berubah, 1 baru, peta 5 sel',
  (await teks(`${BP} [data-bp-stat-berubah]`)) === '2'
  && (await teks(`${BP} [data-bp-stat-baru]`)) === '1 / 0'
  && (await teks(`${BP} [data-bp-nav-info]`)).includes('berubah'),
  await teks(`${BP} [data-bp-status]`));
check('bandingkan diff teks sorotan enam/lima',
  (await teks(`${BP} [data-bp-diff-b]`)).includes('enam')
  && (await teks(`${BP} [data-bp-diff-a]`)).includes('lima')
  && await evalJs(`document.querySelectorAll('${BP} [data-bp-ubah]').length`) >= 2);
await evalJs(`document.querySelectorAll('${BP} .bp-sel')[4].click()`);
await sleep(900);
check('bandingkan ketuk peta halaman baru',
  (await teks(`${BP} [data-bp-nav-info]`)).includes('Halaman 5')
  && (await teks(`${BP} [data-bp-diff-a]`)).includes('tidak ada di A'),
  await teks(`${BP} [data-bp-nav-info]`));
await evalJs(`document.querySelectorAll('${BP} .bp-sel')[1].click()`);
await sleep(900);
await aturNilai(`${BP} [data-bp-ba-range]`, '80');
await sleep(300);
check('bandingkan slider before/after 80%',
  (await teks(`${BP} [data-bp-ba-nilai]`)) === '80%');
await klik(`${BP} [data-bp-lompat]`);
await sleep(500);
check('bandingkan lompat perubahan menyorot',
  await evalJs(`document.querySelectorAll('${BP} .bp-sorot').length`) === 1,
  await teks(`${BP} [data-bp-status]`));
await klik(`${BP} [data-bp-salin]`);
await sleep(400);
check('bandingkan salin ringkasan',
  (await evalJs(`window.__salin ?? ''`)).includes('Bandingkan PDF'));
const sentuhBp = await sentuhAudit(BP, ['Unduh laporan']);
check('bandingkan sentuh >=44/primer >=52 (peta JS)', sentuhBp.ok, JSON.stringify(sentuhBp.kecil));
check('bandingkan overflow 390 = 0', await overflow390());
await shots('bandingkan-pdf', BP, '.bp-panggung');
await evalJs(`window.__unduh = null`);
await klik(`${BP} [data-bp-unduh]`);
await sleep(800);
const unduhBp = await unduhInfo();
check('bandingkan unduh laporan HTML mandiri',
  unduhBp?.nama === 'laporan-bandingkan-pdf.html'
  && unduhBp.teks.includes('<!doctype html>'),
  JSON.stringify(unduhBp));

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
console.log(`\n${results.filter(Boolean).length}/${results.length} smoke TAM-2 lolos; screenshot di ${SHOTS}`);
ws.close();
proc.kill();
server.close();
