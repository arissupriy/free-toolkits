// Smoke CDP TAM-14: video-ke-gif + video-ke-mp3 di
// dist. Contoh video digenerate lokal, timeline/waveform
// handle seret + input mm:ss.ms + nudge, chip lebar/
// slider fps + pratinjau loop bingkai nyata + meter +
// peringatan GIF raksasa, ekspor GIF89a worker; waveform
// dekode, chip format/bitrate, MP3 hasil terputar
// (header MP3 + ukuran ~bitrate), chunk LAME hanya
// dimuat sesudah klik ekspor MP3, WAV RIFF, salin trek
// Opus OggS, fixture tanpa audio ditolak jelas, fixture
// AAC salin MP3 nonaktif, HEVC disebut namanya.
// Sentuh >=44/primer >=52, overflow 390, 0 console
// error, 0 request eksternal. Screenshot ke
// Smoke CDP TAM-14: hapus-background + sensor-wajah
// di dist. Label unduhan sebelum fetch, 0 request
// ORT/model sebelum aksi, matte PNG transparan nyata,
// slider/chip/kuas, kunjungan kedua label cache,
// deteksi 1 wajah contoh, BUKTI BAKAR varians runtuh,
// PNG tanpa EXIF, toggle/tambah manual/stepper,
// sentuh >=44/primer >=52, overflow 390, 0 console
// error, 0 request eksternal. Screenshot ke
// ~/workspace/design-screenshots/ekspansi-fase6-tam14/.
// ~/workspace/design-screenshots/ekspansi-fase6-tam14/.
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
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase6-tam14');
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
const port = 12200 + Math.floor(Math.random() * 200);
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
async function waitFor(expr, timeout = 60000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await evalJs(`Boolean(${expr})`)) return true;
    await sleep(250);
  }
  throw new Error('timeout: ' + label);
}
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__unduh = null;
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
const allReqs = [];
const origOnMessage = ws.onmessage;
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    consoleErrors.push(JSON.stringify(m.params.args).slice(0, 200));
  }
  if (m.method === 'Runtime.exceptionThrown') {
    consoleErrors.push('exception: ' + JSON.stringify(m.params.exceptionDetails).slice(0, 1200));
  }
  if (m.method === 'Network.requestWillBeSent') {
    const url = m.params.request.url;
    allReqs.push(url);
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
const overflow390 = () => evalJs(`document.documentElement.scrollWidth <= 391`);
async function sentuhAudit(rootSel, primerAwal) {
  const daftar = await evalJs(
    `[...document.querySelectorAll(
       '${rootSel} button, ${rootSel} input[type="range"], ${rootSel} input:not([type="file"])')]
       .filter((b) => !b.hidden && b.getBoundingClientRect().height > 0
         && b.offsetParent !== null && !b.disabled)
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
  const bmp = await createImageBitmap(b);
  const c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height;
  const x = c.getContext('2d'); x.drawImage(bmp, 0, 0);
  const px = x.getImageData(0, 0, bmp.width, bmp.height).data;
  let transparan = 0; let buram = 0;
  for (let i = 3; i < px.length; i += 16) {
    if (px[i] < 16) transparan++; else if (px[i] > 240) buram++;
  }
  const adaExif = new TextDecoder('latin1').decode(buf).includes('Exif');
  return { nama: window.__unduh.nama, ukuran: b.size, tipe: b.type,
    lebar: bmp.width, tinggi: bmp.height, adaExif,
    persenTransparan: Math.round(transparan / (transparan + buram) * 100),
    hex: [...buf.slice(0, 8)].map((v) => v.toString(16).padStart(2, '0')).join('') };
})()`);
const reqOrt = () => allReqs.filter((u) => u.includes('/ort/') || u.includes('/models/'));

// ---------- hapus-background ----------
await setViewport(390, 844);
await goto('/tools/hapus-background/', '[data-file-tool="hapus-background"]');
check('hapus: tanpa request ORT/model sebelum aksi eksplisit',
  reqOrt().length === 0, reqOrt().join(','));
await klik('[data-hb-contoh]');
await waitFor(`!document.querySelector('[data-hb-jalan]').disabled`, 30000, 'contoh siap');
const labelHb = await teks('[data-hb-jalan]');
check('hapus: tombol menyebut ukuran unduhan pertama sebelum fetch',
  /Unduh model AI ±18,6 MB/.test(labelHb), labelHb);
check('hapus: label tampil sebelum request ORT/model',
  reqOrt().length === 0);
const tHb = Date.now();
await klik('[data-hb-jalan]');
await waitFor(`!document.querySelector('[data-hb-workspace]').hidden`,
  180000, 'matte selesai');
console.log(`  hapus unduh+inferensi ${(Date.now() - tHb) / 1000}s`);
await waitFor(`!document.querySelector('[data-hb-unduh]').disabled`, 60000, 'blob PNG');
const statHb = await teks('[data-hb-stat]');
check('hapus: matte subjek masuk akal + stat jujur',
  /Subjek terdeteksi ±\d+%/.test(statHb), statHb);
check('hapus: request ORT varian tunggal + u2netp saja',
  reqOrt().some((u) => u.endsWith('ort-wasm-simd-threaded.wasm'))
  && reqOrt().some((u) => u.endsWith('u2netp-rembg-v0.0.0.onnx'))
  && !reqOrt().some((u) => /asyncify|jsep|jspi|yunet/.test(u)),
  reqOrt().map((u) => u.split('/').pop()).join(','));
const labelUnduhHb = await teks('[data-hb-unduh]');
check('hapus: unduh PNG berlabel dimensi+ukuran',
  /Unduh PNG 720×899 ·/.test(labelUnduhHb), labelUnduhHb);
await evalJs(`window.__unduh = null`);
await klik('[data-hb-unduh]');
await sleep(600);
const infoHb = await unduhInfo();
check('hapus: PNG transparan nyata (sudut transparan, subjek buram)',
  infoHb && infoHb.hex.startsWith('89504e47')
  && infoHb.persenTransparan > 15 && infoHb.persenTransparan < 85,
  JSON.stringify(infoHb));
// Slider banding + chip latar merah + kuas.
await klik('[data-hb-geser-kurang]');
const clip = await evalJs(
  `document.querySelector('[data-hb-sesudah]').style.clipPath`);
check('hapus: tombol geser alternatif menggerakkan clip', clip.includes('60%'), clip);
await klik('[data-hb-latar="#dc2626"]');
await sleep(900);
await evalJs(`window.__unduh = null`);
await klik('[data-hb-unduh]');
await sleep(600);
const infoMerah = await unduhInfo();
check('hapus: latar merah = PNG buram penuh',
  infoMerah && infoMerah.persenTransparan === 0, JSON.stringify(infoMerah));
await klik('[data-hb-latar="transparan"]');
await klik('[data-hb-mode="kuas"]');
await evalJs(`(() => {
  const p = document.querySelector('[data-hb-panggung]');
  const r = p.getBoundingClientRect();
  const opts = { bubbles: true, pointerId: 7, pointerType: 'touch',
    clientX: r.left + r.width * 0.06, clientY: r.top + r.height * 0.06 };
  p.dispatchEvent(new PointerEvent('pointerdown', opts));
  p.dispatchEvent(new PointerEvent('pointerup', opts));
})()`);
await sleep(900);
check('hapus: kuas perbaiki mengecap tanpa error',
  (await teks('[data-hb-warn]')) === '');
await klik('[data-hb-kuas-reset]');
await klik('[data-hb-mode="banding"]');
const sentuhHb = await sentuhAudit('[data-file-tool="hapus-background"]',
  ['Unduh PNG']);
check('hapus: sentuh ≥44 + primer ≥52 terukur', sentuhHb.ok,
  JSON.stringify(sentuhHb.kecil));
check('hapus: overflow 390 bersih', await overflow390());
await shots('hapus-background', '[data-file-tool="hapus-background"]',
  '[data-hb-panggung]');

// Kunjungan kedua: label menyusut (engine cache).
await goto('/tools/hapus-background/', '[data-file-tool="hapus-background"]');
await klik('[data-hb-contoh]');
await waitFor(`!document.querySelector('[data-hb-jalan]').disabled`, 30000, 'contoh 2');
const labelHb2 = await teks('[data-hb-jalan]');
check('hapus: kunjungan kedua label cache jujur',
  /engine dari cache/.test(labelHb2), labelHb2);

// ---------- sensor-wajah ----------
const reqSebelumSw = allReqs.length;
await goto('/tools/sensor-wajah/', '[data-file-tool="sensor-wajah"]');
check('sensor: tanpa request model sebelum aksi eksplisit',
  !allReqs.slice(reqSebelumSw).some((u) => u.includes('/models/')));
const peringatan = await teks('.sw-peringatan');
check('sensor: pita peringatan wajah terlewat tampil',
  peringatan.includes('Deteksi bisa melewatkan wajah'));
await klik('[data-sw-contoh]');
await waitFor(`!document.querySelector('[data-sw-jalan]').disabled`, 30000, 'contoh siap');
const labelSw = await teks('[data-sw-jalan]');
check('sensor: tombol menyebut ukuran unduhan (engine cache)',
  /Deteksi wajah \(unduh model ±227 KB/.test(labelSw), labelSw);
const tSw = Date.now();
await klik('[data-sw-jalan]');
await waitFor(`!document.querySelector('[data-sw-workspace]').hidden`,
  180000, 'deteksi selesai');
console.log(`  sensor unduh+deteksi ${(Date.now() - tSw) / 1000}s`);
await waitFor(`document.querySelectorAll('.sw-kotak').length >= 1`, 30000, 'kotak wajah');
const statSw = await teks('[data-sw-stat]');
check('sensor: 1 wajah contoh terdeteksi + tersensor',
  /^1 kotak wajah \(1 tersensor/.test(statSw), statSw);
check('sensor: request YuNet saja, tanpa u2netp/MediaPipe',
  allReqs.some((u) => u.endsWith('yunet-2023mar.onnx'))
  && !allReqs.some((u) => /vision_wasm|blaze/.test(u)));
await waitFor(`!document.querySelector('[data-sw-unduh]').disabled`, 60000, 'blob sensor');
// Bukti bakar di browser: varians wilayah wajah runtuh
// dibanding foto asli, EXIF absen di PNG hasil.
const bakar = await evalJs(`(async () => {
  const asli = await (await fetch('/contoh/foto-contoh.jpg')).blob();
  const bmpA = await createImageBitmap(asli);
  const kotak = document.querySelector('.sw-kotak');
  const panggung = document.querySelector('[data-sw-panggung]');
  const kr = kotak.getBoundingClientRect(); const pr = panggung.getBoundingClientRect();
  const fx = (kr.left - pr.left) / pr.width, fy = (kr.top - pr.top) / pr.height;
  const fw = kr.width / pr.width, fh = kr.height / pr.height;
  async function variansSumber(bmp) {
    const c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    const x = c.getContext('2d'); x.drawImage(bmp, 0, 0);
    const x0 = Math.round((fx + fw * 0.25) * bmp.width);
    const y0 = Math.round((fy + fh * 0.25) * bmp.height);
    const w = Math.round(fw * 0.5 * bmp.width), h = Math.round(fh * 0.5 * bmp.height);
    const px = x.getImageData(x0, y0, w, h).data;
    let n = 0, s = 0, s2 = 0;
    for (let i = 0; i < px.length; i += 4) { n++; s += px[i]; s2 += px[i] * px[i]; }
    return s2 / n - (s / n) ** 2;
  }
  const kanvas = document.querySelector('[data-sw-kanvas]');
  const bmpH = await createImageBitmap(kanvas);
  return { asli: Math.round(await variansSumber(bmpA)),
    hasil: Math.round(await variansSumber(bmpH)) };
})()`);
check('sensor: BUKTI BAKAR varians wajah runtuh di pratinjau=hasil',
  bakar.hasil < bakar.asli * 0.25, JSON.stringify(bakar));
await evalJs(`window.__unduh = null`);
await klik('[data-sw-unduh]');
await sleep(600);
const infoSw = await unduhInfo();
check('sensor: PNG hasil tanpa EXIF, dimensi penuh',
  infoSw && infoSw.hex.startsWith('89504e47') && !infoSw.adaExif
  && infoSw.lebar === 720 && infoSw.tinggi === 899,
  JSON.stringify(infoSw));
// Toggle kotak + tambah manual tengah + stepper.
await evalJs(`document.querySelector('.sw-kotak').click()`);
await sleep(700);
check('sensor: ketuk kotak menonaktifkan sensor',
  (await teks('[data-sw-stat]')).includes('0 tersensor'));
await evalJs(`document.querySelector('.sw-kotak').click()`);
await sleep(700);
await klik('[data-sw-tambah-tengah]');
await sleep(700);
check('sensor: tambah kotak manual tengah',
  (await evalJs(`document.querySelectorAll('.sw-kotak').length`)) === 2);
await klik('[data-sw-geser="x+"]');
await klik('[data-sw-mode="pixelate"]');
await klik('[data-sw-bentuk="oval"]');
await sleep(900);
check('sensor: stepper + pixelate + oval tanpa error',
  (await teks('[data-sw-warn]')) === '');
const sentuhSw = await sentuhAudit('[data-file-tool="sensor-wajah"]',
  ['Unduh PNG tersensor']);
check('sensor: sentuh ≥44 + primer ≥52 terukur', sentuhSw.ok,
  JSON.stringify(sentuhSw.kecil));
const kotakSentuh = await evalJs(
  `[...document.querySelectorAll('.sw-kotak')].map((b) => Math.round(b.getBoundingClientRect().height))`);
check('sensor: area ketuk kotak ≥44px',
  kotakSentuh.every((h) => h >= 44), JSON.stringify(kotakSentuh));
check('sensor: overflow 390 bersih', await overflow390());
await shots('sensor-wajah', '[data-file-tool="sensor-wajah"]',
  '[data-sw-panggung]');

// Beranda + kategori bersih dari aset AI.
const reqSebelumHome = allReqs.length;
await goto('/', 'body');
await goto('/kategori/gambar-grafik/', 'body');
check('beranda/kategori: 0 request ORT/model/wasm AI',
  !allReqs.slice(reqSebelumHome).some((u) =>
    u.includes('/ort/') || u.includes('/models/')));
check('0 request eksternal', externalReqs.length === 0,
  externalReqs.slice(0, 3).join(','));
check('0 console error', consoleErrors.length === 0,
  consoleErrors.slice(0, 3).join(' | ').slice(0, 900));

const lulus = results.filter(Boolean).length;
console.log(`\nSMOKE TAM-14: ${lulus}/${results.length} lulus`);
proc.kill(); server.close();
process.exit(results.every(Boolean) ? 0 : 1);
