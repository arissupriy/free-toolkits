// Smoke CDP Sprint PER-5: tes-layar spec §2.5 + tes-refresh-
// rate spec §2.6 — chip pola, overlay layar penuh/viewport
// ketuk berikutnya + geser sebelumnya + penanda memudar +
// keluar, denah tandai temuan, simpan sesi/kartu/riwayat;
// refresh Hz hidup dari rAF headless + statistik + simpan,
// salin/unduh kartu PNG, 0 console error, 0 request eksternal,
// sentuh >=44/primer >=52 terukur rendered, overflow 390,
// screenshot desktop + mobile keadaan terisi ke
// ~/workspace/design-screenshots/perangkat-5/.
// Fullscreen/Wake Lock/LTPO perangkat nyata UNVERIFIED headless
// (U2/U8); di sini diprobe jujur apa adanya.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/perangkat-5');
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
const port = 11000 + Math.floor(Math.random() * 200);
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
    await sleep(250);
  }
  throw new Error('timeout: ' + label);
}
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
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
    `document.querySelector('${rootSel} ${gulirSel}').scrollIntoView()`);
  await sleep(500);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(gulirSel.includes('arena')
    ? `window.scrollTo(0,0)`
    : `document.querySelector('${rootSel} ${gulirSel}').scrollIntoView()`);
  await sleep(500);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}

const LY = '[data-file-tool="tes-layar"]';
const RR = '[data-file-tool="tes-refresh-rate"]';
const ketukOverlay = (dx = 0) => evalJs(`(() => {
  const o = document.querySelector('${LY} [data-ly-overlay]');
  const r = o.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 3;
  o.dispatchEvent(new PointerEvent('pointerdown',
    { pointerType: 'touch', button: 0, bubbles: true, clientX: x, clientY: y }));
  o.dispatchEvent(new PointerEvent('pointerup',
    { pointerType: 'touch', button: 0, bubbles: true, clientX: x + ${dx}, clientY: y }));
})()`);
const judulPill = () => evalJs(
  `document.querySelector('${LY} [data-ly-pill-judul]').textContent`);

// ================= TES-LAYAR (mobile) =================
await setViewport(390, 844);
await goto('/tools/tes-layar/', LY);
await evalJs(`localStorage.removeItem('free.tes-layar.history.v1')`);
await goto('/tools/tes-layar/', LY);

const lyAwal = await evalJs(`(() => { const r = document.querySelector('${LY}');
  const chip = r.querySelector('[data-ly-chip]').getBoundingClientRect();
  const primer = r.querySelector('[data-ly-mulai]').getBoundingClientRect();
  const panggung = r.querySelector('[data-ly-panggung]').getBoundingClientRect();
  const kartu = r.querySelector('[data-ly-kartu]');
  return {
    banner: r.querySelector('.ly-banner').textContent.includes('Sah dipakai di HP'),
    chips: r.querySelectorAll('[data-ly-chip]').length,
    cari: r.querySelector('[data-ly-cari-isi]').textContent,
    wakelock: r.querySelector('[data-ly-wakelock]').textContent,
    chipH: Math.round(chip.height), primerH: Math.round(primer.height),
    panggungH: Math.round(panggung.height),
    kartuW: kartu.width, kartuH: kartu.height,
    faq: document.querySelectorAll('.faq-item').length,
    linkRefresh: !!r.querySelector('a[href="/tools/tes-refresh-rate/"]'),
    overflow: document.documentElement.scrollWidth - 390,
  }; })()`);
check('layar awal: 9 chip pola, yang-dicari, FAQ 5, tautan refresh',
  lyAwal.banner && lyAwal.chips === 9 && lyAwal.cari.includes('Dead pixel')
  && lyAwal.faq === 5 && lyAwal.linkRefresh, JSON.stringify(lyAwal));
check('layar sentuh terukur: chip >=44, primer >=52, panggung besar',
  lyAwal.chipH >= 44 && lyAwal.primerH >= 52 && lyAwal.panggungH >= 300,
  `chip ${lyAwal.chipH} primer ${lyAwal.primerH} panggung ${lyAwal.panggungH}`);
check('layar wake-lock diprobe jujur + kartu 1200x630 + overflow nol',
  /Wake Lock (tersedia|tidak tersedia)/.test(lyAwal.wakelock)
  && lyAwal.kartuW === 1200 && lyAwal.kartuH === 630 && lyAwal.overflow <= 0,
  lyAwal.wakelock);
await shots('tes-layar-awal', LY, '[data-ly-panggung]');

