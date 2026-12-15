// Smoke CDP Sprint TAM-1 (Fase 6): twibbon + bionic-reading
// + kalkulator-ipk + qris-decoder di dist hasil build.
// Twibbon: foto lokal, frame transparan diterima + frame
// buram ditolak, rasio 9:16, unduh PNG dimensi persis.
// Bionic: fiksasi hidup, slider, fokus paragraf, gelap,
// salin HTML. IPK: chip nilai/stepper mengubah IPS, parse
// transkrip pratinjau+ganti, target vonis, unduh CSV.
// QRIS: contoh fiktif terurai, segmen ketuk, payload rusak
// CRC ditandai, unggah gambar QR fixture terdekode jalur
// existing, bukan-QRIS dinyatakan. Sentuh >=44/primer
// >=52, overflow 390, 0 console error, 0 request eksternal.
// Screenshot desktop+mobile berinteraksi ke
// ~/workspace/design-screenshots/ekspansi-fase6-tam1/.
// Kamera nyata/Safari/Firefox/perangkat nyata UNVERIFIED.
// Jalankan sesudah build: node tests/tam-tam1-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import qrcode from 'qrcode-generator';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase6-tam1');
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

// ---------- Twibbon ----------
const TW = '[data-file-tool="twibbon"]';
await setViewport(390, 844);
await goto('/tools/twibbon/', TW);
check('twibbon contoh hidup + label unduh dimensi/ukuran',
  /Unduh PNG · 1080×1080 · \d+ KB/.test(await teks(`${TW} [data-tw-unduh-png]`)),
  await teks(`${TW} [data-tw-unduh-png]`));
