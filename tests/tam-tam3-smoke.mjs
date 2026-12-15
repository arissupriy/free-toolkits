// Smoke CDP Sprint TAM-3 (Fase 6): keterbacaan-teks +
// teks-tulisan-tangan + font-subset di dist hasil build.
// Keterbacaan: contoh tersorot merah, skor+komponen, kata
// sulit ketuk, teks pendek tanpa skor, salin+unduh laporan.
// Tulisan tangan: kanvas A4 hidup, gaya/kertas/pulpen,
// slider, karakter tak didukung ditandai, unduh PNG
// 1240x1754. Font-subset: unggah fixture OFL Caveat dari
// dist, glyph grid, preset, meter, unduh WOFF2 subset
// magic wOF2 lebih kecil, snippet salin, berkas rusak
// ditolak. Sentuh >=44/primer >=52, overflow 390, 0
// console error, 0 request eksternal. Screenshot
// desktop+mobile berinteraksi ke
// ~/workspace/design-screenshots/ekspansi-fase6-tam3/.
// Safari/Firefox/perangkat nyata UNVERIFIED headless.
// Jalankan sesudah build: node tests/tam-tam3-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase6-tam3');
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

// ---------- Keterbacaan ----------
const KT = '[data-file-tool="keterbacaan-teks"]';
await setViewport(390, 844);
await goto('/tools/keterbacaan-teks/', KT);
check('keterbacaan skor contoh + label relatif',
  /^\d+$/.test(await teks(`${KT} [data-kt-skor]`)),
  `skor ${await teks(`${KT} [data-kt-skor]`)} ${await teks(`${KT} [data-kt-label]`)}`);
check('keterbacaan sorotan merah kalimat berat contoh',
  await evalJs(`document.querySelectorAll('${KT} .kt-kal-sulit').length >= 1
    && document.querySelectorAll('${KT} .kt-kal-mudah').length >= 1`));
check('keterbacaan komponen tampil (bukan angka saja)',
  (await teks(`${KT} [data-kt-komponen]`)).includes('Suku kata / kata'));
await evalJs(`document.querySelector('${KT} [data-kt-kata-sulit] button').click()`);
await sleep(300);
check('keterbacaan kata sulit ketuk alasan',
  (await teks(`${KT} [data-kt-status]`)).includes('suku kata'));
await shots('keterbacaan-teks', KT, '[data-kt-sorotan]');
const sentuhKt = await sentuhAudit(KT, ['Unduh laporan']);
check('keterbacaan sentuh >=44 primer >=52', sentuhKt.ok,
  JSON.stringify(sentuhKt.kecil));
check('keterbacaan overflow 390 nol', await overflow390());
await aturNilai(`${KT} [data-kt-teks]`, 'Halo dunia. Ini pendek.');
await sleep(400);
check('keterbacaan teks pendek tanpa skor palsu',
  (await teks(`${KT} [data-kt-skor]`)) === '—'
  && (await teks(`${KT} [data-kt-label]`)).includes('terlalu pendek'));
await klik(`${KT} [data-kt-contoh]`);
await sleep(400);
await klik(`${KT} [data-kt-salin]`);
await sleep(300);
check('keterbacaan salin laporan jujur UNVERIFIED',
  await evalJs(`window.__salin?.includes('bukan standar resmi')`));
await evalJs(`window.__unduh = null`);
await klik(`${KT} [data-kt-unduh-txt]`);
await sleep(500);
const unduhKt = await unduhInfo();
check('keterbacaan unduh laporan .txt',
  unduhKt?.nama === 'laporan-keterbacaan.txt'
  && unduhKt.teks.includes('LAPORAN KETERBACAAN'));

// ---------- Tulisan tangan ----------
const TT = '[data-file-tool="teks-tulisan-tangan"]';
await goto('/tools/teks-tulisan-tangan/', TT);
await sleep(1200);
check('tulisan tangan contoh + stat halaman',
  /kata · 1 halaman A4/.test(await teks(`${TT} [data-tt-stat]`)),
  await teks(`${TT} [data-tt-stat]`));
check('tulisan tangan label unduh PNG A4 ukuran',
  /Unduh PNG A4 halaman 1 · 1240×1754 · [\d,]+ (KB|MB)/
    .test(await teks(`${TT} [data-tt-unduh]`)),
  await teks(`${TT} [data-tt-unduh]`));
await evalJs(`document.querySelector('${TT} [data-gaya="dancing"]').click()`);
await evalJs(`document.querySelector('${TT} [data-kertas="kotak"]').click()`);
await evalJs(`document.querySelector('${TT} [data-pulpen="hitam"]').click()`);
await aturNilai(`${TT} [data-tt-ukuran]`, '56');
await sleep(900);
check('tulisan tangan gaya/kertas/pulpen/slider hidup',
  (await teks(`${TT} [data-tt-font-nama]`)) === 'Dancing Script'
  && (await teks(`${TT} [data-tt-ukuran-nilai]`)) === '56');
await shots('teks-tulisan-tangan', TT, '[data-tt-kanvas]');
const sentuhTt = await sentuhAudit(TT, ['Unduh PNG']);
check('tulisan tangan sentuh >=44 primer >=52', sentuhTt.ok,
  JSON.stringify(sentuhTt.kecil));