// Chip gradien mengubah pratinjau + baris yang-dicari.
await evalJs(`document.querySelector('${LY} [data-ly-chip="gradien"]').click()`);
await sleep(350);
const lyGradien = await evalJs(`(() => { const r = document.querySelector('${LY}');
  return { label: r.querySelector('[data-ly-panggung-label]').textContent,
    cari: r.querySelector('[data-ly-cari-isi]').textContent }; })()`);
check('layar chip gradien: pratinjau + yang-dicari banding',
  lyGradien.label.includes('Gradien') && lyGradien.label.includes('7/9')
  && lyGradien.cari.includes('Banding'), JSON.stringify(lyGradien));
await evalJs(`document.querySelector('${LY} [data-ly-chip="putih"]').click()`);
await sleep(300);

// Buka overlay: fullscreen headless mungkin berhasil atau
// fallback viewport — keduanya harus berlabel jujur.
await evalJs(`document.querySelector('${LY} [data-ly-mulai]').scrollIntoView()`);
await sleep(300);
await evalJs(`document.querySelector('${LY} [data-ly-mulai]').click()`);
await sleep(900);
const lyOverlay = await evalJs(`(() => { const r = document.querySelector('${LY}');
  const o = r.querySelector('[data-ly-overlay]');
  const pillBtn = r.querySelector('[data-ly-berikutnya]').getBoundingClientRect();
  const panggil = r.querySelector('[data-ly-panggil]').getBoundingClientRect();
  return { terbuka: !o.hidden,
    judul: r.querySelector('[data-ly-pill-judul]').textContent,
    mode: r.querySelector('[data-ly-pill-mode]').textContent,
    fs: document.fullscreenElement === o,
    pillBtnH: Math.round(pillBtn.height),
    panggilW: Math.round(panggil.width) }; })()`);
check('layar overlay terbuka berlabel mode jujur (fullscreen/viewport)',
  lyOverlay.terbuka && lyOverlay.judul.includes('1/9')
  && /Layar penuh aktif|Mode viewport/.test(lyOverlay.mode),
  JSON.stringify(lyOverlay));
check('layar tombol overlay >=52 + panggil >=44',
  lyOverlay.pillBtnH >= 52 && lyOverlay.panggilW >= 44,
  `pill ${lyOverlay.pillBtnH} panggil ${lyOverlay.panggilW}`);
{
  const cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, 'tes-layar-overlay-mobile.png'),
    Buffer.from(cap.result.data, 'base64'));
}

// Ketuk = berikutnya (hitam), geser = sebelumnya (putih),
// spasi = berikutnya, tombol berikutnya sampai gradien.
await ketukOverlay(0); await sleep(350);
check('layar ketuk pola berikutnya 2/9 hitam',
  (await judulPill()).includes('Hitam'), await judulPill());
await ketukOverlay(-120); await sleep(350);
check('layar geser pola sebelumnya 1/9 putih',
  (await judulPill()).includes('Putih'), await judulPill());
await evalJs(`document.dispatchEvent(new KeyboardEvent('keydown',
  { code: 'Space', bubbles: true }))`);
await sleep(350);
check('layar spasi pola berikutnya', (await judulPill()).includes('Hitam'),
  await judulPill());
for (let i = 0; i < 5; i++) {
  await evalJs(`document.querySelector('${LY} [data-ly-berikutnya]').click()`);
  await sleep(220);
}
check('layar tombol berikutnya sampai gradien 7/9',
  (await judulPill()).includes('7/9'), await judulPill());
{
  const cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, 'tes-layar-gradien-mobile.png'),
    Buffer.from(cap.result.data, 'base64'));
}
// Penanda memudar sesudah 2 detik, tombol i memanggil kembali.
await sleep(2300);
const pudar = await evalJs(
  `document.querySelector('${LY} [data-ly-pill]').classList.contains('is-pudar')`);
check('layar penanda memudar sesudah 2 detik', pudar === true);
await evalJs(`document.querySelector('${LY} [data-ly-panggil]').click()`);
await sleep(300);
const tampilLagi = await evalJs(
  `!document.querySelector('${LY} [data-ly-pill]').classList.contains('is-pudar')`);
check('layar tombol i memanggil penanda kembali', tampilLagi === true);

// Keluar: progres pola terperiksa tercatat.
await evalJs(`document.querySelector('${LY} [data-ly-keluar]').click()`);
await sleep(600);
const lyKeluar = await evalJs(`(() => { const r = document.querySelector('${LY}');
  return { tertutup: r.querySelector('[data-ly-overlay]').hidden,
    progres: r.querySelector('[data-ly-progres]').textContent,
    centang: [...r.querySelectorAll('[data-ly-centang]')]
      .filter((c) => !c.hidden).length }; })()`);
