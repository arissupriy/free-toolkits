// Smoke CDP Sprint ACAK-4: bingo-generator spec §2.4 +
// bracket-turnamen §2.3 di dist hasil build. Keadilan delta
// D-4 dibuktikan stub byte konstan 42: nomor panggilan
// pertama sama persis animasi penuh / ketuk-lewati /
// reduced-motion; kartu unik ter-hash, kata <24 pesan
// persis, lembar PNG + PDF (magic bytes, pdf-lib lazy),
// papan 1-75 terisi + koreksi manual, kartu digital deteksi
// bingo sah, bracket bye 5 peserta, skor seri ditolak,
// juara hero, bracket 64 di 390px, seeding naik/turun +
// acak, urungkan, simpan lokal + hapus, peringatan reset,
// salin WhatsApp, unduh PNG, presentasi, sentuh >=44/primer
// >=52/PANGGIL >=56/kartu bracket >=48 terukur rendered,
// overflow 390, 0 console error, 0 request eksternal,
// 0 AudioContext sebelum gestur. Screenshot desktop+mobile
// berinteraksi (lembar bingo, bingo terpanggil, bracket
// juara, bracket 64) ke
// ~/workspace/design-screenshots/ekspansi-fase5-acak4/.
// Fullscreen sejati, seret/suara perangkat nyata,
// Safari/Firefox UNVERIFIED headless.
// Jalankan sesudah build: node tests/acak-acak4-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase5-acak4');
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
const port = 11800 + Math.floor(Math.random() * 200);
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
const BINGO = '[data-file-tool="bingo-generator"]';
const BRACKET = '[data-file-tool="bracket-turnamen"]';
const klik = (sel) => evalJs(`document.querySelector('${sel}').click()`);
const teks = (sel) => evalJs(
  `document.querySelector('${sel}')?.textContent?.trim() ?? ''`);
const terlihat = (sel) => evalJs(
  `(() => { const e = document.querySelector('${sel}');
     return Boolean(e && !e.hidden && e.getBoundingClientRect().height > 0); })()`);
