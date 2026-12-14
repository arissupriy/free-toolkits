// Smoke CDP Sprint PER-6: tes-mic spec §2.3 + tes-webcam §2.4 —
// disiplin privasi delta D-4 dibuktikan dengan perangkat palsu
// Chromium (--use-fake-device-for-media-stream +
// --use-fake-ui-for-media-stream) dan instrumentasi hitung:
// getUserMedia 0 saat load, hanya sesudah klik tombol nyalakan
// >=64px; track.stop terbukti saat Berhenti, navigasi SPA, dan
// tab tersembunyi >5 detik sesuai label UI; keadaan izin
// ditolak/tidak ada/sibuk/tidak didukung terdesain (stub galat);
// waveform/meter/readout hidup, pratinjau video + overlay
// resolusi/fps metode berlabel, chip resolusi, mirror, kisi,
// ganti kamera, simpan/unduh kartu, 0 console error, 0 request
// eksternal, sentuh >=44/primer >=52/nyalakan >=64 terukur,
// overflow 390, screenshot desktop+mobile terisi + keadaan
// izin-ditolak ke ~/workspace/design-screenshots/perangkat-6/.
// Kamera/mic nyata + Safari/Firefox UNVERIFIED headless (U2).
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/perangkat-6');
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
const port = 11200 + Math.floor(Math.random() * 200);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu',
  '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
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
    await sleep(250);
  }
  throw new Error('timeout: ' + label);
}
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
// Instrumentasi privasi: hitung getUserMedia + track.stop sejak
// sebelum skrip halaman berjalan. Query uji-tidak-didukung
// menghapus mediaDevices untuk keadaan tidak-didukung terdesain.
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__gum = 0; window.__stop = 0;
  if (location.search.includes('uji-tidak-didukung')) {
    Object.defineProperty(navigator, 'mediaDevices',
      { value: undefined, configurable: true });
  } else if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = (...a) => { window.__gum++; return orig(...a); };
  }
  const origStop = MediaStreamTrack.prototype.stop;
  MediaStreamTrack.prototype.stop = function () {
    window.__stop++; return origStop.call(this);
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
  await sleep(900);
}
async function shots(name, rootSel, gulirSel) {
  await setViewport(390, 844);
  await evalJs(
    `(() => { const e = document.querySelector('${rootSel} ${gulirSel}');
       window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 130); })()`);
  await sleep(500);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(
    `(() => { const e = document.querySelector('${rootSel} ${gulirSel}');
       window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 130); })()`);
  await sleep(500);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}
const MC = '[data-file-tool="tes-mic"]';
const WC = '[data-file-tool="tes-webcam"]';
const klik = (sel) => evalJs(
  `document.querySelector('${sel}').click()`);
const teks = (sel) => evalJs(
  `document.querySelector('${sel}')?.textContent?.trim() ?? ''`);
const terlihat = (sel) => evalJs(
  `(() => { const e = document.querySelector('${sel}');
     return Boolean(e && !e.hidden && e.getBoundingClientRect().height > 0); })()`);
const hitung = () => evalJs(`({ gum: window.__gum, stop: window.__stop })`);

// ---------- tes-mic: 0 getUserMedia saat load, hidup dari klik ----------
await setViewport(390, 844);
await goto('/tools/tes-mic/', MC);
let h = await hitung();
check('mic: getUserMedia 0 saat load', h.gum === 0, `gum=${h.gum}`);
const tinggiNyalakan = await evalJs(
  `document.querySelector('${MC} [data-mc-nyalakan]').getBoundingClientRect().height`);
check('mic: tombol Nyalakan mic >=64px', tinggiNyalakan >= 64,
  `${Math.round(tinggiNyalakan)}px`);
check('mic: label privasi tampil sebelum izin',
  (await teks(`${MC} [data-mc-privasi]`)).includes('tidak direkam, tidak dikirim'));
check('mic: overflow 390 nol',
  await evalJs(`document.documentElement.scrollWidth <= 390`));

await klik(`${MC} [data-mc-nyalakan]`);
await waitFor(`!document.querySelector('${MC} [data-mc-hidup]').hidden`,
  15000, 'mic hidup');
await sleep(2200);
h = await hitung();
check('mic: getUserMedia tepat 1 sesudah klik', h.gum === 1, `gum=${h.gum}`);
check('mic: label privasi tetap tampil saat hidup',
  await terlihat(`${MC} [data-mc-privasi]`));
