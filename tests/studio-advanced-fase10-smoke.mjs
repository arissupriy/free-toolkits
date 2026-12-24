// Smoke CDP Studio 3D Advanced Fase 10 (penutup): timeline thumb-first
// (geser keyframe mengubah delay, ujung mengubah durasi, scrub penggaris,
// keyframe kamera dari framing) + versioning lokal bercabang (simpan,
// cabang, pulihkan, hapus, proyek lama utuh) + EN + mobile 390 + homepage.
// Screenshot ke ~/workspace/design-screenshots/studio-advanced/fase10/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/studio-advanced/fase10');
mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.mjs': 'text/javascript' };
const server = createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = normalize(join(DIST, pathname));
  if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; worker-src 'self' data: blob:; connect-src 'self' blob: data:; font-src 'self' data:; frame-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'" });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const port = 12900 + Math.floor(Math.random() * 200);
const proc = spawn(CHROME, ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  `--remote-debugging-port=${port}`, '--window-size=1440,1000', 'about:blank'],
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
let seq = 0; const pending = new Map(); const consoleErrors = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    consoleErrors.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
  }
  if (m.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(m.params.exceptionDetails?.exception?.description ?? 'exception');
  }
};
const send = (method, params = {}) => new Promise((resolve) => {
  const id = ++seq; pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params }));
});
const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 800));
  return r.result?.result?.value;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (nama) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, nama), Buffer.from(r.result.data, 'base64'));
  console.log('shot', nama);
};
const cek = (nama, nilai) => console.log(nama, JSON.stringify(nilai));
const gagal = [];
const wajib = (nama, kondisi, detail = '') => {
  console.log(kondisi ? 'OK  ' : 'GAGAL', nama, detail);
  if (!kondisi) gagal.push(nama);
};
const status = () => evalJs(`document.querySelector('[data-status]').textContent`);
const rectOf = (sel) => evalJs(`(() => { const el = document.querySelector(${JSON.stringify(sel)});
  if (!el) return null; el.scrollIntoView({ block: 'center' });
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height,
    cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; })()`);