check('layar keluar + progres/centang pola terperiksa',
  lyKeluar.tertutup && /[1-9]\/9 pola diperiksa/.test(lyKeluar.progres)
  && lyKeluar.centang >= 2, JSON.stringify(lyKeluar));

// Denah: ketuk dua temuan, daftar + penanda tampil.
await evalJs(`document.querySelector('${LY} [data-ly-denah]').scrollIntoView()`);
await sleep(400);
await evalJs(`(() => { const d = document.querySelector('${LY} [data-ly-denah]');
  const r = d.getBoundingClientRect();
  for (const [fx, fy] of [[0.85, 0.2], [0.3, 0.7]]) {
    d.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch',
      button: 0, bubbles: true,
      clientX: r.left + r.width * fx, clientY: r.top + r.height * fy }));
  } })()`);
await sleep(400);
const lyTemuan = await evalJs(`(() => { const r = document.querySelector('${LY}');
  const hapus = r.querySelector('.ly-t-hapus').getBoundingClientRect();
  return { penanda: r.querySelectorAll('.ly-penanda').length,
    daftar: r.querySelectorAll('[data-ly-temuan] li').length,
    teks: r.querySelector('[data-ly-temuan]').textContent,
    hapusH: Math.round(hapus.height) }; })()`);
check('layar denah 2 temuan berlabel perkiraan + hapus >=44',
  lyTemuan.penanda === 2 && lyTemuan.daftar === 2
  && lyTemuan.teks.includes('kanan atas') && lyTemuan.hapusH >= 44,
  JSON.stringify(lyTemuan));
await shots('tes-layar-denah', LY, '[data-ly-denah]');

// Simpan sesi -> riwayat; kartu; salin; unduh.
await evalJs(`document.querySelector('${LY} [data-ly-simpan]').click()`);
await sleep(400);
const lySimpan = await evalJs(`(() => { const r = document.querySelector('${LY}');
  return { riwayat: r.querySelectorAll('[data-ly-riwayat] li').length,
    storage: localStorage.getItem('free.tes-layar.history.v1') }; })()`);
check('layar simpan sesi ke riwayat berlabel perkiraan',
  lySimpan.riwayat === 1 && lySimpan.storage.includes('2 temuan ditandai')
  && lySimpan.storage.includes('bukan deteksi otomatis'), lySimpan.storage);
await shots('tes-layar-kartu', LY, '[data-ly-kartu]');
await evalJs(`document.querySelector('${LY} [data-ly-salin]').click()`);
await sleep(400);
check('layar salin ringkasan berstatus jujur',
  /disalin|gagal/.test(await evalJs(
    `document.querySelector('${LY} [data-ly-live]').textContent`)));
await evalJs(`document.querySelector('${LY} [data-ly-unduh]').click()`);
await waitFor(`/diunduh|gagal/.test(document.querySelector(
  '${LY} [data-ly-live]').textContent)`, 10000, 'unduh kartu layar');
check('layar unduh kartu PNG berstatus', true,
  await evalJs(`document.querySelector('${LY} [data-ly-live]').textContent`));

// ================= TES-REFRESH-RATE (mobile) =================
await setViewport(390, 844);
await goto('/tools/tes-refresh-rate/', RR);
await evalJs(`localStorage.removeItem('free.tes-refresh-rate.history.v1')`);
await goto('/tools/tes-refresh-rate/', RR);
await sleep(3500); // kumpulkan frame rAF headless

const rrAwal = await evalJs(`(() => { const r = document.querySelector('${RR}');
  const simpan = r.querySelector('[data-rr-simpan]').getBoundingClientRect();
  const kartu = r.querySelector('[data-rr-kartu]');
  return {
    banner: r.querySelector('.rr-banner').textContent.includes('LTPO'),
    hz: Number(r.querySelector('[data-rr-hz]').textContent),
    median: r.querySelector('[data-rr-median]').textContent,
    sebaran: r.querySelector('[data-rr-sebaran]').textContent,
    interval: r.querySelector('[data-rr-interval]').textContent,
    jitter: r.querySelector('[data-rr-jitter]').textContent,
    drop: r.querySelector('[data-rr-drop]').textContent,
    sampel: Number(r.querySelector('[data-rr-sampel]').textContent),
    meter: r.querySelector('[data-rr-meter]').style.width,
    status: r.querySelector('[data-rr-status]').textContent,
    simpanH: Math.round(simpan.height),
    kartuW: kartu.width, kartuH: kartu.height,
    faq: document.querySelectorAll('.faq-item').length,
    linkLayar: !!r.querySelector('a[href="/tools/tes-layar/"]'),
    overflow: document.documentElement.scrollWidth - 390,
  }; })()`);