const dataset = (rootSel, kunci) => evalJs(
  `document.querySelector('${rootSel}').dataset.${kunci}`);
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
async function unduhMagic() {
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
const isPdf = (r) => r && r.bytes > 5000
  && r.magic.join(',') === '37,80,68,70'; // %PDF

// ---------- Bingo buat kartu ----------
await setViewport(1280, 900);
await goto('/tools/bingo-generator/', BINGO);
await waitFor(`document.querySelector('${BINGO}').dataset.bingoSiap === '1'`);
await evalJs(`localStorage.clear()`);
await goto('/tools/bingo-generator/', BINGO);
await waitFor(`document.querySelector('${BINGO}').dataset.bingoSiap === '1'`);
check('bingo: AudioContext 0 saat load', await evalJs(`window.__ctx === 0`));
check('bingo: set awal 6 kartu unik ter-hash + pratinjau 2 kartu/lembar',
  await dataset(BINGO, 'bingoKartu') === '6'
    && await dataset(BINGO, 'bingoHashUnik') === '6'
    && await evalJs(`document.querySelectorAll('${BINGO} .bingo-kartu-cetak').length === 2`)
    && await evalJs(`document.querySelectorAll('${BINGO} .bingo-sel').length === 50`));
const auditBingo = await sentuhAudit(BINGO,
  ['Buat kartu', 'Unduh PNG', 'Unduh PDF']);
check('bingo buat: sentuh ≥44 + tab/unduh ≥52 terukur', auditBingo.ok,
  JSON.stringify(auditBingo.daftar.filter((b) => b.tinggi < 44)));
await klik(`${BINGO} [data-bingo-jumlah-tambah]`);
await sleep(400);
check('bingo: stepper jumlah 7 kartu tetap unik',
  (await teks(`${BINGO} [data-bingo-jumlah]`)) === '7 kartu'
    && await dataset(BINGO, 'bingoHashUnik') === '7');
await klik(`${BINGO} [data-bingo-lembar-next]`);
await sleep(300);
check('bingo: navigasi lembar 2 dari 4',
  (await teks(`${BINGO} [data-bingo-lembar-label]`)).includes('Lembar 2 dari 4'));
await klik(`${BINGO} [data-bingo-hemat]`);
await sleep(300);
check('bingo: hemat tinta nyala berlabel hitam-putih',
  await dataset(BINGO, 'bingoHemat') === '1'
    && (await teks(`${BINGO} [data-bingo-hemat]`)).includes('hitam-putih')
    && await evalJs(`document.querySelectorAll('${BINGO} .bingo-hemat').length === 2`));
await klik(`${BINGO} [data-bingo-hemat]`);
await sleep(300);
await shots('bingo-lembar', BINGO, '[data-bingo-lembar]');
check('bingo lembar: overflow mobile 390 nol',
  await evalJs(`document.documentElement.scrollWidth <= 390`));
await setViewport(1280, 900);

// Unduh PNG lembar + PDF semua lembar (pdf-lib lazy).
await evalJs(`window.__unduh = null`);
await klik(`${BINGO} [data-bingo-unduh-png]`);
await sleep(900);
const pngBingo = await unduhMagic();
check('bingo: unduh PNG lembar terbaca', isPng(pngBingo)
  && pngBingo.nama.startsWith('lembar-bingo'), JSON.stringify(pngBingo));
await evalJs(`window.__unduh = null`);
await klik(`${BINGO} [data-bingo-unduh-pdf]`);
await waitFor(`document.querySelector('${BINGO}').dataset.bingoPdfHalaman === '4'`,
  30000, 'pdf bingo');
await sleep(500);
const pdfBingo = await unduhMagic();
check('bingo: unduh PDF multi-halaman terbaca (pdf-lib lazy)',
  isPdf(pdfBingo) && pdfBingo.nama.endsWith('.pdf'),
  JSON.stringify(pdfBingo));

// Kata kustom: cukup + kekurangan persis + duplikat.
await klik(`${BINGO} [data-bingo-mode="kata"]`);
await sleep(500);
check('bingo kata: contoh 30 kata unik, kartu kata unik ter-hash',
  await dataset(BINGO, 'bingoKataUnik') === '30'
    && await dataset(BINGO, 'bingoHashUnik') === '7'
    && await evalJs(`document.querySelectorAll('${BINGO} .bingo-sel-kata').length > 0`));
await evalJs(`(() => {
  const ta = document.querySelector('${BINGO} [data-bingo-kata]');
  ta.value = Array.from({length: 18}, (_, i) => 'kata' + i).join('\\n') + '\\nkata0';
  ta.dispatchEvent(new Event('input', { bubbles: true }));
})()`);
await sleep(300);
check('bingo kata: <24 pesan kekurangan persis + duplikat ditandai',
  (await teks(`${BINGO} [data-bingo-kata-status]`))
    .includes('butuh minimal 24 kata unik, kamu punya 18')
    && (await teks(`${BINGO} [data-bingo-kata-status]`)).includes('Duplikat'));
await klik(`${BINGO} [data-bingo-buat-ulang]`);
await sleep(400);
check('bingo kata: buat set gagal berpesan persis, bukan kartu diam-diam',
  (await teks(`${BINGO} [data-bingo-status]`))
    .includes('butuh minimal 24 kata unik, kamu punya 18'));
await klik(`${BINGO} [data-bingo-mode="angka"]`);
await sleep(500);

// ---------- Bingo pemanggil: tiga jalur stub ----------
async function panggilPertamaStub(jalur) {
  if (jalur === 'reduced') await setReducedMotion(true);
  await goto('/tools/bingo-generator/?stub=1', BINGO);
  await waitFor(`document.querySelector('${BINGO}').dataset.bingoSiap === '1'`);
  await klik(`${BINGO} [data-bingo-tab="main"]`);
  await sleep(300);
  await klik(`${BINGO} [data-bingo-panggil]`);
  if (jalur === 'lewati') {
    await sleep(250);
    await klik(`${BINGO} [data-bingo-panggil]`);
  }
  await waitFor(
    `document.querySelector('${BINGO}').dataset.bingoTerpanggil !== ''`,
    8000, 'panggilan ' + jalur);
  await sleep(jalur === 'penuh' ? 1200 : 500);
  const nomor = await dataset(BINGO, 'bingoTerakhir');
  if (jalur === 'reduced') await setReducedMotion(false);
  return nomor;
}
const nomorPenuh = await panggilPertamaStub('penuh');
check('bingo panggil penuh: nomor stub tampil bola hero + papan terisi 1',
  nomorPenuh !== ''
    && (await teks(`${BINGO} [data-bingo-bola-nomor]`)) === nomorPenuh
    && await evalJs(`document.querySelectorAll('${BINGO} .bingo-nomor-terpanggil').length === 1`),
  'nomor=' + nomorPenuh);
const auditMain = await sentuhAudit(BINGO, ['PANGGIL']);
check('bingo main: sentuh ≥44 (papan 75 + sel digital) terukur', auditMain.ok,
  JSON.stringify(auditMain.daftar.filter((b) => b.tinggi < 44).slice(0, 6)));
check('bingo main: PANGGIL ≥56 terukur',
  auditMain.daftar.some((b) => b.teks.startsWith('PANGGIL') && b.tinggi >= 56));
const nomorLewati = await panggilPertamaStub('lewati');
check('bingo panggil lewati: nomor sama dengan animasi penuh',
  nomorLewati === nomorPenuh, `${nomorLewati} vs ${nomorPenuh}`);
const nomorReduced = await panggilPertamaStub('reduced');
check('bingo panggil reduced-motion: nomor sama',
  nomorReduced === nomorPenuh, `${nomorReduced} vs ${nomorPenuh}`);

// Papan terisi + koreksi manual + deteksi bingo sah.
await goto('/tools/bingo-generator/', BINGO);
await waitFor(`document.querySelector('${BINGO}').dataset.bingoSiap === '1'`);
await setReducedMotion(true);
await klik(`${BINGO} [data-bingo-tab="main"]`);
await sleep(300);
for (let i = 0; i < 8; i++) {
  await klik(`${BINGO} [data-bingo-panggil]`);
  await sleep(220);
}
check('bingo: 8 panggilan tanpa pengulangan, riwayat + sisa benar',
  await evalJs(`(() => {
    const d = document.querySelector('${BINGO}').dataset;
    const t = d.bingoTerpanggil.split(',').filter(Boolean);
    return t.length === 8 && new Set(t).size === 8 && d.bingoSisa === '67';
  })()`)
    && await evalJs(`document.querySelectorAll('${BINGO} .bingo-chip-riwayat').length === 8`));
// Tandai baris atas kartu digital; koreksi manual angka yang
// belum terpanggil agar garis sah, buktikan deteksi jujur.
const angkaBarisAtas = await evalJs(`[...document.querySelectorAll(
  '${BINGO} [data-bingo-sel]')].slice(0, 5).map((e) => e.textContent.trim())`);
for (let i = 0; i < 5; i++) {
  await evalJs(`document.querySelector('${BINGO} [data-bingo-sel="${i}"]').click()`);
  await sleep(150);
}
const deteksiSebelum = await teks(`${BINGO} [data-bingo-deteksi]`);
for (const angka of angkaBarisAtas) {
  await evalJs(`(() => {
    const btn = document.querySelector('${BINGO} [data-bingo-nomor="${angka}"]');
    if (btn.getAttribute('aria-pressed') !== 'true') btn.click();
  })()`);
  await sleep(150);
}
check('bingo: deteksi jujur — garis sah sesudah angka benar-benar terpanggil',
  await dataset(BINGO, 'bingoDeteksi') === 'bingo'
    && (await teks(`${BINGO} [data-bingo-deteksi]`)).includes('BINGO'),
  `sebelum="${deteksiSebelum}" angka=${angkaBarisAtas}`);
await shots('bingo-pemanggil', BINGO, '[data-bingo-panggung]');
check('bingo pemanggil: overflow mobile 390 nol (papan terisi)',
  await evalJs(`document.documentElement.scrollWidth <= 390`));
await setViewport(390, 844);
await sleep(400);
check('bingo papan 390: sel papan ≥44 + digital ≥44 terukur',
  await evalJs(`[...document.querySelectorAll('${BINGO} .bingo-nomor')]
      .every((b) => b.getBoundingClientRect().height >= 44)`)
    && await evalJs(`[...document.querySelectorAll('${BINGO} .bingo-digital-sel')]
      .every((b) => b.getBoundingClientRect().height >= 44)`));
await setViewport(1280, 900);
await klik(`${BINGO} [data-bingo-salin-riwayat]`);
await sleep(300);
check('bingo: salin riwayat WhatsApp',
  await evalJs(`window.__salin?.includes('*Riwayat panggilan bingo*')`));
await klik(`${BINGO} [data-bingo-permainan-baru]`);
await sleep(300);
check('bingo: permainan baru mengosongkan papan + sisa 75',
  await dataset(BINGO, 'bingoSisa') === '75'
    && await evalJs(`document.querySelectorAll('${BINGO} .bingo-nomor-terpanggil').length === 0`));
await klik(`${BINGO} [data-bingo-presentasi]`);
await sleep(700);
check('bingo: presentasi pemanggil aktif',
  await evalJs(`document.querySelector('${BINGO} [data-bingo-panggung]')
    .classList.contains('acak-presentasi')`));
await klik('.acak-keluar-presentasi');
await sleep(500);
check('bingo: keluar presentasi bersih',
  await evalJs(`!document.querySelector('${BINGO} [data-bingo-panggung]')
    .classList.contains('acak-presentasi')`));
await setReducedMotion(false);

// ---------- Bracket: contoh 8 sampai juara ----------
await goto('/tools/bracket-turnamen/', BRACKET);
await waitFor(`document.querySelector('${BRACKET}').dataset.bracketSiap === '1'`);
await evalJs(`localStorage.clear()`);
await goto('/tools/bracket-turnamen/', BRACKET);
await waitFor(`document.querySelector('${BRACKET}').dataset.bracketSiap === '1'`);
check('bracket: AudioContext 0 saat load', await evalJs(`window.__ctx === 0`));
check('bracket: contoh 8 peserta, ukuran 8, 0 bye, 3 kolom babak',
  await dataset(BRACKET, 'bracketPeserta') === '8'
    && await dataset(BRACKET, 'bracketUkuran') === '8'
    && await dataset(BRACKET, 'bracketBye') === '0'
    && await evalJs(`document.querySelectorAll('${BRACKET} .bracket-kolom').length === 3`)
    && await evalJs(`document.querySelectorAll('${BRACKET} [data-bracket-match]').length === 7`));
const auditBracket = await sentuhAudit(BRACKET,
  ['Buat / perbarui bracket', 'Unduh gambar bracket PNG']);
check('bracket: sentuh ≥44 + primer ≥52 terukur', auditBracket.ok,
  JSON.stringify(auditBracket.daftar.filter((b) => b.tinggi < 44).slice(0, 6)));
check('bracket: kartu peserta ≥48 + stepper skor ≥44 terukur',
  await evalJs(`[...document.querySelectorAll('${BRACKET} .bracket-slot')]
      .filter((b) => b.offsetParent !== null)
      .every((b) => b.getBoundingClientRect().height >= 48)`)
    && await evalJs(`[...document.querySelectorAll('${BRACKET} .bracket-stepper-skor button')]
      .every((b) => b.getBoundingClientRect().height >= 44)`));

// Skor seri ditolak, lalu catat skor maju otomatis.
await klik(`${BRACKET} [data-bracket-catat="b0m0"]`);
await sleep(300);
check('bracket: skor seri 0-0 ditolak berpesan',
  (await teks(`${BRACKET} [data-bracket-status]`)).includes('Skor seri ditolak')
    && await dataset(BRACKET, 'bracketSelesai') === '0');
await evalJs(`(() => {
  const steppers = document.querySelectorAll(
    '${BRACKET} [data-bracket-match="b0m0"] .bracket-stepper-skor');
  const tambahA = steppers[0].querySelectorAll('button')[1];
  tambahA.click(); tambahA.click();
  steppers[1].querySelectorAll('button')[1].click();
})()`);
await sleep(200);
await klik(`${BRACKET} [data-bracket-catat="b0m0"]`);
await sleep(500);
check('bracket: catat skor 2-1 pemenang maju semifinal',
  await dataset(BRACKET, 'bracketSelesai') === '1'
    && await evalJs(`document.querySelector('${BRACKET} [data-bracket-slot="b1m0:0"]')
        .textContent.includes('Tim Garuda')`));
// Ketuk pemenang sisa match sampai juara.
for (const matchId of ['b0m1', 'b0m2', 'b0m3', 'b1m0', 'b1m1', 'b2m0']) {
  await evalJs(`document.querySelector(
    '${BRACKET} [data-bracket-slot="${matchId}:0"]').click()`);
  await sleep(350);
}
check('bracket: juara hero tampil sesudah final',
  await terlihat(`${BRACKET} [data-bracket-juara]`)
    && (await teks(`${BRACKET} [data-bracket-juara-nama]`)).length > 0
    && await dataset(BRACKET, 'bracketJuara') !== '',
  await dataset(BRACKET, 'bracketJuara'));
await shots('bracket-juara', BRACKET, '[data-bracket-juara]');
check('bracket juara: overflow mobile 390 nol',
  await evalJs(`document.documentElement.scrollWidth <= 390`));
await setViewport(1280, 900);
await klik(`${BRACKET} [data-bracket-urungkan]`);
await sleep(400);
check('bracket: urungkan membatalkan final, juara hilang',
  await dataset(BRACKET, 'bracketJuara') === ''
    && await evalJs(`document.querySelector('${BRACKET} [data-bracket-juara]').hidden`));
await evalJs(`document.querySelector('${BRACKET} [data-bracket-slot="b2m0:1"]').click()`);
await sleep(500);
check('bracket: final ulang slot lain jadi juara + tersimpan lokal',
  await dataset(BRACKET, 'bracketJuara') !== ''
    && await evalJs(`(localStorage.getItem('free.bracket-turnamen.v1') || '')
        .includes('Tim Garuda')`));
await klik(`${BRACKET} [data-bracket-salin]`);
await sleep(300);
check('bracket: salin ringkasan WhatsApp berisi juara',
  await evalJs(`window.__salin?.includes('*Bracket turnamen*')
    && window.__salin.includes('Juara:')`));
await evalJs(`window.__unduh = null`);
await klik(`${BRACKET} [data-bracket-unduh]`);
await sleep(900);
const pngBracket = await unduhMagic();
check('bracket: unduh gambar bracket PNG dari model canvas terbaca',
  isPng(pngBracket) && pngBracket.nama.startsWith('bracket-turnamen'),
  JSON.stringify(pngBracket));

// Peringatan reset ubah peserta sesudah ada hasil.
await evalJs(`(() => {
  const ta = document.querySelector('${BRACKET} .acak-daftar textarea');
  ta.value = 'Satu\\nDua\\nTiga\\nEmpat\\nLima';
})()`);
await klik(`${BRACKET} .acak-daftar-aksi .acak-primer`);
await sleep(300);
await klik(`${BRACKET} [data-bracket-terapkan]`);
await sleep(400);
check('bracket: ubah peserta sesudah hasil memperingatkan reset dulu',
  await terlihat(`${BRACKET} [data-bracket-peringatan]`)
    && (await teks(`${BRACKET} [data-bracket-peringatan]`)).includes('mereset')
    && await dataset(BRACKET, 'bracketPeserta') === '8');
await klik(`${BRACKET} [data-bracket-terapkan]`);
await sleep(500);
// Editor berisi contoh 8 + 5 baru = 13 peserta.
check('bracket: terapkan kedua menerapkan + mereset hasil',
  await dataset(BRACKET, 'bracketSelesai') === '0'
    && await dataset(BRACKET, 'bracketPeserta') === '13');

// Bye 5 peserta bersih.
await evalJs(`localStorage.clear()`);
await goto('/tools/bracket-turnamen/', BRACKET);
await waitFor(`document.querySelector('${BRACKET}').dataset.bracketSiap === '1'`);
await evalJs(`(() => {
  const editor = document.querySelector('${BRACKET} .acak-daftar');
  // Kosongkan chip contoh lewat tombol Kosongkan editor.
  [...editor.querySelectorAll('.acak-daftar-aksi button')]
    .find((b) => b.textContent === 'Kosongkan').click();
  const ta = editor.querySelector('textarea');
  ta.value = 'Alpha\\nBeta\\nGamma\\nDelta\\nEpsilon';
})()`);
await klik(`${BRACKET} .acak-daftar-aksi .acak-primer`);
await sleep(300);
await klik(`${BRACKET} [data-bracket-terapkan]`);
await sleep(600);
check('bracket 5 peserta: ukuran 8, 3 bye berlabel, unggulan teratas maju',
  await dataset(BRACKET, 'bracketPeserta') === '5'
    && await dataset(BRACKET, 'bracketUkuran') === '8'
    && await dataset(BRACKET, 'bracketBye') === '3'
    && await evalJs(`[...document.querySelectorAll('${BRACKET} .bracket-bye-label')]
        .filter((e) => e.textContent.includes('maju')).length === 3`));
// Seeding naik/turun + acak CSPRNG.
await evalJs(`document.querySelectorAll(
  '${BRACKET} .bracket-seed-baris')[1].querySelectorAll('button')[0].click()`);
await sleep(400);
check('bracket: seeding naik menukar unggulan 1-2',
  await evalJs(`document.querySelector('${BRACKET} .bracket-seed-baris .bracket-seed-nama')
    .textContent === 'Beta'`));
await klik(`${BRACKET} [data-bracket-acak-seeding]`);
await sleep(500);
check('bracket: acak seeding CSPRNG dinyatakan + peserta utuh 5',
  (await teks(`${BRACKET} [data-bracket-status]`)).includes('CSPRNG')
    && await evalJs(`document.querySelectorAll('${BRACKET} .bracket-seed-baris').length === 5`));
// Tampilan daftar alternatif.
await klik(`${BRACKET} [data-bracket-tampilan]`);
await sleep(400);
check('bracket: tampilan daftar aktif sebagai alternatif geser',
  await dataset(BRACKET, 'bracketTampilan') === 'daftar');
await klik(`${BRACKET} [data-bracket-tampilan]`);
await sleep(300);
// Simpan lokal bertahan reload + dapat dihapus.
await goto('/tools/bracket-turnamen/', BRACKET);
await waitFor(`document.querySelector('${BRACKET}').dataset.bracketSiap === '1'`);
check('bracket: keadaan tersimpan lokal bertahan sesudah reload',
  await dataset(BRACKET, 'bracketPeserta') === '5');
await klik(`${BRACKET} [data-bracket-hapus-simpan]`);
await sleep(300);
check('bracket: keadaan tersimpan dapat dihapus',
  await evalJs(`localStorage.getItem('free.bracket-turnamen.v1') === null`));

// Bracket 64 di 390px.
await evalJs(`(() => {
  const editor = document.querySelector('${BRACKET} .acak-daftar');
  [...editor.querySelectorAll('.acak-daftar-aksi button')]
    .find((b) => b.textContent === 'Kosongkan').click();
  const ta = editor.querySelector('textarea');
  ta.value = Array.from({ length: 64 }, (_, i) => 'Tim ' + (i + 1)).join('\\n');
})()`);
await klik(`${BRACKET} .acak-daftar-aksi .acak-primer`);
await sleep(400);
await klik(`${BRACKET} [data-bracket-terapkan]`);
await sleep(900);
check('bracket 64: ukuran 64, 0 bye, 6 babak, 63 match',
  await dataset(BRACKET, 'bracketPeserta') === '64'
    && await dataset(BRACKET, 'bracketUkuran') === '64'
    && await dataset(BRACKET, 'bracketBye') === '0'
    && await evalJs(`document.querySelectorAll('${BRACKET} .bracket-kolom').length === 6`)
    && await evalJs(`document.querySelectorAll('${BRACKET} [data-bracket-match]').length === 63`));
await setViewport(390, 844);
await sleep(500);
check('bracket 64 mobile 390: overflow halaman nol + kartu ≥48',
  await evalJs(`document.documentElement.scrollWidth <= 390`)
    && await evalJs(`[...document.querySelectorAll('${BRACKET} .bracket-slot')]
        .slice(0, 8).every((b) => b.getBoundingClientRect().height >= 48)`));
await shots('bracket-64', BRACKET, '[data-bracket-geser]');
await setViewport(1280, 900);
await klik(`${BRACKET} [data-bracket-presentasi]`);
await sleep(700);
check('bracket: presentasi aktif',
  await evalJs(`document.querySelector('${BRACKET} [data-bracket-panggung]')
    .classList.contains('acak-presentasi')`));
await klik('.acak-keluar-presentasi');
await sleep(500);
check('bracket: keluar presentasi bersih',
  await evalJs(`!document.querySelector('${BRACKET} [data-bracket-panggung]')
    .classList.contains('acak-presentasi')`));

// Halaman kategori memuat 6 tool.
await goto('/kategori/acak-permainan-kreator/', 'main');
check('kategori: memuat 6 tool kategori 17',
  await evalJs(`['spin-wheel','acak-nama','dadu-koin-kartu','truth-or-dare',
      'bingo-generator','bracket-turnamen']
    .every((s) => document.querySelector('a[href="/tools/' + s + '/"]'))`));

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));

const lulus = results.filter(Boolean).length;
console.log(`\nACAK-4 smoke: ${lulus}/${results.length} lulus; screenshot di ${SHOTS}`);
ws.close();
proc.kill();
server.close();
