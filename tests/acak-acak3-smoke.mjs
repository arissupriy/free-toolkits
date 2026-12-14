// Smoke CDP Sprint ACAK-3: dadu-koin-kartu spec §2.5 +
// truth-or-dare §2.6 di dist hasil build. Keadilan delta D-4
// dibuktikan stub byte konstan (crypto.getRandomValues diisi
// 42): hasil dadu/koin/kartu teratas/kartu tod sama persis
// pada animasi penuh / ketuk-lewati / reduced-motion. Juga
// stepper 1-6 dadu, hitungan observasi koin, ambil kartu
// tanpa pengulangan + sisa + Joker 54 + tumpukan habis
// dinyatakan, tingkat Keluarga/Teman, Lewati tanpa hukuman,
// giliran pemain, kartu kustom berlabel + hapus, salin
// WhatsApp, unduh PNG (magic bytes), presentasi, sentuh
// >=44/primer >=52/aksi >=56/TRUTH-DARE >=64 terukur
// rendered, overflow 390, 0 console error, 0 request
// eksternal, 0 AudioContext sebelum gestur. Screenshot
// desktop+mobile berinteraksi (dadu berhenti, kartu remi
// terambil, kartu tod terbalik) ke
// ~/workspace/design-screenshots/ekspansi-fase5-acak3/.
// Fullscreen sejati, swipe/suara perangkat nyata, Safari/
// Firefox UNVERIFIED headless.
// Jalankan sesudah build: node tests/acak-acak3-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase5-acak3');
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
const port = 11600 + Math.floor(Math.random() * 200);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu',
  '--autoplay-policy=no-user-gesture-required',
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
// Instrumentasi: hitung AudioContext; stub byte CSPRNG konstan
// 42 hanya pada ?stub=1; tangkap salin teks + unduhan PNG.
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__ctx = 0; window.__salin = null; window.__unduh = null;
  const OrigCtx = window.AudioContext;
  if (OrigCtx) {
    window.AudioContext = function (...a) {
      window.__ctx++;
      return new OrigCtx(...a);
    };
    window.AudioContext.prototype = OrigCtx.prototype;
  }
  if (location.search.includes('stub=1')) {
    Crypto.prototype.getRandomValues = function (buf) {
      buf.fill(42);
      return buf;
    };
  }
  try {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: (t) => { window.__salin = t; return Promise.resolve(); },
        write: () => Promise.resolve(),
      },
    });
  } catch { /* clipboard asli dipakai */ }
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
async function setReducedMotion(on) {
  await send('Emulation.setEmulatedMedia', {
    features: on ? [{ name: 'prefers-reduced-motion', value: 'reduce' }] : [],
  });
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
const DKK = '[data-file-tool="dadu-koin-kartu"]';
const TOD = '[data-file-tool="truth-or-dare"]';
const klik = (sel) => evalJs(`document.querySelector('${sel}').click()`);
const teks = (sel) => evalJs(
  `document.querySelector('${sel}')?.textContent?.trim() ?? ''`);
const terlihat = (sel) => evalJs(
  `(() => { const e = document.querySelector('${sel}');
     return Boolean(e && !e.hidden && e.getBoundingClientRect().height > 0); })()`);
async function sentuhAudit(rootSel, primerAwal) {
  const daftar = await evalJs(
    `[...document.querySelectorAll('${rootSel} button')]
       .filter((b) => !b.hidden && b.getBoundingClientRect().height > 0
         && b.offsetParent !== null)
       .map((b) => ({ teks: b.textContent.trim().slice(0, 34),
         tinggi: Math.round(b.getBoundingClientRect().height) }))`);
  return {
    daftar,
    ok: daftar.every((b) => b.tinggi >= 44)
      && primerAwal.every((p) =>
        daftar.some((b) => b.teks.startsWith(p) && b.tinggi >= 52)),
  };
}
async function pngMagic() {
  return evalJs(`(async () => {
    if (!window.__unduh) return null;
    try {
      const buf = new Uint8Array(await (await fetch(window.__unduh.href)).arrayBuffer());
      return { nama: window.__unduh.nama, bytes: buf.length,
        magic: [...buf.slice(0, 4)] };
    } catch (e) {
      return { nama: window.__unduh.nama, error: String(e) };
    }
  })()`);
}
const isPng = (r) => r && r.bytes > 5000
  && r.magic.join(',') === '137,80,78,71';

// ---------- dadu: tiga jalur stub byte ----------
await setViewport(1280, 900);
await goto('/tools/dadu-koin-kartu/?stub=1', DKK);
await waitFor(`document.querySelector('${DKK}').dataset.dkkSiap === '1'`);
await evalJs(`localStorage.clear()`);
await goto('/tools/dadu-koin-kartu/?stub=1', DKK);
await waitFor(`document.querySelector('${DKK}').dataset.dkkSiap === '1'`);
check('meja: AudioContext 0 saat load', await evalJs(`window.__ctx === 0`));
check('meja: tab tiga mode + 2 dadu awal tampil',
  await evalJs(`document.querySelectorAll('${DKK} [data-dkk-tab]').length === 3`)
    && await evalJs(`document.querySelectorAll('${DKK} .dkk-dadu').length === 2`));
const auditDadu = await sentuhAudit(DKK, ['LEMPAR DADU', 'Dadu', 'Koin', 'Kartu Remi']);
check('meja dadu: sentuh ≥44 + LEMPAR/tab ≥52 terukur', auditDadu.ok,
  JSON.stringify(auditDadu.daftar.filter((b) => b.tinggi < 52)));
check('meja dadu: LEMPAR ≥56 terukur',
  auditDadu.daftar.some((b) => b.teks.startsWith('LEMPAR DADU') && b.tinggi >= 56));

// Jalur 1: animasi penuh berguling.
await klik(`${DKK} [data-dkk-lempar]`);
await waitFor(`document.querySelector('${DKK}').dataset.dkkDaduKeadaan === 'berguling'`, 5000);
check('dadu: tombol menjadi LEWATI ANIMASI saat berguling',
  (await teks(`${DKK} [data-dkk-lempar]`)) === 'LEWATI ANIMASI');
await waitFor(`document.querySelector('${DKK}').dataset.dkkDaduKeadaan === 'berhenti'`, 8000);
check('dadu penuh: wajah stub 1+1 total hero 2',
  await evalJs(`document.querySelector('${DKK}').dataset.dkkDaduHasil === '1,1'`)
    && (await teks(`${DKK} [data-dkk-dadu-hero]`)) === '2',
  await teks(`${DKK} [data-dkk-dadu-status]`));
check('dadu penuh: pip wajah 1 merah + riwayat 1 + aksi hasil',
  await evalJs(`document.querySelectorAll('${DKK} .dkk-pip-merah').length === 2`)
    && await evalJs(`document.querySelectorAll('${DKK} [data-dkk-dadu-riwayat] li').length === 1`)
    && await terlihat(`${DKK} [data-dkk-dadu-aksi]`));
await shots('dadu-koin-kartu-dadu', DKK, '[data-dkk-meja]');
check('meja: overflow mobile 390 nol',
  await evalJs(`document.documentElement.scrollWidth <= 390`));
await setViewport(1280, 900);

// Jalur 2: ketuk-lewati.
await goto('/tools/dadu-koin-kartu/?stub=1', DKK);
await waitFor(`document.querySelector('${DKK}').dataset.dkkSiap === '1'`);
await klik(`${DKK} [data-dkk-lempar]`);
await sleep(350);
await klik(`${DKK} [data-dkk-lempar]`);
await waitFor(`document.querySelector('${DKK}').dataset.dkkDaduKeadaan === 'berhenti'`, 5000);
check('dadu lewati: hasil sama 1,1',
  await evalJs(`document.querySelector('${DKK}').dataset.dkkDaduHasil === '1,1'`));

// Jalur 3: reduced-motion hasil langsung.
await setReducedMotion(true);
await goto('/tools/dadu-koin-kartu/?stub=1', DKK);
await waitFor(`document.querySelector('${DKK}').dataset.dkkSiap === '1'`);
await klik(`${DKK} [data-dkk-lempar]`);
await waitFor(`document.querySelector('${DKK}').dataset.dkkDaduKeadaan === 'berhenti'`, 5000);
check('dadu reduced-motion: hasil sama 1,1',
  await evalJs(`document.querySelector('${DKK}').dataset.dkkDaduHasil === '1,1'`));

// Stepper 1-6 + salin/unduh dadu.
await klik(`${DKK} [data-dkk-dadu-tambah]`);
await klik(`${DKK} [data-dkk-dadu-tambah]`);
await klik(`${DKK} [data-dkk-dadu-tambah]`);
await klik(`${DKK} [data-dkk-dadu-tambah]`);
check('dadu: stepper naik ke 6, tambah nonaktif di batas',
  (await teks(`${DKK} [data-dkk-dadu-jumlah]`)) === '6 dadu'
    && await evalJs(`document.querySelector('${DKK} [data-dkk-dadu-tambah]').disabled`)
    && await evalJs(`document.querySelectorAll('${DKK} .dkk-dadu').length === 6`));
await klik(`${DKK} [data-dkk-lempar]`);
await waitFor(`document.querySelector('${DKK}').dataset.dkkDaduKeadaan === 'berhenti'`, 5000);
check('dadu 6: total stub 6 (semua wajah 1)',
  (await teks(`${DKK} [data-dkk-dadu-hero]`)) === '6');
await klik(`${DKK} [data-dkk-dadu-salin]`);
await sleep(300);
check('dadu: salin teks WhatsApp',
  await evalJs(`window.__salin?.includes('*Hasil lempar dadu*')
    && window.__salin.includes('Total: 6')`));
await klik(`${DKK} [data-dkk-dadu-unduh]`);
await sleep(600);
const unduhDadu = await pngMagic();
check('dadu: unduh gambar hasil PNG terbaca',
  isPng(unduhDadu) && unduhDadu.nama.startsWith('hasil-dadu'),
  JSON.stringify(unduhDadu));
await setReducedMotion(false);

// ---------- koin: tiga jalur + hitungan observasi ----------
await goto('/tools/dadu-koin-kartu/?stub=1#koin', DKK);
await waitFor(`document.querySelector('${DKK}').dataset.dkkSiap === '1'`);
check('koin: anchor #koin membuka mode koin',
  await evalJs(`document.querySelector('${DKK}').dataset.dkkMode === 'koin'`)
    && await terlihat(`${DKK} [data-dkk-koin-lempar]`));
await klik(`${DKK} [data-dkk-koin-lempar]`);
await waitFor(`document.querySelector('${DKK}').dataset.dkkKoinKeadaan === 'berhenti'`, 8000);
check('koin penuh: stub Kepala hero + hitungan 1/0 berlabel observasi',
  await evalJs(`document.querySelector('${DKK}').dataset.dkkKoinHasil === 'kepala'`)
    && (await teks(`${DKK} [data-dkk-koin-hero]`)) === 'Kepala'
    && (await teks(`${DKK} [data-dkk-koin-hitungan]`)).includes('Kepala 1×'),
  await teks(`${DKK} [data-dkk-koin-hitungan]`));
await klik(`${DKK} [data-dkk-koin-lempar]`);
await sleep(350);
await klik(`${DKK} [data-dkk-koin-lempar]`); // lewati
await waitFor(`document.querySelector('${DKK}').dataset.dkkKoinKeadaan === 'berhenti'`, 5000);
check('koin lewati: sisi sama Kepala, hitungan 2/0',
  await evalJs(`document.querySelector('${DKK}').dataset.dkkKoinHasil === 'kepala'`)
    && (await teks(`${DKK} [data-dkk-koin-hitungan]`)).includes('Kepala 2×'));
await setReducedMotion(true);
await klik(`${DKK} [data-dkk-koin-lempar]`);
await waitFor(`document.querySelector('${DKK}').dataset.dkkKoinKeadaan === 'berhenti'`, 5000);
check('koin reduced-motion: sisi sama Kepala',
  await evalJs(`document.querySelector('${DKK}').dataset.dkkKoinHasil === 'kepala'`));
await klik(`${DKK} [data-dkk-koin-salin]`);
await sleep(300);
check('koin: salin teks berlabel bukan prediksi',
  await evalJs(`window.__salin?.includes('*Hasil lempar koin*')
    && window.__salin.includes('bukan prediksi')`));
await klik(`${DKK} [data-dkk-koin-unduh]`);
await sleep(600);
const unduhKoin = await pngMagic();
check('koin: unduh gambar hasil PNG terbaca',
  isPng(unduhKoin) && unduhKoin.nama === 'hasil-koin-kepala.png',
  JSON.stringify(unduhKoin));
await setReducedMotion(false);
await shots('dadu-koin-kartu-koin', DKK, '[data-dkk-meja]');
await setViewport(1280, 900);

// ---------- kartu remi: ambil tanpa pengulangan ----------
await goto('/tools/dadu-koin-kartu/?stub=1#kartu', DKK);
await waitFor(`document.querySelector('${DKK}').dataset.dkkSiap === '1'`);
check('kartu: anchor #kartu + sisa 52 terhitung',
  await evalJs(`document.querySelector('${DKK}').dataset.dkkMode === 'kartu'`)
    && (await teks(`${DKK} [data-dkk-kartu-sisa]`)).includes('52'));
const auditKartu = await sentuhAudit(DKK, ['KOCOK ULANG', 'Ambil kartu']);
check('kartu: sentuh ≥44 + KOCOK/tumpukan ≥52', auditKartu.ok,
  JSON.stringify(auditKartu.daftar.filter((b) => b.tinggi < 52)));
await klik(`${DKK} [data-dkk-tumpukan]`);
await sleep(650);
check('kartu: teratas stub 2 Wajik terbalik, sisa 51',
  (await teks(`${DKK} [data-dkk-kartu-hero]`)).includes('2 Wajik')
    && await evalJs(`document.querySelector('${DKK}').dataset.dkkKartuSisa === '51'`)
    && await evalJs(`document.querySelectorAll('${DKK} .dkk-kartu-remi').length === 1`),
  await teks(`${DKK} [data-dkk-kartu-hero]`));
await klik(`${DKK} [data-dkk-tumpukan]`);
await klik(`${DKK} [data-dkk-tumpukan]`);
await sleep(650);
check('kartu: 3 terambil unik tanpa pengulangan, sisa 49',
  await evalJs(`(() => {
    const ids = document.querySelector('${DKK}').dataset.dkkKartuTerambil.split(',');
    return ids.length === 3 && new Set(ids).size === 3;
  })()`)
    && await evalJs(`document.querySelector('${DKK}').dataset.dkkKartuSisa === '49'`));
await shots('dadu-koin-kartu-kartu', DKK, '[data-dkk-meja]');
check('kartu: overflow mobile 390 nol',
  await evalJs(`document.documentElement.scrollWidth <= 390`));
await setViewport(1280, 900);
await klik(`${DKK} [data-dkk-kartu-salin]`);
await sleep(300);
check('kartu: salin teks terambil + sisa',
  await evalJs(`window.__salin?.includes('*Kartu remi terambil*')
    && window.__salin.includes('Sisa tumpukan: 49')`));
await klik(`${DKK} [data-dkk-kartu-unduh]`);
await sleep(2500);
const unduhKartu = await pngMagic();
check('kartu: unduh gambar kartu PNG terbaca',
  isPng(unduhKartu) && unduhKartu.nama.startsWith('kartu-terambil'),
  JSON.stringify(unduhKartu) + ' status: '
    + await teks(`${DKK} [data-dkk-kartu-status]`));

// Joker 54 + kocok ulang mengembalikan + habis dinyatakan.
await klik(`${DKK} [data-dkk-joker]`);
await sleep(900);
check('kartu: Joker nyala dek 54 dikocok ulang',
  (await teks(`${DKK} [data-dkk-kartu-sisa]`)).includes('54')
    && await evalJs(`document.querySelectorAll('${DKK} .dkk-kartu-remi').length === 0`));
await setReducedMotion(true);
await klik(`${DKK} [data-dkk-joker]`); // mati lagi, dek 52
await sleep(400);
await evalJs(`(() => {
  const b = document.querySelector('${DKK} [data-dkk-tumpukan]');
  for (let i = 0; i < 52; i++) b.click();
})()`);
await sleep(500);
check('kartu: 52 terambil unik, tumpukan habis dinyatakan + nonaktif',
  await evalJs(`(() => {
    const ids = document.querySelector('${DKK}').dataset.dkkKartuTerambil.split(',');
    return ids.length === 52 && new Set(ids).size === 52;
  })()`)
    && (await teks(`${DKK} [data-dkk-kartu-status]`)).includes('habis')
    && await evalJs(`document.querySelector('${DKK} [data-dkk-tumpukan]').disabled`));
await klik(`${DKK} [data-dkk-kocok]`);
await sleep(500);
check('kartu: kembalikan & kocok ulang sisa 52 terambil kosong',
  await evalJs(`document.querySelector('${DKK}').dataset.dkkKartuSisa === '52'`)
    && await evalJs(`document.querySelectorAll('${DKK} .dkk-kartu-remi').length === 0`));
await setReducedMotion(false);

// Presentasi meja + keluar.
await klik(`${DKK} [data-dkk-presentasi]`);
await sleep(700);
check('meja: presentasi aktif + tombol keluar ≥56',
  await evalJs(`document.querySelector('${DKK} [data-dkk-meja]')
      .classList.contains('acak-presentasi')`)
    && await evalJs(`document.querySelector('.acak-keluar-presentasi')
      .getBoundingClientRect().height >= 56`),
  await evalJs(`document.querySelector('${DKK}').dataset.dkkPresentasi`));
await klik('.acak-keluar-presentasi');
await sleep(500);
check('meja: keluar presentasi bersih',
  await evalJs(`!document.querySelector('${DKK} [data-dkk-meja]')
    .classList.contains('acak-presentasi')`));

// ---------- truth-or-dare ----------
await goto('/tools/truth-or-dare/?stub=1', TOD);
await waitFor(`document.querySelector('${TOD}').dataset.todSiap === '1'`);
await evalJs(`localStorage.clear()`);
await goto('/tools/truth-or-dare/?stub=1', TOD);
await waitFor(`document.querySelector('${TOD}').dataset.todSiap === '1'`);
check('tod: AudioContext 0 saat load', await evalJs(`window.__ctx === 0`));
check('tod: tingkat Keluarga aktif, sisa truth 80 dare 80',
  await evalJs(`document.querySelector('${TOD}').dataset.todTingkat === 'keluarga'`)
    && await evalJs(`document.querySelector('${TOD}').dataset.todSisaTruth === '80'`)
    && await evalJs(`document.querySelector('${TOD}').dataset.todSisaDare === '80'`));
const auditTod = await sentuhAudit(TOD, ['TRUTH', 'DARE', 'Keluarga', 'Teman']);
check('tod: sentuh ≥44 + TRUTH/DARE/tingkat ≥52 terukur', auditTod.ok,
  JSON.stringify(auditTod.daftar.filter((b) => b.tinggi < 52)));
check('tod: TRUTH/DARE ≥64 terukur',
  auditTod.daftar.filter((b) => b.teks.startsWith('TRUTH') || b.teks.startsWith('DARE'))
    .every((b) => b.tinggi >= 64));

// Jalur penuh: flip membuka kartu stub tk-041.
await klik(`${TOD} [data-tod-ambil="truth"]`);
await waitFor(`document.querySelector('${TOD}').dataset.todKeadaan === 'kartu'`, 8000);
check('tod truth penuh: kartu stub tk-041 terbalik + label kurasi',
  await evalJs(`document.querySelector('${TOD}').dataset.todKartuId === 'tk-041'`)
    && await evalJs(`document.querySelector('${TOD} [data-tod-kartu]')
        .classList.contains('tod-terbalik')`)
    && (await teks(`${TOD} [data-tod-sumber]`)).includes('kartu kurasi'),
  await teks(`${TOD} [data-tod-teks]`));
check('tod: sisa truth 79, Lewati + Berikutnya tampil',
  await evalJs(`document.querySelector('${TOD}').dataset.todSisaTruth === '79'`)
    && await terlihat(`${TOD} [data-tod-lewati]`)
    && await terlihat(`${TOD} [data-tod-berikutnya]`));
await shots('truth-or-dare-kartu', TOD, '[data-tod-panggung]');
check('tod: overflow mobile 390 nol',
  await evalJs(`document.documentElement.scrollWidth <= 390`));
await setViewport(1280, 900);

// Salin + unduh kartu.
await klik(`${TOD} [data-tod-salin]`);
await sleep(300);
check('tod: salin teks kartu WhatsApp',
  await evalJs(`window.__salin?.includes('*Truth or Dare*')
    && window.__salin.includes('TRUTH (Keluarga)')`));
await klik(`${TOD} [data-tod-unduh]`);
await sleep(600);
const unduhTod = await pngMagic();
check('tod: unduh kartu PNG terbaca',
  isPng(unduhTod) && unduhTod.nama === 'kartu-truth-keluarga.png',
  JSON.stringify(unduhTod));

// Lewati tanpa hukuman lalu dare stub dk-041.
await klik(`${TOD} [data-tod-lewati]`);
await sleep(800);
check('tod: lewati kembali memilih tanpa hukuman',
  await evalJs(`document.querySelector('${TOD}').dataset.todKeadaan === 'pilih'`)
    && (await teks(`${TOD} [data-tod-status]`)).includes('tanpa hukuman'));
await klik(`${TOD} [data-tod-ambil="dare"]`);
await waitFor(`document.querySelector('${TOD}').dataset.todKeadaan === 'kartu'`, 8000);
check('tod dare: kartu stub dk-041',
  await evalJs(`document.querySelector('${TOD}').dataset.todKartuId === 'dk-041'`),
  await teks(`${TOD} [data-tod-teks]`));

// Reduced-motion: kartu berikutnya dari antrean sama, tanpa ulang.
await setReducedMotion(true);
await klik(`${TOD} [data-tod-berikutnya]`);
await sleep(400);
await klik(`${TOD} [data-tod-ambil="truth"]`);
await waitFor(`document.querySelector('${TOD}').dataset.todKeadaan === 'kartu'`, 5000);
check('tod reduced-motion: kartu truth kedua bukan tk-041 (tanpa ulang)',
  await evalJs(`document.querySelector('${TOD}').dataset.todKartuId !== 'tk-041'`)
    && await evalJs(`document.querySelector('${TOD}').dataset.todSisaTruth === '78'`),
  await evalJs(`document.querySelector('${TOD}').dataset.todKartuId`));
await setReducedMotion(false);

// Tingkat Teman: tumpukan dikocok baru 81/81.
await klik(`${TOD} [data-tod-berikutnya]`);
await sleep(400);
await klik(`${TOD} [data-tod-tingkat="teman"]`);
await sleep(500);
check('tod: tingkat Teman sisa 81/81, label tingkat berubah',
  await evalJs(`document.querySelector('${TOD}').dataset.todTingkat === 'teman'`)
    && await evalJs(`document.querySelector('${TOD}').dataset.todSisaTruth === '81'`)
    && await evalJs(`document.querySelector('${TOD}').dataset.todSisaDare === '81'`));

// Mode giliran pemain.
await evalJs(`(() => {
  const ta = document.querySelector('${TOD} .acak-daftar textarea');
  ta.value = 'Ani\\nBudi\\nCitra';
})()`);
await klik(`${TOD} .acak-daftar-aksi .acak-primer`);
await sleep(400);
check('tod: giliran Ani hero + tersimpan lokal',
  (await teks(`${TOD} [data-tod-giliran]`)) === 'Ani'
    && await evalJs(`(localStorage.getItem('free.truth-or-dare.v1') || '').includes('Budi')`));
await klik(`${TOD} [data-tod-ambil="truth"]`);
await waitFor(`document.querySelector('${TOD}').dataset.todKeadaan === 'kartu'`, 8000);
await klik(`${TOD} [data-tod-berikutnya]`);
await sleep(500);
check('tod: berikutnya giliran berputar ke Budi',
  (await teks(`${TOD} [data-tod-giliran]`)) === 'Budi');

// Kartu kustom berlabel + dapat dihapus.
await evalJs(`(() => {
  const ta = document.querySelector('${TOD} [data-tod-kustom-teks]');
  ta.value = 'Apa camilan wajib saat nongkrong menurutmu?';
})()`);
await klik(`${TOD} [data-tod-kustom-tambah]`);
await sleep(400);
check('tod: kartu buatanmu ditambah, tersimpan, ikut antrean',
  await evalJs(`document.querySelector('${TOD}').dataset.todKustom === '1'`)
    && await evalJs(`(localStorage.getItem('free.truth-or-dare-kustom.v1') || '')
        .includes('camilan wajib')`)
    && (await teks(`${TOD} [data-tod-kustom-status]`)).includes('buatanmu'));
await evalJs(`document.querySelector('${TOD} .tod-kustom-item button').click()`);
await sleep(300);
check('tod: kartu buatanmu dapat dihapus',
  await evalJs(`document.querySelector('${TOD}').dataset.todKustom === '0'`));

// Presentasi tod + keluar.
await klik(`${TOD} [data-tod-presentasi]`);
await sleep(700);
check('tod: presentasi aktif',
  await evalJs(`document.querySelector('${TOD} [data-tod-panggung]')
    .classList.contains('acak-presentasi')`));
await klik('.acak-keluar-presentasi');
await sleep(500);
check('tod: keluar presentasi bersih',
  await evalJs(`!document.querySelector('${TOD} [data-tod-panggung]')
    .classList.contains('acak-presentasi')`));

// Halaman kategori memuat 4 tool.
await goto('/kategori/acak-permainan-kreator/', 'main');
check('kategori: memuat spin-wheel, acak-nama, dadu-koin-kartu, truth-or-dare',
  await evalJs(`['spin-wheel','acak-nama','dadu-koin-kartu','truth-or-dare']
    .every((s) => document.querySelector('a[href="/tools/' + s + '/"]'))`));

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));

const lulus = results.filter(Boolean).length;
console.log(`\nACAK-3 smoke: ${lulus}/${results.length} lulus; screenshot di ${SHOTS}`);
ws.close();
proc.kill();
server.close();