check('refresh Hz hidup terukur rAF + sampel terkumpul',
  rrAwal.hz >= 20 && rrAwal.hz <= 500 && rrAwal.sampel >= 60,
  JSON.stringify(rrAwal));
check('refresh statistik median/sebaran/interval/jitter/drop tampil',
  /Hz$/.test(rrAwal.median) && rrAwal.sebaran.includes('Hz')
  && rrAwal.interval.includes('ms') && rrAwal.jitter.includes('ms')
  && /^\d+$/.test(rrAwal.drop) && rrAwal.meter !== '0%',
  JSON.stringify(rrAwal));
check('refresh banner LTPO + status refresh aktif + FAQ 5 + tautan layar',
  rrAwal.banner && rrAwal.status.includes('refresh yang sedang aktif')
  && rrAwal.faq === 5 && rrAwal.linkLayar);
check('refresh primer >=52, kartu 1200x630, overflow nol',
  rrAwal.simpanH >= 52 && rrAwal.kartuW === 1200 && rrAwal.kartuH === 630
  && rrAwal.overflow <= 0, `simpan ${rrAwal.simpanH} overflow ${rrAwal.overflow}`);
await shots('tes-refresh-rate-awal', RR, '[data-rr-hz]');
await shots('tes-refresh-rate-visual', RR, '[data-rr-bola]');

// Simpan hasil -> riwayat; kartu; salin; unduh; hapus riwayat.
await evalJs(`document.querySelector('${RR} [data-rr-simpan]').click()`);
await sleep(400);
const rrSimpan = await evalJs(`(() => { const r = document.querySelector('${RR}');
  return { riwayat: r.querySelectorAll('[data-rr-riwayat] li').length,
    storage: localStorage.getItem('free.tes-refresh-rate.history.v1') }; })()`);
check('refresh simpan hasil ke riwayat Hz terukur di browser',
  rrSimpan.riwayat === 1 && /Hz terukur di browser/.test(rrSimpan.storage)
  && rrSimpan.storage.includes('Sebaran stabil'), rrSimpan.storage);
await shots('tes-refresh-rate-kartu', RR, '[data-rr-kartu]');
await evalJs(`document.querySelector('${RR} [data-rr-salin]').click()`);
await sleep(400);
check('refresh salin ringkasan berstatus jujur',
  /disalin|gagal/.test(await evalJs(
    `document.querySelector('${RR} [data-rr-live]').textContent`)));
await evalJs(`document.querySelector('${RR} [data-rr-live]').textContent = ''`);
await evalJs(`document.querySelector('${RR} [data-rr-unduh]').click()`);
await waitFor(`/diunduh|gagal/.test(document.querySelector(
  '${RR} [data-rr-live]').textContent)`, 10000, 'unduh kartu refresh');
check('refresh unduh kartu PNG berstatus', true,
  await evalJs(`document.querySelector('${RR} [data-rr-live]').textContent`));
await evalJs(`document.querySelector('${RR} [data-rr-hapus-riwayat]').click()`);
await sleep(300);
const rrHapus = await evalJs(`(() => ({
  item: document.querySelectorAll('${RR} [data-rr-riwayat] li').length,
  storage: localStorage.getItem('free.tes-refresh-rate.history.v1') }))()`);
check('refresh hapus riwayat dari UI',
  rrHapus.item === 0 && rrHapus.storage === null);

// Halaman kategori: enam kartu.
await setViewport(390, 844);
await goto('/kategori/tes-perangkat-ketik/', 'main');
const kat = await evalJs(`(() => ({
  layar: document.querySelectorAll('a[href="/tools/tes-layar/"]').length,
  refresh: document.querySelectorAll('a[href="/tools/tes-refresh-rate/"]').length,
  reaksi: document.querySelectorAll('a[href="/tools/tes-reaksi/"]').length,
  mouse: document.querySelectorAll('a[href="/tools/tes-mouse/"]').length,
  overflow: document.documentElement.scrollWidth - 390 }))()`);
check('kategori menaut layar+refresh+reaksi+mouse, overflow nol',
  kat.layar >= 1 && kat.refresh >= 1 && kat.reaksi >= 1 && kat.mouse >= 1
  && kat.overflow <= 0, JSON.stringify(kat));

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
console.log(`\nPER-5 smoke: ${results.filter(Boolean).length}/${results.length} lulus; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