await evalJs(`(async () => {
  const c = document.createElement('canvas'); c.width = 1400; c.height = 1000;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 1400, 1000);
  g.addColorStop(0, '#38bdf8'); g.addColorStop(1, '#f472b6');
  x.fillStyle = g; x.fillRect(0, 0, 1400, 1000);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(700, 420, 190, 0, 7); x.fill();
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const dt = new DataTransfer();
  dt.items.add(new File([blob], 'foto-saya.png', { type: 'image/png' }));
  const input = document.querySelector('${TW} [data-tw-foto]');
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await sleep(900);
check('twibbon foto lokal terpasang',
  (await teks(`${TW} [data-tw-foto-note]`)).includes('1400×1000'));
await evalJs(`(async () => {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1080;
  const x = c.getContext('2d');
  x.fillStyle = '#111827'; x.fillRect(0, 0, 1080, 1080);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const dt = new DataTransfer();
  dt.items.add(new File([blob], 'frame-buram.png', { type: 'image/png' }));
  const input = document.querySelector('${TW} [data-tw-frame-file]');
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await sleep(900);
check('twibbon frame buram ditolak berpesan',
  (await teks(`${TW} [data-tw-status]`)).includes('Frame ditolak'));
await evalJs(`(async () => {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const x = c.getContext('2d');
  x.fillStyle = '#7c2d12'; x.fillRect(0, 0, 1080, 240);
  x.fillRect(0, 1680, 1080, 240);
  x.fillStyle = '#fff'; x.font = '800 72px system-ui';
  x.textAlign = 'center'; x.fillText('FRAME PANITIA', 540, 150);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const dt = new DataTransfer();
  dt.items.add(new File([blob], 'frame-panitia.png', { type: 'image/png' }));
  const input = document.querySelector('${TW} [data-tw-frame-file]');
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await sleep(900);
check('twibbon frame transparan panitia diterima',
  (await teks(`${TW} [data-tw-frame-note]`)).includes('terpasang'));
await klik(`${TW} [data-tw-rasio="9-16"]`);
await aturNilai(`${TW} [data-tw-zoom]`, '130');
await klik(`${TW} [data-tw-nudge="kanan"]`);
await sleep(700);
check('twibbon rasio 9:16 + zoom slider',
  (await teks(`${TW} [data-tw-dimensi]`)) === '1080×1920'
  && (await teks(`${TW} [data-tw-zoom-nilai]`)) === '130%');
const sentuhTw = await sentuhAudit(TW, ['Unduh PNG']);
check('twibbon sentuh >=44/primer >=52', sentuhTw.ok,
  JSON.stringify(sentuhTw.kecil));
check('twibbon overflow 390 = 0', await overflow390());
await shots('twibbon', TW, '.tw-panggung');
await evalJs(`window.__unduh = null`);
await klik(`${TW} [data-tw-unduh-png]`);
await sleep(900);
const dimTw = await unduhDimensi();
check('twibbon unduh PNG 1080×1920 persis',
  dimTw?.w === 1080 && dimTw?.h === 1920, JSON.stringify(dimTw));

// ---------- Bionic ----------
const BR = '[data-file-tool="bionic-reading"]';
await goto('/tools/bionic-reading/', BR);
const kuatAwal = await evalJs(
  `document.querySelectorAll('${BR} [data-br-baca] strong').length`);
check('bionic contoh Indonesia terfiksasi hidup', kuatAwal > 40, `${kuatAwal} strong`);
await aturNilai(`${BR} [data-br-kuat]`, '70');
await sleep(300);
const tebalPertama = await evalJs(
  `document.querySelector('${BR} [data-br-baca] strong')?.textContent ?? ''`);
check('bionic slider kekuatan mengubah fiksasi',
  (await teks(`${BR} [data-br-kuat-nilai]`)) === '70%' && tebalPertama.length >= 4,
  tebalPertama);
await klik(`${BR} [data-br-fokus]`);
await evalJs(`document.querySelectorAll('${BR} [data-br-baca] p')[1].click()`);
await sleep(300);
check('bionic mode fokus paragraf ketuk',
  await evalJs(`document.querySelectorAll('${BR} [data-br-baca] p.br-aktif').length`) === 1);
await klik(`${BR} [data-br-gelap]`);
check('bionic mode gelap bacaan',
  await evalJs(`document.querySelector('${BR} [data-br-baca]').classList.contains('br-gelap')`));
await aturNilai(`${BR} [data-br-teks]`,
  'Kucing itu tidur di teras rumah sambil menunggu hujan reda sore ini.');
await sleep(300);
check('bionic teks sendiri terfiksasi + statistik',
  (await teks(`${BR} [data-br-stat]`)).includes('12 kata'));
await klik(`${BR} [data-br-salin-html]`);
await sleep(300);
check('bionic salin HTML ber-strong',
  (await evalJs(`window.__salin ?? ''`)).includes('<strong>'));
const sentuhBr = await sentuhAudit(BR, ['Unduh bacaan']);
check('bionic sentuh >=44/primer >=52', sentuhBr.ok, JSON.stringify(sentuhBr.kecil));
check('bionic overflow 390 = 0', await overflow390());
await shots('bionic-reading', BR, '.br-baca-wrap');
await evalJs(`window.__unduh = null`);
await klik(`${BR} [data-br-unduh-html]`);
await sleep(600);
const unduhBr = await unduhInfo();
check('bionic unduh .html mandiri',
  unduhBr?.nama === 'bacaan-bionic.html' && unduhBr.teks.includes('<!doctype html>'));

// ---------- IPK ----------
const IP = '[data-file-tool="kalkulator-ipk"]';
await goto('/tools/kalkulator-ipk/', IP);
check('ipk contoh hidup IPS 3,38',
  (await teks(`${IP} [data-ip-ips]`)) === '3,38',
  await teks(`${IP} [data-ip-ips]`));
await evalJs(`(() => {
  const baris = document.querySelectorAll('${IP} .ip-baris')[4];
  [...baris.querySelectorAll('.ip-chip')].find((c) => c.textContent === 'A').click();
})()`);
await sleep(300);
check('ipk chip nilai mengubah IPS seketika',
  (await teks(`${IP} [data-ip-ips]`)) === '3,73',
  await teks(`${IP} [data-ip-ips]`));
await aturNilai(`${IP} [data-ip-sks-lama]`, '40');
await aturNilai(`${IP} [data-ip-ipk-lama]`, '3,20');
await sleep(300);
check('ipk gabungan dari riwayat',
  (await teks(`${IP} [data-ip-ipk]`)) !== '—',
  await teks(`${IP} [data-ip-ipk]`));
await klik(`${IP} [data-ip-contoh-transkrip]`);
await klik(`${IP} [data-ip-parse]`);
await sleep(300);
const parseTeks = await teks(`${IP} [data-ip-parse-hasil]`);
check('ipk pratinjau parse transkrip + baris gagal beralasan',
  parseTeks.includes('4 baris terbaca') && parseTeks.includes('1 gagal'),
  parseTeks.slice(0, 120));
await evalJs(`[...document.querySelectorAll('${IP} [data-ip-parse-hasil] button')]
  .find((b) => b.textContent.startsWith('Ganti tabel')).click()`);
await sleep(300);
check('ipk tabel diganti hasil parse',
  await evalJs(`document.querySelectorAll('${IP} .ip-baris').length`) === 4);
await aturNilai(`${IP} [data-ip-target]`, '390');
await aturNilai(`${IP} [data-ip-sisa]`, '12');
await sleep(300);
check('ipk vonis target tampil',
  /Perlu IP rata-rata|Target/.test(await teks(`${IP} [data-ip-vonis-judul]`)),
  await teks(`${IP} [data-ip-vonis-judul]`));
const sentuhIp = await sentuhAudit(IP, ['Unduh CSV']);
check('ipk sentuh >=44/primer >=52 (stepper+chip JS)', sentuhIp.ok,
  JSON.stringify(sentuhIp.kecil));
check('ipk overflow 390 = 0', await overflow390());
await shots('kalkulator-ipk', IP, '.ip-meter-kartu');
await evalJs(`window.__unduh = null`);
await klik(`${IP} [data-ip-unduh]`);
await sleep(600);
const unduhIp = await unduhInfo();
check('ipk unduh CSV hasil',
  unduhIp?.nama === 'hasil-ipk.csv' && unduhIp.teks.includes('Mata Kuliah,SKS,Nilai'));

// ---------- QRIS ----------
const QR = '[data-file-tool="qris-decoder"]';
const CONTOH = '00020101021226660014ID.CO.QRIS.WWW011893600914312345678902151234567890123450303UMI5204541153033605405250005802ID5913WARUNG MAKMUR6007BANDUNG61054011562250311CABANG DAGO0706TERM0163040D67';
await goto('/tools/qris-decoder/', QR);
await klik(`${QR} [data-qr-contoh]`);
await sleep(400);
check('qris contoh fiktif terurai merchant+nominal+CRC',
  (await teks(`${QR} [data-qr-merchant]`)) === 'WARUNG MAKMUR'
  && (await teks(`${QR} [data-qr-nominal]`)).includes('25.000')
  && (await teks(`${QR} [data-qr-crc]`)).includes('valid'));
const jumlahSeg = await evalJs(
  `document.querySelectorAll('${QR} .qr-seg').length`);
check('qris segmen berwarna tampil', jumlahSeg >= 14, `${jumlahSeg} segmen`);
await evalJs(`[...document.querySelectorAll('${QR} .qr-seg')]
  .find((b) => b.textContent.includes('59 · Nama merchant')).click()`);
await sleep(300);
check('qris ketuk segmen menampilkan penjelasan',
  (await teks(`${QR} [data-qr-jelas-judul]`)).includes('Nama merchant'));
const sentuhQr = await sentuhAudit(QR, ['Unduh laporan']);
check('qris sentuh >=44/primer >=52 (segmen JS)', sentuhQr.ok,
  JSON.stringify(sentuhQr.kecil));
check('qris overflow 390 = 0', await overflow390());
await shots('qris-decoder', QR, '[data-qr-verdict]');
// Unggah gambar QR fixture -> dekode jalur existing.
const qr = qrcode(0, 'M');
qr.addData(CONTOH);
qr.make();
const modul = qr.getModuleCount();
const matriks = [];
for (let y = 0; y < modul; y++) {
  let barisM = '';
  for (let x = 0; x < modul; x++) barisM += qr.isDark(y, x) ? '1' : '0';
  matriks.push(barisM);
}
await aturNilai(`${QR} [data-qr-payload]`, '');
await klik(`${QR} [data-qr-urai]`);
await sleep(300);
await evalJs(`(async () => {
  const matriks = ${JSON.stringify(matriks)};
  const n = matriks.length, skala = 12, tepi = 4;
  const c = document.createElement('canvas');
  c.width = c.height = (n + tepi * 2) * skala;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#000';
  matriks.forEach((b, j) => [...b].forEach((v, i) => {
    if (v === '1') x.fillRect((i + tepi) * skala, (j + tepi) * skala, skala, skala);
  }));
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const dt = new DataTransfer();
  dt.items.add(new File([blob], 'qris-fixture.png', { type: 'image/png' }));
  const input = document.querySelector('${QR} [data-qr-file]');
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await waitFor(`document.querySelector('${QR} [data-qr-merchant]')?.textContent === 'WARUNG MAKMUR'`,
  30000, 'dekode gambar QR fixture');
check('qris unggah gambar QR terdekode jalur existing', true);
await aturNilai(`${QR} [data-qr-payload]`, CONTOH.slice(0, -1) + '0');
await klik(`${QR} [data-qr-urai]`);
await sleep(400);
check('qris CRC rusak ditandai bahaya',
  (await teks(`${QR} [data-qr-crc]`)).includes('TIDAK valid')
  && (await teks(`${QR} [data-qr-peringatan]`)).includes('CRC tidak cocok'),
  await teks(`${QR} [data-qr-crc]`));
await aturNilai(`${QR} [data-qr-payload]`, 'https://example.com/bukan-qris');
await klik(`${QR} [data-qr-urai]`);
await sleep(400);
check('qris bukan-QRIS dinyatakan apa adanya',
  (await teks(`${QR} [data-qr-jenis]`)).includes('bukan QRIS'));
await aturNilai(`${QR} [data-qr-payload]`, CONTOH);
await klik(`${QR} [data-qr-urai]`);
await sleep(300);
await evalJs(`window.__unduh = null`);
await klik(`${QR} [data-qr-unduh]`);
await sleep(600);
const unduhQr = await unduhInfo();
check('qris unduh laporan .txt',
  unduhQr?.nama === 'laporan-qris.txt'
  && unduhQr.teks.includes('WARUNG MAKMUR'));

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
console.log(`\n${results.filter(Boolean).length}/${results.length} smoke TAM-1 lolos; screenshot di ${SHOTS}`);
ws.close();
proc.kill();
server.close();