check('tulisan tangan overflow 390 nol', await overflow390());
await aturNilai(`${TT} [data-tt-teks]`, 'Halo 世界');
await sleep(700);
check('tulisan tangan karakter tak didukung ditandai',
  await evalJs(`!document.querySelector('${TT} [data-tt-warn]').hidden`));
await aturNilai(`${TT} [data-tt-teks]`,
  Array.from({ length: 60 }, (_, i) =>
    `Baris catatan kreator nomor ${i + 1} untuk menguji paginasi kertas.`).join('\n'));
await sleep(900);
check('tulisan tangan paginasi dinyatakan',
  /halaman A4/.test(await teks(`${TT} [data-tt-stat]`))
  && await evalJs(`!document.querySelector('${TT} [data-tt-halaman-nav]').hidden`),
  await teks(`${TT} [data-tt-stat]`));
await evalJs(`window.__unduh = null`);
await klik(`${TT} [data-tt-unduh]`);
await waitFor('window.__unduh !== null', 20000, 'unduh PNG tulisan tangan');
const unduhTt = await unduhDimensi();
check('tulisan tangan unduh PNG 1240x1754',
  unduhTt?.w === 1240 && unduhTt?.h === 1754, JSON.stringify(unduhTt));

// ---------- Font subset ----------
const FS = '[data-file-tool="font-subset"]';
await goto('/tools/font-subset/', FS);
check('font-subset blok Engine & lisensi tertaut',
  await evalJs(`document.querySelector('${FS}').textContent.includes('opentype.js 2.0.2')
    && !!document.querySelector('${FS} a[href="/licenses/wawoff2-MIT.txt"]')`));
await evalJs(`(async () => {
  const buf = await (await fetch('/fonts/caveat-600-latin.woff2')).arrayBuffer();
  const dt = new DataTransfer();
  dt.items.add(new File([buf], 'caveat-600-latin.woff2', { type: 'font/woff2' }));
  const input = document.querySelector('${FS} [data-fs-file]');
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await waitFor(`document.querySelector('${FS} [data-fs-info]').textContent.includes('Caveat')`,
  30000, 'font fixture termuat');
await waitFor(`!document.querySelector('${FS} [data-fs-unduh]').disabled`,
  30000, 'hasil subset siap');
check('font-subset fixture OFL termuat + info glyph',
  (await teks(`${FS} [data-fs-info]`)).includes('glyph'),
  await teks(`${FS} [data-fs-info]`));
check('font-subset meter hemat + label unduh format/ukuran',
  /Unduh caveat-600-latin-subset\.woff2 · [\d,]+ KB/
    .test(await teks(`${FS} [data-fs-unduh]`)),
  `${await teks(`${FS} [data-fs-unduh]`)} hemat ${await teks(`${FS} [data-fs-hemat]`)}`);
await aturNilai(`${FS} [data-fs-tambahan]`, 'Ω✓');
await sleep(900);
check('font-subset kisi glyph ketuk >=44 + glyph hilang ditandai',
  await evalJs(`(() => {
    const btns = [...document.querySelectorAll('${FS} [data-fs-grid] button')];
    return btns.length > 100
      && btns.every((b) => b.getBoundingClientRect().height >= 44)
      && btns.some((b) => b.classList.contains('fs-hilang'));
  })()`));
check('font-subset peringatan fitur OpenType tampil',
  await evalJs(`!document.querySelector('${FS} [data-fs-warn]').hidden
    && document.querySelector('${FS} [data-fs-warn]').textContent.includes('GSUB')`));
await evalJs(`document.querySelector('${FS} [data-preset="angka"]').click()`);
await sleep(1200);
check('font-subset preset angka mengubah hasil',
  (await teks(`${FS} [data-fs-jumlah-karakter]`)) !== '—',
  `karakter ${await teks(`${FS} [data-fs-jumlah-karakter]`)}`);
await shots('font-subset', FS, '[data-fs-grid]');
const sentuhFs = await sentuhAudit(FS, ['Unduh caveat']);
check('font-subset sentuh >=44 primer >=52', sentuhFs.ok,
  JSON.stringify(sentuhFs.kecil.slice(0, 5)));
check('font-subset overflow 390 nol', await overflow390());
await klik(`${FS} [data-fs-salin]`);
await sleep(300);
check('font-subset salin snippet @font-face',
  await evalJs(`window.__salin?.includes('@font-face')
    && window.__salin.includes('unicode-range')`));
await evalJs(`window.__unduh = null`);
await klik(`${FS} [data-fs-unduh]`);
await sleep(800);
const unduhFs = await unduhInfo();
check('font-subset unduh WOFF2 subset magic wOF2 lebih kecil dari asli',
  unduhFs?.nama.endsWith('.woff2')
  && String.fromCharCode(...unduhFs.magic) === 'wOF2'
  && unduhFs.bytes < 51220,
  `${unduhFs?.nama} ${unduhFs?.bytes} B`);
await evalJs(`(async () => {
  const dt = new DataTransfer();
  dt.items.add(new File([new Uint8Array([1, 2, 3, 4, 5, 6])], 'rusak.ttf'));
  const input = document.querySelector('${FS} [data-fs-file]');
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await sleep(900);
check('font-subset berkas rusak ditolak berpesan',
  (await teks(`${FS} [data-fs-warn]`)).includes('bukan font'));

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
console.log(`\n${results.filter(Boolean).length}/${results.length} smoke TAM-3 lolos; screenshot di ${SHOTS}`);
ws.close();
proc.kill();
server.close();