const dbfs = await teks(`${MC} [data-mc-dbfs]`);
check('mic: readout dBFS hidup', /dBFS|senyap/.test(dbfs), dbfs);
const peak = await teks(`${MC} [data-mc-stat-peak]`);
check('mic: peak sesi terisi dari fake device', /dBFS/.test(peak), peak);
const wavePiksel = await evalJs(`(() => {
  const c = document.querySelector('${MC} [data-mc-wave]');
  const g = c.getContext('2d');
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let terang = 0;
  for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 0 && d[i] > 60) terang++;
  return terang;
})()`);
check('mic: waveform canvas tergambar', wavePiksel > 50, `${wavePiksel} sampel terang`);
const pilihanMic = await evalJs(
  `[...document.querySelectorAll('${MC} [data-mc-pilih]')]
     .map((b) => ({ teks: b.textContent, tinggi: b.getBoundingClientRect().height }))`);
check('mic: pemilih perangkat sesudah izin >=52px',
  pilihanMic.length >= 1 && pilihanMic.every((p) => p.tinggi >= 52),
  JSON.stringify(pilihanMic.map((p) => p.teks)));
const readoutMic = await teks(`${MC} [data-mc-readout]`);
check('mic: readout sample rate/kanal aktual',
  /Sample rate/.test(readoutMic) && /(Hz|tidak dilaporkan browser)/.test(readoutMic),
  readoutMic.replace(/\s+/g, ' ').slice(0, 140));
const sentuhMic = await evalJs(
  `[...document.querySelectorAll('${MC} button')]
     .filter((b) => !b.hidden && b.getBoundingClientRect().height > 0)
     .map((b) => ({ teks: b.textContent.trim().slice(0, 28),
       tinggi: Math.round(b.getBoundingClientRect().height) }))`);
check('mic: semua tombol terlihat >=44px, Berhenti >=52px',
  sentuhMic.every((b) => b.tinggi >= 44)
    && sentuhMic.some((b) => b.teks.startsWith('Berhenti') && b.tinggi >= 52),
  JSON.stringify(sentuhMic));
await shots('tes-mic-hidup', MC, '[data-mc-privasi]');

// Berhenti: track.stop terbukti, kembali ke awal.
const stopSebelum = (await hitung()).stop;
await klik(`${MC} [data-mc-berhenti]`);
await sleep(500);
h = await hitung();
check('mic: track.stop saat Berhenti', h.stop > stopSebelum,
  `stop ${stopSebelum}->${h.stop}`);
check('mic: kembali ke keadaan awal sesudah Berhenti',
  await terlihat(`${MC} [data-mc-awal]`));
await klik(`${MC} [data-mc-simpan]`);
await sleep(400);
const riwayatMic = await teks(`${MC} [data-mc-riwayat]`);
check('mic: riwayat angka saja tersimpan',
  /Peak .*dBFS/.test(riwayatMic) && !/Fake|fake/.test(riwayatMic),
  riwayatMic.replace(/\s+/g, ' ').slice(0, 140));

// Nyalakan lagi lalu navigasi SPA ke tes-webcam: trek berhenti,
// dan halaman webcam tidak memanggil getUserMedia saat load.
await klik(`${MC} [data-mc-nyalakan]`);
await waitFor(`!document.querySelector('${MC} [data-mc-hidup]').hidden`,
  15000, 'mic hidup lagi');
await sleep(800);
const sebelumNav = await hitung();
await evalJs(`document.querySelector('${MC} a[href="/tools/tes-webcam/"]').click()`);
await waitFor(`document.querySelector('${WC}')`, 15000, 'navigasi SPA webcam');
await sleep(1000);
h = await hitung();
check('mic: track.stop saat navigasi SPA pergi', h.stop > sebelumNav.stop,
  `stop ${sebelumNav.stop}->${h.stop}`);
check('webcam: getUserMedia tidak bertambah saat load SPA',
  h.gum === sebelumNav.gum, `gum ${sebelumNav.gum}->${h.gum}`);

// ---------- tes-webcam: hidup dari klik, overlay aktual ----------
const tinggiNyalakanCam = await evalJs(
  `document.querySelector('${WC} [data-wc-nyalakan]').getBoundingClientRect().height`);