const dragMouse = async (x0, y0, dx, dy = 0) => {
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', clickCount: 1 });
  for (let i = 1; i <= 8; i++) {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved',
      x: x0 + (dx * i) / 8, y: y0 + (dy * i) / 8, button: 'left' });
    await sleep(50);
  }
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x0 + dx, y: y0 + dy, button: 'left', clickCount: 1 });
  await sleep(700);
};

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',
  { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
for (let i = 0; i < 24; i++) {
  await sleep(700);
  if (await evalJs(`/siap diedit/.test(document.querySelector('[data-status]')?.textContent ?? '')`)) break;
}
await evalJs(`document.querySelector('[data-onboard-skip]')?.click()`);
await sleep(400);

// Preset gerak -> keyframe terlihat di timeline (track kamera di atas).
await evalJs(`document.querySelector('[data-tab="gerak"]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-motion-preset="kamera-orbit"]').click()`);
await sleep(1200);
await evalJs(`document.querySelector('[data-motion-preset="turntable"]').click()`);
await sleep(1200);
await evalJs(`document.querySelector('[data-motion-preset="ledakan"]').click()`);
await sleep(1200);
const tlAwal = await evalJs(`({
  track: [...document.querySelectorAll('.s3d-tl-track-head strong')].map((e) => e.textContent),
  keyframe: document.querySelectorAll('[data-tl-key]').length,
  penggaris: !!document.querySelector('[data-tl-ruler]'),
  tinggiKey: Math.round(document.querySelector('[data-tl-key]').getBoundingClientRect().height),
  status: document.querySelector('[data-status]').textContent,
})`);
cek('timeline-awal', tlAwal);
wajib('preset jadi keyframe timeline, kamera di atas',
  tlAwal.track[0] === 'Kamera' && tlAwal.keyframe >= 4 && tlAwal.penggaris && tlAwal.tinggiKey >= 44,
  JSON.stringify(tlAwal.track));
await evalJs(`document.querySelector('[data-timeline]').scrollIntoView({ block: 'start' })`);
await sleep(500);
await shot('desktop-timeline.png');

// Geser badan keyframe kamera ke kanan: delay naik dari 0.
const keySel = '[data-tl-key]';
const delayAwal = await evalJs(`Number(document.querySelector('${keySel}').getAttribute('aria-valuenow'))`);
let r = await rectOf(keySel);
await dragMouse(r.left + 40, r.cy, 80);
const sesudahGeser = await evalJs(`({
  delay: Number(document.querySelector('${keySel}').getAttribute('aria-valuenow')),
  label: document.querySelector('${keySel}').getAttribute('aria-label'),
  status: document.querySelector('[data-status]').textContent,
  undoAktif: !document.querySelector('[data-undo]').disabled,
})`);
cek('geser-keyframe', sesudahGeser);
wajib('geser badan keyframe mengubah delay',
  delayAwal === 0 && sesudahGeser.delay > 0 && /delay/.test(sesudahGeser.status) && sesudahGeser.undoAktif,
  JSON.stringify(sesudahGeser));

// Geser ujung kanan ke kiri: durasi turun.
const durasiDari = (label) => Number((label.match(/durasi ([\d,]+)/) ?? [])[1]?.replace(',', '.') ?? 0);
const durAwal = durasiDari(sesudahGeser.label);
r = await rectOf(keySel);
await dragMouse(r.left + r.width - 10, r.cy, -70);
const sesudahDurasi = await evalJs(`({
  label: document.querySelector('${keySel}').getAttribute('aria-label'),
  status: document.querySelector('[data-status]').textContent,
})`);
cek('geser-ujung', sesudahDurasi);
wajib('geser ujung keyframe mengubah durasi',
  durAwal > 0 && durasiDari(sesudahDurasi.label) < durAwal,
  `${durAwal} -> ${durasiDari(sesudahDurasi.label)} ${sesudahDurasi.status}`);

// Scrub penggaris: waktu gerak + playhead bergerak.
r = await rectOf('[data-tl-ruler]');
await dragMouse(r.left + r.width * 0.2, r.cy, r.width * 0.5);
const scrub = await evalJs(`({
  waktu: document.querySelector('[data-motion-time]').textContent,
  head: document.querySelector('[data-tl-head]').style.left,
  barTampil: !document.querySelector('[data-motionbar]').hidden,
})`);
cek('scrub', scrub);
wajib('scrub penggaris menggerakkan waktu + playhead',
  scrub.barTampil && parseFloat(scrub.head) > 30 && !/^0,0/.test(scrub.waktu),
  JSON.stringify(scrub));
await shot('desktop-timeline-scrub.png');

// Keyframe kamera dari framing kini, orbit, jadikan B.
const kameraSebelum = await evalJs(
  `document.querySelectorAll('.s3d-tl-lane')[0].querySelectorAll('[data-tl-key]').length`);
await evalJs(`document.querySelector('[data-camera-keyframe]').click()`);
await sleep(1400);
cek('keyframe-kamera-status', await status());
const kameraSesudah = await evalJs(
  `document.querySelectorAll('.s3d-tl-lane')[0].querySelectorAll('[data-tl-key]').length`);
wajib('keyframe kamera dari framing kini menambah track kamera',
  kameraSesudah === kameraSebelum + 1 && /Keyframe kamera dibuat/.test(await status()),
  `${kameraSebelum} -> ${kameraSesudah}`);
r = await rectOf('[data-canvas]');
await dragMouse(r.cx, r.cy, 140, 30);
await evalJs(`document.querySelector('[data-camera-keyframe-b]').click()`);
await sleep(1400);
wajib('framing kini jadi B kamera', /jadi B keyframe kamera/.test(await status()), await status());
await shot('desktop-keyframe-kamera.png');

// Versioning: proyek lama dulu (harus utuh), lalu versi bercabang.
await evalJs(`document.querySelector('[data-tab="objek"]').click()`);
await sleep(600);
await evalJs(`(() => { document.querySelector('[data-proyek-nama]').value = 'Proyek uji fase10';
  document.querySelector('[data-proyek-simpan]').click(); })()`);
await sleep(1200);
const simpanVersi = async (nama) => {
  await evalJs(`(() => { const el = document.querySelector('[data-versi-nama]');
    el.scrollIntoView({ block: 'center' }); el.value = ${JSON.stringify(nama)};
    document.querySelector('[data-versi-simpan]').click(); })()`);
  await sleep(1300);
};
await simpanVersi('Awal uji');
await simpanVersi('Lanjut uji');
const versi1 = await evalJs(`({
  daftar: document.querySelector('[data-versi-daftar]').textContent.replace(/\\s+/g, ' ').slice(0, 400),
  induk: document.querySelector('[data-versi-induk]').textContent.replace(/\\s+/g, ' '),
  proyek: document.querySelector('[data-proyek-daftar]').textContent.includes('Proyek uji fase10'),
  status: document.querySelector('[data-proyek-status]').textContent,
})`);
cek('versi-awal', versi1);
wajib('simpan versi berantai + proyek lama utuh',
  versi1.proyek && /Awal uji/.test(versi1.daftar)
  && /cabang dari “Awal uji”/.test(versi1.daftar) && /Lanjut uji/.test(versi1.induk),
  versi1.status);

// Cabang dari Awal (scene tidak berubah), simpan cabang ketiga.
await evalJs(`(() => { const items = [...document.querySelectorAll('[data-versi-daftar] .proyek-item')];
  const awal = items.find((i) => i.textContent.includes('Awal uji'));
  awal.querySelector('[data-versi-cabang]').click(); })()`);
await sleep(900);
await simpanVersi('Cabang uji');
const versi2 = await evalJs(`({
  daftar: document.querySelector('[data-versi-daftar]').textContent.replace(/\\s+/g, ' ').slice(0, 500),
  status: document.querySelector('[data-proyek-status]').textContent,
})`);
cek('versi-cabang', versi2);
wajib('cabang dari versi lama tercatat',
  /Cabang uji/.test(versi2.daftar) && /cabang dari “Awal uji”/.test(versi2.status),
  versi2.status);
await shot('desktop-versi.png');

// Pulihkan Lanjut, lalu hapus Cabang (konfirmasi dua langkah).
await evalJs(`(() => { const items = [...document.querySelectorAll('[data-versi-daftar] .proyek-item')];
  items.find((i) => i.textContent.includes('Lanjut uji'))
    .querySelector('[data-versi-pulihkan]').click(); })()`);
await sleep(2200);
const pulih = await evalJs(`({
  status: document.querySelector('[data-proyek-status]').textContent,
  induk: document.querySelector('[data-versi-induk]').textContent.replace(/\\s+/g, ' '),
  keyframe: document.querySelectorAll('[data-tl-key]').length,
})`);
cek('versi-pulihkan', pulih);
wajib('pulihkan versi + jadi induk aktif',
  /dipulihkan/.test(pulih.status) && /Lanjut uji/.test(pulih.induk) && pulih.keyframe >= 4,
  JSON.stringify(pulih));
await evalJs(`(() => { const items = [...document.querySelectorAll('[data-versi-daftar] .proyek-item')];
  items.find((i) => i.textContent.includes('Cabang uji'))
    .querySelector('[data-versi-hapus]').click(); })()`);
await sleep(700);
await evalJs(`document.querySelector('[data-versi-hapus-ya]').click()`);
await sleep(900);
const sesudahHapus = await evalJs(`document.querySelector('[data-versi-daftar]').textContent`);
wajib('hapus versi', !/Cabang uji/.test(sesudahHapus) && /Awal uji/.test(sesudahHapus));
await shot('desktop-versi-pulih.png');

// Mobile 390px: sheet Gerak jempol, keyframe besar, tanpa overflow.
await send('Emulation.setDeviceMetricsOverride',
  { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await sleep(800);
await evalJs(`document.querySelector('[data-bottom-tab="gerak"]').click()`);
await sleep(700);
const mobile = await evalJs(`(() => {
  const key = document.querySelector('[data-tl-key]');
  key.scrollIntoView({ block: 'center' });
  const kr = key.getBoundingClientRect();
  return {
    keyframe: document.querySelectorAll('[data-tl-key]').length,
    tinggiKey: Math.round(kr.height), lebarKey: Math.round(kr.width),
    tabBawah: document.querySelectorAll('[data-bottom-tab]').length,
    overflow: document.documentElement.scrollWidth,
  };
})()`);
cek('mobile-timeline', mobile);
wajib('mobile timeline sheet jempol + tab 10 + tanpa overflow',
  mobile.keyframe >= 4 && mobile.tinggiKey >= 44 && mobile.tabBawah === 10 && mobile.overflow <= 390,
  JSON.stringify(mobile));
await sleep(400);
await shot('mobile-timeline.png');
// Geser keyframe di mobile (pointer mouse sebagai proksi sentuh CDP).
await evalJs(`document.querySelector('[data-tl-ruler]').scrollIntoView({ block: 'start' })`);
await sleep(500);
r = await rectOf(keySel);
const delayMobileAwal = await evalJs(`Number(document.querySelector('${keySel}').getAttribute('aria-valuenow'))`);
await dragMouse(r.left + 34, r.cy, 56);
const delayMobile = await evalJs(`Number(document.querySelector('${keySel}').getAttribute('aria-valuenow'))`);
cek('mobile-geser', { delayMobileAwal, delayMobile, status: await status() });
wajib('geser keyframe mobile mengubah delay', delayMobile > delayMobileAwal,
  `${delayMobileAwal} -> ${delayMobile}`);
await evalJs(`document.querySelector('[data-bottom-tab="objek"]').click()`);
await sleep(700);
await evalJs(`document.querySelector('[data-versi-daftar]').scrollIntoView({ block: 'center' })`);
await sleep(400);
const mobileVersi = await evalJs(`({
  overflow: document.documentElement.scrollWidth,
  versi: document.querySelector('[data-versi-daftar]').textContent.includes('Awal uji'),
  tombol: Math.round(document.querySelector('[data-versi-simpan]').getBoundingClientRect().height),
})`);
cek('mobile-versi', mobileVersi);
wajib('mobile riwayat versi tanpa overflow',
  mobileVersi.overflow <= 390 && mobileVersi.versi && mobileVersi.tombol >= 44,
  JSON.stringify(mobileVersi));
await shot('mobile-versi.png');

// EN: label timeline + versioning Inggris.
await send('Emulation.setDeviceMetricsOverride',
  { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${BASE}/en/tools/studio-3d/` });
for (let i = 0; i < 24; i++) {
  await sleep(700);
  if (await evalJs(`/ready to edit/i.test(document.querySelector('[data-status]')?.textContent ?? '')`)) break;
}
await evalJs(`document.querySelector('[data-onboard-skip]')?.click()`);
await sleep(400);
await evalJs(`document.querySelector('[data-tab="gerak"]').click()`);
await sleep(400);
await evalJs(`document.querySelector('[data-motion-preset="kamera-orbit"]').click()`);
await sleep(1300);
const en = await evalJs(`({
  judul: [...document.querySelectorAll('[data-panel="gerak"] h3')].map((h) => h.textContent.trim()),
  track: document.querySelector('.s3d-tl-track-head strong')?.textContent,
  tombolKamera: document.querySelector('[data-camera-keyframe]').textContent.trim(),
  versiJudul: document.querySelector('.proyek-versi-h')?.textContent,
  versiTombol: document.querySelector('[data-versi-simpan]')?.textContent.trim(),
})`);
cek('en', en);
wajib('EN timeline + versioning Inggris',
  en.judul.includes('Motion timeline') && en.track === 'Camera'
  && /Camera keyframe from current framing/.test(en.tombolKamera)
  && en.versiJudul === 'Branching version history' && en.versiTombol === 'Save version',
  JSON.stringify(en));
await shot('desktop-en-timeline.png');

// Homepage nol chunk berat studio/engine/splat.
const home = readFileSync(join(DIST, 'index.html'), 'utf8');
wajib('homepage nol chunk berat',
  !/studio-3d-engine\.|spark\.module|three\.module|sculta-worker/i.test(home),
  `${home.length} byte`);

cek('console-errors', consoleErrors);
wajib('console error 0', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 400));
console.log(gagal.length ? `\nGAGAL: ${gagal.join(', ')}` : '\nSEMUA OK');
ws.close(); proc.kill(); server.close();
process.exit(gagal.length ? 1 : 0);
