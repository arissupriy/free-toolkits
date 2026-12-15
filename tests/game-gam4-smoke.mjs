// Smoke CDP GAM-4 Warung Tycoon sub-sprint 2+3+4 di atas dist:
// + polish sub-sprint 4 (menu pagi pilihan, chip kecepatan x2
// hari ke-3, keyboard 1-9/Enter/M/Spasi/Esc, reduced-motion +
// muted outcome terbaca, profil frame CPU throttle 4x).
// perjalanan pemain sungguhan (pagi -> Buka Warung -> pelanggan
// pertama <=20 dtk -> ketuk lauk masuk piring -> Sajikan ->
// masak batch -> jeda tanpa lompat -> laporan hari -> hari
// berikutnya), save/resume IndexedDB sesudah reload, offline PWA,
// AudioContext 0 sebelum gesture, sentuh terukur (>=44/primer
// >=52), panggung inti muat 360x640, overflow 390/360 nol,
// 0 console error. Screenshot seni:
// ~/workspace/design-screenshots/game-gam4/
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/game-gam4');
mkdirSync(SHOTS, { recursive: true });
if (!existsSync(join(DIST, 'tools/warung-tycoon/index.html'))) {
  console.error('dist/tools/warung-tycoon tidak ada — build dulu.');
  process.exit(1);
}
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json',
  '.ico': 'image/x-icon', '.txt': 'text/plain', '.xml': 'application/xml',
  '.jpg': 'image/jpeg', '.woff2': 'font/woff2',
};
const server = createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = join(DIST, normalize(path));
  if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) {
    res.writeHead(404); return res.end('404');
  }
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const port = 12600 + Math.floor(Math.random() * 200);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu',
  `--remote-debugging-port=${port}`, '--window-size=1280,1000', 'about:blank'],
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
    consoleErrors.push(JSON.stringify(m.params.args).slice(0, 300));
  }
  if (m.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 300));
  }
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
async function shot(name) {
  const cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, name), Buffer.from(cap.result.data, 'base64'));
  console.log('screenshot', name);
}
async function tunggu(expr, maksMs = 10000, label = expr) {
  const mulai = Date.now();
  while (Date.now() - mulai < maksMs) {
    if (await evalJs(expr)) return Date.now() - mulai;
    await sleep(120);
  }
  throw new Error('timeout menunggu: ' + label);
}