check('webcam: tombol Nyalakan kamera >=64px', tinggiNyalakanCam >= 64,
  `${Math.round(tinggiNyalakanCam)}px`);
check('webcam: overflow 390 nol',
  await evalJs(`document.documentElement.scrollWidth <= 390`));
await klik(`${WC} [data-wc-nyalakan]`);
await waitFor(`!document.querySelector('${WC} [data-wc-hidup]').hidden`,
  15000, 'webcam hidup');
await waitFor(
  `document.querySelector('${WC} [data-wc-video]').videoWidth > 0`,
  15000, 'video fake device tampil');
await sleep(2500);
const resolusi = await teks(`${WC} [data-wc-overlay-resolusi]`);
check('webcam: overlay resolusi aktual getSettings',
  /^\d+×\d+$/.test(resolusi) || resolusi === 'tidak dilaporkan browser',
  resolusi);
const fpsTeks = await teks(`${WC} [data-wc-overlay-fps]`);
check('webcam: fps terukur tampil', /\d+ fps terukur/.test(fpsTeks), fpsTeks);
const metode = await teks(`${WC} [data-wc-metode]`);
check('webcam: metode fps berlabel',
  /requestVideoFrameCallback|fallback requestAnimationFrame/.test(metode),
  metode.slice(0, 110));
const banding = await teks(`${WC} [data-wc-banding]`);
check('webcam: diminta vs diberikan terbaca',
  /Diminta: 1280×720 · Diberikan:/.test(banding), banding.slice(0, 130));
const cahaya = await teks(`${WC} [data-wc-cahaya-label]`);
check('webcam: indikator cahaya perkiraan berlabel',
  /Cahaya: .+\(perkiraan\)/.test(cahaya), cahaya);
check('webcam: label privasi + mirror berlabel tampil',
  (await teks(`${WC} [data-wc-privasi]`)).includes('tidak direkam')
    && (await teks(`${WC} [data-wc-mirror-label]`)).includes('mirror'));
check('webcam: tanpa tombol foto/rekam',
  await evalJs(`![...document.querySelectorAll('${WC} button')]
    .some((b) => /foto|rekam/i.test(b.textContent))`));
const sentuhCam = await evalJs(
  `[...document.querySelectorAll('${WC} button')]
     .filter((b) => !b.hidden && b.getBoundingClientRect().height > 0)
     .map((b) => ({ teks: b.textContent.trim().slice(0, 28),
       tinggi: Math.round(b.getBoundingClientRect().height) }))`);
check('webcam: semua tombol terlihat >=44px, ganti/Berhenti >=52px',
  sentuhCam.every((b) => b.tinggi >= 44)
    && sentuhCam.some((b) => b.teks.startsWith('Ganti kamera') && b.tinggi >= 52)
    && sentuhCam.some((b) => b.teks.startsWith('Berhenti') && b.tinggi >= 52),
  JSON.stringify(sentuhCam));
await shots('tes-webcam-hidup', WC, '[data-wc-privasi]');

// Chip resolusi + mirror + kisi + ganti kamera (gestur semua).
const gumSebelumChip = (await hitung()).gum;
await klik(`${WC} [data-wc-preset="1080p"]`);
await waitFor(`!document.querySelector('${WC} [data-wc-hidup]').hidden`,
  15000, 'webcam hidup 1080p');
await sleep(1200);
check('webcam: chip 1080p meminta ulang dari klik',
  (await hitung()).gum === gumSebelumChip + 1);
check('webcam: banding mengikuti chip 1080p',
  /Diminta: 1920×1080/.test(await teks(`${WC} [data-wc-banding]`)));
await klik(`${WC} [data-wc-mirror]`);
check('webcam: mirror dapat dimatikan + label berubah',
  (await teks(`${WC} [data-wc-mirror-label]`)).includes('tanpa cermin'));
await klik(`${WC} [data-wc-kisi-btn]`);
check('webcam: kisi rule-of-thirds tampil',
  await terlihat(`${WC} [data-wc-kisi]`));
const gumSebelumGanti = (await hitung()).gum;
await klik(`${WC} [data-wc-ganti]`);
await waitFor(`!document.querySelector('${WC} [data-wc-hidup]').hidden`,
  15000, 'webcam hidup sesudah ganti');
await sleep(1000);
check('webcam: ganti kamera satu ketuk meminta ulang',
  (await hitung()).gum === gumSebelumGanti + 1);
const fsTampil = await terlihat(`${WC} [data-wc-fullscreen]`);
console.log(`  (fullscreen probe headless: tombol ${fsTampil ? 'tampil' : 'disembunyikan'})`);

// Tab tersembunyi >5 detik: trek berhenti sesuai label UI.
const stopSebelumSembunyi = (await hitung()).stop;
await evalJs(`Object.defineProperty(document, 'hidden',
  { value: true, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'))`);
await sleep(5800);
h = await hitung();
check('webcam: track.stop sesudah tab tersembunyi >5 detik',
  h.stop > stopSebelumSembunyi, `stop ${stopSebelumSembunyi}->${h.stop}`);
check('webcam: kembali ke awal sesudah tersembunyi lama',
  await terlihat(`${WC} [data-wc-awal]`));
await evalJs(`Object.defineProperty(document, 'hidden',
  { value: false, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'))`);
await klik(`${WC} [data-wc-simpan]`);
await sleep(400);
const riwayatCam = await teks(`${WC} [data-wc-riwayat]`);
check('webcam: riwayat angka saja tanpa wajah',
  /\d+×\d+/.test(riwayatCam) && /tanpa gambar wajah/.test(riwayatCam),
  riwayatCam.replace(/\s+/g, ' ').slice(0, 140));

// ---------- Keadaan gagal terdesain (stub galat) ----------
async function stubGalat(nama) {
  await evalJs(`navigator.mediaDevices.getUserMedia = () => {
    window.__gum++;
    const e = new Error('${nama}'); e.name = '${nama}';
    return Promise.reject(e);
  }`);
}
await stubGalat('NotAllowedError');
await klik(`${WC} [data-wc-nyalakan]`);
await waitFor(`!document.querySelector('${WC} [data-wc-galat]').hidden`,
  10000, 'galat ditolak webcam');
check('webcam: keadaan izin ditolak terdesain + langkah',
  (await teks(`${WC} [data-wc-galat-judul]`)) === 'Izin kamera ditolak'
    && await evalJs(
      `document.querySelectorAll('${WC} [data-wc-galat-langkah] li').length >= 2`));
await shots('tes-webcam-ditolak', WC, '[data-wc-privasi]');

await goto('/tools/tes-mic/', MC);
h = await hitung();
check('mic: getUserMedia 0 saat load ulang penuh', h.gum === 0, `gum=${h.gum}`);
await stubGalat('NotAllowedError');
await klik(`${MC} [data-mc-nyalakan]`);
await waitFor(`!document.querySelector('${MC} [data-mc-galat]').hidden`,
  10000, 'galat ditolak mic');
check('mic: keadaan izin ditolak terdesain + langkah',
  (await teks(`${MC} [data-mc-galat-judul]`)) === 'Izin mikrofon ditolak'
    && await evalJs(
      `document.querySelectorAll('${MC} [data-mc-galat-langkah] li').length >= 2`));
await shots('tes-mic-ditolak', MC, '[data-mc-privasi]');

await stubGalat('NotFoundError');
await klik(`${MC} [data-mc-coba-lagi]`);
await sleep(700);
check('mic: keadaan perangkat tidak ada terdesain',
  (await teks(`${MC} [data-mc-galat-judul]`)) === 'Mikrofon tidak ditemukan');
await stubGalat('NotReadableError');
await klik(`${MC} [data-mc-coba-lagi]`);
await sleep(700);
check('mic: keadaan perangkat sibuk terdesain',
  (await teks(`${MC} [data-mc-galat-judul]`))
    === 'Mikrofon sedang dipakai aplikasi lain');

await goto('/tools/tes-webcam/?uji-tidak-didukung', WC);
check('webcam: keadaan API tidak didukung terdesain, tanpa tombol rusak',
  (await teks(`${WC} [data-wc-galat-judul]`))
    .includes('tidak menyediakan akses kamera')
    && !(await terlihat(`${WC} [data-wc-nyalakan]`)));

check('0 console error', consoleErrors.length === 0,
  consoleErrors.join(' | ').slice(0, 300));
check('0 request eksternal', externalReqs.length === 0,
  externalReqs.join(' | ').slice(0, 300));

const lulus = results.filter(Boolean).length;
console.log(`\nPER-6 smoke: ${lulus}/${results.length} lulus; screenshot di ${SHOTS}`);
ws.close();
proc.kill();
server.close();