const hasil = {};
try {
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.__audioCtxCount = 0;
    const Asli = window.AudioContext;
    if (Asli) window.AudioContext = class extends Asli {
      constructor(...a) { super(...a); window.__audioCtxCount++; }
    };` });
  await send('Page.navigate', { url: `${BASE}/tools/warung-tycoon/` });
  await tunggu('!!window.__warung', 12000, 'controller warung terpasang');
  await sleep(800);
  hasil.audioSebelumGesture = await evalJs('window.__audioCtxCount');
  hasil.judul = await evalJs('document.title');
  hasil.h1 = await evalJs('document.querySelector("h1")?.textContent');
  hasil.fasePagi = await evalJs('window.__warung.fase()');
  await evalJs('document.querySelector(".gn-panggung").scrollIntoView()');
  await sleep(350);
  await shot('warung-splash-desktop.png');
  // Splash -> Masuk Warung (gestur fullscreen) -> pagi.
  await tunggu('!document.querySelector("[data-gn-masuk]")?.disabled', 8000, 'splash siap');
  hasil.splashMasukTinggi = await evalJs(
    'document.querySelector("[data-gn-masuk]").getBoundingClientRect().height');
  await evalJs('document.querySelector("[data-gn-masuk]").click()');
  await sleep(600);
  hasil.splashHilang = await evalJs('!document.querySelector(".gn-splash")');
  hasil.penuh = await evalJs(
    '!!document.fullscreenElement || document.querySelector(".gn-panggung").classList.contains("gn-penuh")');
  await evalJs('document.querySelector(".gn-keluar-penuh")?.click()');
  await sleep(400);
  await shot('warung-pagi-desktop.png');

  // Buka Warung -> pelanggan pertama <=20 dtk (jaminan sim <=6 dtk).
  const tBuka = Date.now();
  await evalJs('document.querySelector("[data-warung-utama]").click()');
  await tunggu('window.__warung.fase() === "buka"', 5000, 'fase buka');
  await tunggu('window.__warung.state().antrean.length >= 1', 21000, 'pelanggan pertama');
  hasil.pelangganPertamaMs = Date.now() - tBuka;
  hasil.audioSesudahGesture = await evalJs('window.__audioCtxCount');
  hasil.pesananPertama = await evalJs('window.__warung.state().antrean[0].pesanan');
  await sleep(400);
  await shot('warung-antrean-desktop.png');

  // Ketuk lauk sesuai pesanan masuk piring, lalu Sajikan.
  hasil.ketuk = await evalJs(`(() => {
    const pesanan = window.__warung.state().antrean[0].pesanan;
    const hasil = [];
    for (const id of pesanan) {
      const btn = document.querySelector('[data-menu="' + id + '"] .wt-nampan-utama');
      hasil.push(id + ':' + !!btn);
      btn?.click();
    }
    return hasil;
  })()`);
  await sleep(450);
  await shot('warung-piring-desktop.png');
  hasil.tombolSajikan = await evalJs(
    'document.querySelector("[data-warung-utama]").textContent');
  await evalJs('document.querySelector("[data-warung-utama]").click()');
  await tunggu('window.__warung.state().terlayani >= 1', 5000, 'pelanggan tersaji');
  hasil.omzetSesudahSaji = await evalJs('window.__warung.state().omzet');
  hasil.petunjuk = await evalJs('document.querySelector(".wt-petunjuk").textContent');

  // Masak batch dari nampan (tungku menyala).
  hasil.masak = await evalJs(`(() => {
    const btn = document.querySelector('[data-masak="telur-balado"]');
    btn?.click();
    return { ada: !!btn, batch: window.__warung.state().batch.length };
  })()`);
  await sleep(500);
  await shot('warung-masak-desktop.png');

  // Jeda: simulasi membeku, lanjut tanpa lompat.
  const detikSebelumJeda = await evalJs('window.__warung.state().detik');
  await evalJs(`[...document.querySelectorAll('.gn-tombol')]
    .find(b => b.textContent.includes('Jeda')).click()`);
  await tunggu('window.__warung.fase() === "jeda"', 3000, 'fase jeda');
  await sleep(1600);
  hasil.detikSaatJeda = await evalJs('window.__warung.state().detik');
  hasil.detikSebelumJeda = detikSebelumJeda;
  await shot('warung-jeda-desktop.png');
  await evalJs(`[...document.querySelectorAll('.gn-layar button')]
    .find(b => b.textContent.startsWith('Lanjut')).click()`);
  await tunggu('window.__warung.fase() === "buka"', 3000, 'lanjut dari jeda');
  hasil.detikSesudahLanjut = await evalJs('window.__warung.state().detik');

  // Majukan ke puncak siang untuk screenshot antrean ramai.
  await evalJs('window.__warung.majukanDetik(75)');
  await sleep(600);
  hasil.siang = await evalJs(`({
    detik: window.__warung.state().detik,
    antrean: window.__warung.state().antrean.length,
    terlayani: window.__warung.state().terlayani,
    omzet: window.__warung.state().omzet,
  })`);
  await shot('warung-siang-desktop.png');
  hasil.frame = await evalJs('window.__warung.statistik()');

  // Sentuh terukur desktop.
  hasil.sentuh = await evalJs(`[...document.querySelectorAll('.gn-panggung button')]
    .filter(b => b.offsetParent !== null && !b.disabled)
    .map(b => ({ teks: b.textContent.trim().slice(0, 28),
      h: Math.round(b.getBoundingClientRect().height),
      primer: b.classList.contains('gn-primer') }))`);

  // Laporan hari: majukan sampai tutup 21.00.
  await evalJs('window.__warung.majukanDetik(300)');
  await tunggu('window.__warung.fase() === "laporan"', 8000, 'laporan hari');
  await sleep(900);
  hasil.laporan = await evalJs(`({
    nota: !!document.querySelector('.wt-nota'),
    stempel: document.querySelector('.wt-stempel')?.textContent,
    meta: window.__warung.meta(),
  })`);
  await shot('warung-laporan-desktop.png');
  await evalJs(`[...document.querySelectorAll('.gn-layar button')]
    .find(b => b.textContent.includes('pagi berikutnya')).click()`);
  await tunggu('window.__warung.fase() === "pagi"', 5000, 'pagi hari berikutnya');
  hasil.hariBerikutnya = await evalJs('window.__warung.meta().hariKe');
  await sleep(1200); // autosave laporan

  // Reload: save/resume IndexedDB (hari + kas persis).
  const metaSebelumReload = await evalJs('window.__warung.meta()');
  await send('Page.reload');
  await tunggu('!!window.__warung', 12000, 'controller sesudah reload');
  await tunggu(`window.__warung?.meta().hariKe === ${metaSebelumReload.hariKe}`,
    8000, 'resume hari');
  hasil.resume = await evalJs('window.__warung.meta()');
  hasil.metaSebelumReload = metaSebelumReload;
  await evalJs('document.querySelector(".gn-panggung").scrollIntoView()');
  await sleep(350);
  await shot('warung-resume-desktop.png');

  // Meta sub-sprint 3 (pagi hari ke-2): atur harga, beli upgrade,
  // rekrut, lihat lokasi/target, kartu skor, sambutan offline.
  await evalJs('document.querySelector("[data-meta-buka=\\"harga\\"]").click()');
  await tunggu('!!document.querySelector("[data-meta-panel]")', 4000, 'panel meta');
  hasil.metaHarga = await evalJs(`(() => {
    const baris = document.querySelector('[data-harga-menu="telur-balado"]');
    const slider = baris.querySelector('input[type="range"]');
    slider.value = '7500';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    return { harga: window.__warung.meta().harga['telur-balado'],
      umpan: baris.textContent.includes('margin kotor 60%') && baris.textContent.includes('70%'),
      sentuh: [...document.querySelectorAll('[data-meta-panel] button')]
        .filter(b => b.offsetParent !== null && !b.disabled)
        .map(b => ({ teks: b.textContent.trim().slice(0, 24),
          h: Math.round(b.getBoundingClientRect().height),
          primer: b.classList.contains('gn-primer') })) };
  })()`);
  await sleep(400);
  await shot('warung-meta-harga-desktop.png');
  const kasSebelumUpgrade = await evalJs('window.__warung.meta().kas');
  await evalJs('document.querySelector("[data-meta-tab=\\"upgrade\\"]").click()');
  await sleep(350);
  await shot('warung-meta-upgrade-desktop.png');
  await evalJs('document.querySelector("[data-upgrade-jalur=\\"kursi\\"] .wt-beli").click()');
  await sleep(350);
  hasil.metaUpgrade = await evalJs(`({
    tingkat: window.__warung.meta().upgrade.kursi,
    kas: window.__warung.meta().kas,
    status: document.querySelector('.wt-meta-status').textContent })`);
  hasil.kasSebelumUpgrade = kasSebelumUpgrade;
  await evalJs('document.querySelector("[data-meta-tab=\\"rekrut\\"]").click()');
  await sleep(300);
  await evalJs('document.querySelector("[data-rekrut-peran=\\"pembantu\\"] .wt-beli").click()');
  await sleep(300);
  hasil.metaRekrut = await evalJs('window.__warung.meta().karyawan.pembantu');
  await shot('warung-meta-rekrut-desktop.png');
  await evalJs('document.querySelector("[data-meta-tab=\\"lokasi\\"]").click()');
  await sleep(350);
  hasil.metaLokasi = await evalJs(
    'document.querySelectorAll("[data-tahap]").length');
  await shot('warung-meta-lokasi-desktop.png');
  await evalJs('document.querySelector("[data-meta-tab=\\"target\\"]").click()');
  await sleep(350);
  hasil.metaTarget = await evalJs(
    'document.querySelectorAll("[data-meta-panel] .wt-meta-baris").length');
  await shot('warung-meta-target-desktop.png');
  await evalJs(`[...document.querySelectorAll('[data-meta-panel] button')]
    .find(b => b.textContent.startsWith('Selesai')).click()`);
  await sleep(400);

  // Kartu skor 1200x630 pola shell.
  await evalJs('document.querySelector("[data-kartu-buka]").click()');
  await tunggu('!!document.querySelector(".gn-kartu-pratinjau")', 4000, 'kartu skor');
  await sleep(500);
  hasil.kartuSkor = await evalJs(`(() => {
    const img = document.querySelector('.gn-kartu-pratinjau');
    return { w: img.naturalWidth, h: img.naturalHeight, alt: img.alt };
  })()`);
  await shot('warung-kartu-skor-desktop.png');
  await evalJs(`[...document.querySelectorAll('.gn-layar button')]
    .find(b => b.textContent === 'Tutup').click()`);
  await sleep(300);

  // Sambutan offline simulasi pergi 2 jam: cap dinyatakan terbuka,
  // kas bertambah sekali, reload tidak membayar dobel.
  const kasSebelumOffline = await evalJs('window.__warung.meta().kas');
  hasil.offlineTampil = await evalJs('window.__warung.simulasiOffline(2)');
  await tunggu('!!document.querySelector("[data-sambutan-offline]")', 4000, 'sambutan offline');
  await sleep(400);
  hasil.sambutan = await evalJs(`({
    teks: document.querySelector('[data-sambutan-offline]').textContent,
    kas: window.__warung.meta().kas })`);
  hasil.kasSebelumOffline = kasSebelumOffline;
  await shot('warung-sambutan-offline-desktop.png');
  await evalJs(`[...document.querySelectorAll('[data-sambutan-offline] button')]
    .find(b => b.textContent.startsWith('Mulai pagi')).click()`);
  await sleep(1200); // simpan settle
  await send('Page.reload');
  await tunggu('!!window.__warung', 12000, 'controller sesudah reload offline');
  await sleep(1500);
  hasil.sesudahOfflineReload = await evalJs(`({
    kas: window.__warung.meta().kas,
    sambutanLagi: !!document.querySelector('[data-sambutan-offline]'),
    hargaTelur: window.__warung.meta().harga['telur-balado'],
    kursi: window.__warung.meta().upgrade.kursi,
    pembantu: window.__warung.meta().karyawan.pembantu })`);

  // Mobile 390 + 360x640: overflow, panggung inti muat, sentuh.
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Emulation.setDeviceMetricsOverride',
    { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(700);
  hasil.overflow390 = await evalJs('document.documentElement.scrollWidth - 390');
  await evalJs('document.querySelector(".gn-panggung").scrollIntoView()');
  await sleep(350);
  await shot('warung-pagi-mobile.png');
  await evalJs('document.querySelector("[data-meta-buka=\\"harga\\"]").click()');
  await tunggu('!!document.querySelector("[data-meta-panel]")', 4000, 'panel meta mobile');
  await sleep(450);
  hasil.overflowMetaMobile = await evalJs('document.documentElement.scrollWidth - 390');
  hasil.metaSentuhMobile = await evalJs(`[...document.querySelectorAll('[data-meta-panel] button')]
    .filter(b => b.offsetParent !== null && !b.disabled)
    .map(b => ({ teks: b.textContent.trim().slice(0, 24),
      h: Math.round(b.getBoundingClientRect().height),
      primer: b.classList.contains('gn-primer') }))`);
  await shot('warung-meta-harga-mobile.png');
  await evalJs(`[...document.querySelectorAll('[data-meta-panel] button')]
    .find(b => b.textContent.startsWith('Selesai')).click()`);
  await sleep(350);
  await evalJs('document.querySelector("[data-warung-utama]").click()');
  await tunggu('window.__warung.fase() === "buka"', 5000, 'mobile buka');
  await tunggu('window.__warung.state().antrean.length >= 1', 21000, 'mobile pelanggan');
  await evalJs('window.__warung.majukanDetik(70)');
  await sleep(600);
  await evalJs('document.querySelector(".gn-panggung").scrollIntoView()');
  await sleep(300);
  await shot('warung-siang-mobile.png');
  await send('Emulation.setDeviceMetricsOverride',
    { width: 360, height: 640, deviceScaleFactor: 2, mobile: true });
  await sleep(700);
  await evalJs('window.__warung.majukanDetik(25, false)');
  await sleep(400);
  hasil.antreanSaatFit = await evalJs('window.__warung.state().antrean.length');
  hasil.overflow360 = await evalJs('document.documentElement.scrollWidth - 360');
  hasil.fit360 = await evalJs(`(() => {
    const spanduk = document.querySelector('.wt-spanduk').getBoundingClientRect();
    const aksi = document.querySelector('.wt-aksi').getBoundingClientRect();
    const sajikan = document.querySelector('[data-warung-utama]').getBoundingClientRect();
    const tinggi = (sel) => Math.round(document.querySelector(sel)?.getBoundingClientRect().height ?? -1);
    return { intiTinggi: Math.round(aksi.bottom - spanduk.top),
      rincian: { spanduk: tinggi('.wt-spanduk'), hud: tinggi('.wt-hud'),
        target: tinggi('.wt-target'), antrean: tinggi('.wt-antrean-wrap'),
        etalase: tinggi('.wt-etalase-wrap'), dapur: tinggi('.wt-dapur'),
        pagi: tinggi('.wt-pagi'), aksi: tinggi('.wt-aksi') },
      sajikanH: Math.round(sajikan.height), sajikanW: Math.round(sajikan.width) };
  })()`);
  await evalJs('document.querySelector(".gn-panggung").scrollIntoView()');
  await sleep(300);
  await shot('warung-main-360.png');


  // --- Polish sub-sprint 4: hari ke-3, menu pagi, x2, keyboard,
  // jeda Esc, reduced-motion, muted, profil frame throttle. ---
  await send('Emulation.setDeviceMetricsOverride',
    { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false });
  await evalJs('window.__warung.majukanDetik(300)');
  await tunggu('window.__warung.fase() === "laporan"', 8000, 'laporan hari ke-2');
  await sleep(600);
  hasil.laporanTarget = await evalJs(
    'document.querySelector(".wt-nota").textContent.includes("Target tercapai")');
  await evalJs(`[...document.querySelectorAll('.gn-layar button')]
    .find(b => b.textContent.includes('pagi berikutnya')).click()`);
  await tunggu('window.__warung.fase() === "pagi"', 5000, 'pagi hari ke-3');
  hasil.hariKetiga = await evalJs('window.__warung.meta().hariKe');
  // Pilihan menu etalase pagi: matikan satu, nyalakan lagi.
  hasil.menuPagi = await evalJs(`(() => {
    const sebelum = window.__warung.state().menuHariIni.length;
    const chip = document.querySelector('[data-menu-pagi][aria-pressed="true"]');
    const id = chip.dataset.menuPagi;
    chip.click();
    const sesudahMati = window.__warung.state().menuHariIni.length;
    document.querySelector('[data-menu-pagi="' + id + '"]').click();
    return { sebelum, sesudahMati,
      sesudahNyala: window.__warung.state().menuHariIni.length };
  })()`);
  await sleep(350);
  await evalJs('document.querySelector(".gn-panggung").scrollIntoView()');
  await sleep(300);
  await shot('warung-pagi-menu-desktop.png');
  // Chip kecepatan x2 terbuka hari ke-3.
  hasil.chipCepat = await evalJs(`(() => {
    const chip = document.querySelector('[data-kecepatan]');
    const ada = !!chip;
    chip?.click();
    return { ada, kecepatan: window.__warung.data().pengaturan.kecepatan };
  })()`);
  await evalJs('document.querySelector("[data-warung-utama]").click()');
  await tunggu('window.__warung.fase() === "buka"', 5000, 'buka hari ke-3');
  await tunggu('window.__warung.state().antrean.length >= 1', 21000, 'pelanggan hari ke-3');
  // Keyboard paritas: 1-9 ketuk nampan pesanan, Enter sajikan, M masak.
  const terlayaniSebelumKeyboard = await evalJs('window.__warung.state().terlayani');
  hasil.keyboard = await evalJs(`(() => {
    const pesanan = window.__warung.state().antrean[0].pesanan;
    const nampan = [...document.querySelectorAll('[data-menu]')];
    const tombol = pesanan.map((id) => nampan.findIndex((k) => k.dataset.menu === id) + 1);
    for (const t of tombol) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: String(t), bubbles: true }));
    }
    return { pesanan, tombol };
  })()`);
  await sleep(300);
  await evalJs(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`);
  await tunggu(`window.__warung.state().terlayani > ${terlayaniSebelumKeyboard}`,
    5000, 'sajikan via Enter');
  hasil.keyboard.terlayani = await evalJs('window.__warung.state().terlayani');
  await evalJs(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', bubbles: true }))`);
  await sleep(300);
  hasil.keyboard.masakM = await evalJs(`({
    batch: window.__warung.state().batch.length,
    petunjuk: document.querySelector('.wt-petunjuk').textContent })`);
  // Spasi jeda, Esc lanjut (panel jeda tidak mengunci pemain).
  await evalJs(`document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))`);
  await tunggu('window.__warung.fase() === "jeda"', 3000, 'jeda via Spasi');
  await evalJs(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
  await tunggu('window.__warung.fase() === "buka"', 3000, 'lanjut via Esc');
  hasil.jedaEsc = await evalJs('window.__warung.fase()');
  // Reduced-motion: outcome terbaca, nol uap/koin terbang.
  await send('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-reduced-motion', value: 'reduce' }] });
  await tunggu('window.__warung.state().antrean.length >= 1', 21000, 'pelanggan reduced');
  await tunggu('window.__warung.state().cooldownSajiDetik <= 0', 5000, 'cooldown reduced');
  const terlayaniSebelumReduced = await evalJs('window.__warung.state().terlayani');
  await evalJs(`(() => {
    for (const id of window.__warung.state().antrean[0].pesanan) {
      document.querySelector('[data-menu="' + id + '"] .wt-nampan-utama')?.click();
    }
  })()`);
  await sleep(250);
  await evalJs('document.querySelector("[data-warung-utama]").click()');
  await tunggu(`window.__warung.state().terlayani > ${terlayaniSebelumReduced}`,
    5000, 'sajikan reduced-motion');
  hasil.reduced = await evalJs(`({
    uap: document.querySelectorAll('.wt-uap').length,
    koin: document.querySelectorAll('.wt-koin').length,
    kelas: document.querySelector('.gn-panggung').classList.contains('kurangi-gerak'),
    petunjuk: document.querySelector('.wt-petunjuk').textContent })`);
  await shot('warung-reduced-motion-desktop.png');
  await send('Emulation.setEmulatedMedia', { features: [] });
  // Muted: bisukan semua, outcome tetap terbaca teks. Bila hari
  // sudah sore (x2 mempercepat), mulai hari berikutnya dulu.
  if (await evalJs('window.__warung.state().detik') > 140
    || await evalJs('window.__warung.fase()') !== 'buka') {
    await evalJs('window.__warung.majukanDetik(300)');
    await tunggu('window.__warung.fase() === "laporan"', 8000, 'laporan sebelum muted');
    await sleep(500);
    await evalJs(`[...document.querySelectorAll('.gn-layar button')]
      .find(b => b.textContent.includes('pagi berikutnya')).click()`);
    await tunggu('window.__warung.fase() === "pagi"', 5000, 'pagi sebelum muted');
    await evalJs('document.querySelector("[data-warung-utama]").click()');
    await tunggu('window.__warung.fase() === "buka"', 5000, 'buka sebelum muted');
  }
  await evalJs('document.querySelector(".wt-ikon-atur").click()');
  await sleep(350);
  hasil.muted = await evalJs(`(() => {
    const kotak = document.querySelector('input[aria-label="Bisukan semua"]');
    kotak?.click();
    return { ada: !!kotak, bisu: kotak?.checked };
  })()`);
  await evalJs(`[...document.querySelectorAll('.gn-layar button')]
    .find(b => b.textContent === 'Selesai').click()`);
  await sleep(300);
  await tunggu('window.__warung.state().antrean.length >= 1', 21000, 'pelanggan muted');
  await tunggu('window.__warung.state().cooldownSajiDetik <= 0', 5000, 'cooldown muted');
  const terlayaniSebelumMuted = await evalJs('window.__warung.state().terlayani');
  await evalJs(`(() => {
    for (const id of window.__warung.state().antrean[0].pesanan) {
      document.querySelector('[data-menu="' + id + '"] .wt-nampan-utama')?.click();
    }
  })()`);
  await sleep(250);
  await evalJs('document.querySelector("[data-warung-utama]").click()');
  await tunggu(`window.__warung.state().terlayani > ${terlayaniSebelumMuted}`,
    5000, 'sajikan muted');
  hasil.muted.petunjuk = await evalJs(
    'document.querySelector(".wt-petunjuk").textContent');
  // Profil frame: CPU throttle 4x saat warung buka real-time.
  await send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await sleep(4000);
  hasil.frameThrottle = await evalJs('window.__warung.statistik()');
  await send('Emulation.setCPUThrottlingRate', { rate: 1 });

  // Offline PWA sesudah kunjungan pertama.
  await send('Emulation.setDeviceMetricsOverride',
    { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false });
  hasil.sw = await evalJs(`navigator.serviceWorker?.ready.then(r => ({
    aktif: !!r.active, scope: r.scope }))`);
  await sleep(1800);
  await send('Network.emulateNetworkConditions',
    { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await send('Page.reload');
  await sleep(2800);
  hasil.offline = await evalJs(`({
    adaController: !!window.__warung,
    h1: document.querySelector('h1')?.textContent,
    fase: window.__warung?.fase(),
  })`);
  await shot('warung-offline-desktop.png');
  await send('Network.emulateNetworkConditions',
    { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
} finally {
  proc.kill(); server.close();
}
console.log(JSON.stringify({ ...hasil, consoleErrors }, null, 1));
const gagal = [];
if (hasil.audioSebelumGesture !== 0) gagal.push('AudioContext lahir sebelum gesture');
if (hasil.audioSesudahGesture !== 1) gagal.push('AudioContext tidak lahir sesudah gesture');
if (hasil.fasePagi !== 'pagi') gagal.push('fase awal bukan pagi: ' + hasil.fasePagi);
if (!(hasil.pelangganPertamaMs <= 20000)) {
  gagal.push('pelanggan pertama ' + hasil.pelangganPertamaMs + 'ms > 20 dtk');
}
if (!(hasil.omzetSesudahSaji > 0)) gagal.push('sajikan tidak menghasilkan omzet');
if (!hasil.masak?.ada || hasil.masak.batch < 1) gagal.push('masak batch tidak jalan');
if (Math.abs(hasil.detikSaatJeda - hasil.detikSebelumJeda) > 0.35) {
  gagal.push(`simulasi bergerak saat jeda ${hasil.detikSebelumJeda} -> ${hasil.detikSaatJeda}`);
}
if (hasil.detikSesudahLanjut - hasil.detikSaatJeda > 1.5) {
  gagal.push('lompat simulasi sesudah lanjut: ' + hasil.detikSesudahLanjut);
}
if (!hasil.laporan?.nota || !hasil.laporan?.stempel) gagal.push('laporan hari tidak tampil');
if (hasil.hariBerikutnya !== 2) gagal.push('hari berikutnya bukan 2: ' + hasil.hariBerikutnya);
if (hasil.resume?.kas !== hasil.metaSebelumReload?.kas
  || hasil.resume?.hariKe !== hasil.metaSebelumReload?.hariKe) {
  gagal.push('resume save tidak persis');
}
if (hasil.overflow390 > 0) gagal.push('overflow 390: ' + hasil.overflow390);
if (hasil.overflow360 > 0) gagal.push('overflow 360: ' + hasil.overflow360);
if (hasil.fit360 && hasil.fit360.intiTinggi > 640) {
  gagal.push('panggung inti 360x640 tidak muat: ' + hasil.fit360.intiTinggi);
}
if (hasil.fit360 && hasil.fit360.sajikanH < 52) {
  gagal.push('tombol Sajikan mobile ' + hasil.fit360.sajikanH + 'px < 52');
}
for (const t of hasil.sentuh ?? []) {
  const min = t.primer ? 52 : 44;
  if (t.h < min) gagal.push(`sentuh ${t.teks} ${t.h}px < ${min}`);
}
if (hasil.metaHarga?.harga !== 7500 || !hasil.metaHarga?.umpan) {
  gagal.push('meta harga tidak terpasang: ' + JSON.stringify(hasil.metaHarga));
}
if (hasil.metaUpgrade?.tingkat !== 1
  || hasil.kasSebelumUpgrade - hasil.metaUpgrade?.kas !== 150000) {
  gagal.push('beli upgrade kursi gagal: ' + JSON.stringify(hasil.metaUpgrade));
}
if (hasil.metaRekrut !== 1) gagal.push('rekrut pembantu gagal: ' + hasil.metaRekrut);
if (hasil.metaLokasi !== 5) gagal.push('tahap lokasi bukan 5: ' + hasil.metaLokasi);
if (hasil.metaTarget !== 20) gagal.push('target bukan 20: ' + hasil.metaTarget);
if (hasil.kartuSkor?.w !== 1200 || hasil.kartuSkor?.h !== 630) {
  gagal.push('kartu skor bukan 1200x630: ' + JSON.stringify(hasil.kartuSkor));
}
if (!hasil.offlineTampil || !(hasil.sambutan?.kas > hasil.kasSebelumOffline)
  || !/cap/.test(hasil.sambutan?.teks ?? '')) {
  gagal.push('sambutan offline gagal: ' + JSON.stringify(hasil.sambutan));
}
if (hasil.sesudahOfflineReload?.kas !== hasil.sambutan?.kas
  || hasil.sesudahOfflineReload?.sambutanLagi
  || hasil.sesudahOfflineReload?.hargaTelur !== 7500
  || hasil.sesudahOfflineReload?.kursi !== 1
  || hasil.sesudahOfflineReload?.pembantu !== 1) {
  gagal.push('meta/offline tidak persisten atau dobel: '
    + JSON.stringify(hasil.sesudahOfflineReload));
}
if (hasil.overflowMetaMobile > 0) {
  gagal.push('overflow meta mobile: ' + hasil.overflowMetaMobile);
}
for (const t of [...(hasil.metaHarga?.sentuh ?? []), ...(hasil.metaSentuhMobile ?? [])]) {
  const min = t.primer ? 52 : 44;
  if (t.h < min) gagal.push(`sentuh meta ${t.teks} ${t.h}px < ${min}`);
}

if (hasil.hariKetiga !== 3) gagal.push('hari ketiga bukan 3: ' + hasil.hariKetiga);
if (!hasil.menuPagi || hasil.menuPagi.sesudahMati !== hasil.menuPagi.sebelum - 1
  || hasil.menuPagi.sesudahNyala !== hasil.menuPagi.sebelum) {
  gagal.push('pilihan menu pagi gagal: ' + JSON.stringify(hasil.menuPagi));
}
if (!hasil.chipCepat?.ada || hasil.chipCepat.kecepatan !== 2) {
  gagal.push('chip kecepatan x2 gagal: ' + JSON.stringify(hasil.chipCepat));
}
if (!(hasil.keyboard?.terlayani >= 1) || hasil.keyboard.tombol.some((t) => t < 1)) {
  gagal.push('keyboard 1-9/Enter gagal: ' + JSON.stringify(hasil.keyboard));
}
if (hasil.jedaEsc !== 'buka') gagal.push('Esc dari jeda tidak lanjut: ' + hasil.jedaEsc);
if (!hasil.reduced?.kelas || hasil.reduced.uap !== 0 || hasil.reduced.koin !== 0
  || !/tersaji/.test(hasil.reduced.petunjuk ?? '')) {
  gagal.push('reduced-motion gagal: ' + JSON.stringify(hasil.reduced));
}
if (!hasil.muted?.bisu || !/tersaji/.test(hasil.muted.petunjuk ?? '')) {
  gagal.push('muted gagal: ' + JSON.stringify(hasil.muted));
}
if (!hasil.frameThrottle || hasil.frameThrottle.p95 > 100) {
  gagal.push('frame p95 throttle 4x: ' + JSON.stringify(hasil.frameThrottle));
}
if (!hasil.offline?.adaController) gagal.push('offline: controller tidak terpasang');
if (!hasil.splashHilang) gagal.push('splash tidak hilang sesudah Masuk');
if (!hasil.penuh) gagal.push('fullscreen/panggung-penuh tidak aktif sesudah Masuk');
if (!(hasil.splashMasukTinggi >= 52)) gagal.push('tombol Masuk splash <52: ' + hasil.splashMasukTinggi);
if (consoleErrors.length) gagal.push('console error: ' + consoleErrors.join('; '));
if (gagal.length) { console.error('GAGAL:', gagal.join(' | ')); process.exit(1); }
console.log('SMOKE GAM-4 LULUS');
