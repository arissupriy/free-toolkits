// Smoke CDP GAM-2 Ular Klasik di atas dist hasil build:
// perjalanan pemain sungguhan (menu -> Main -> makan -> jeda ->
// lanjut -> mati -> kartu hasil -> Main lagi), resume IndexedDB
// end-to-end sesudah reload (menutup UNVERIFIED GAM-1), offline
// PWA sesudah kunjungan pertama, AudioContext 0 sebelum gesture,
// sentuh terukur (D-pad >=56, primer >=52, sekunder >=44),
// overflow 390/360 nol, frame p50/p95, 0 console error.
// Screenshot seni: ~/workspace/design-screenshots/game-gam2/
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/game-gam2');
mkdirSync(SHOTS, { recursive: true });
if (!existsSync(join(DIST, 'tools/ular-klasik/index.html'))) {
  console.error('dist/tools/ular-klasik tidak ada — build dulu.');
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
const port = 12400 + Math.floor(Math.random() * 200);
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
async function tunggu(expr, maksMs = 8000, label = expr) {
  const mulai = Date.now();
  while (Date.now() - mulai < maksMs) {
    if (await evalJs(expr)) return true;
    await sleep(150);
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
  await send('Page.navigate', { url: `${BASE}/tools/ular-klasik/` });
  await tunggu('!!window.__ular', 10000, 'controller ular terpasang');
  await sleep(700);
  hasil.audioSebelumGesture = await evalJs('window.__audioCtxCount');
  hasil.judul = await evalJs('document.title');
  hasil.h1 = await evalJs('document.querySelector("h1")?.textContent');
  await evalJs('document.querySelector(".gn-panggung").scrollIntoView()');
  await sleep(300);
  await shot('ular-splash-desktop.png');
  // Splash -> Masuk (gestur fullscreen) -> menu.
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
  await shot('ular-menu-desktop.png');

  // Main -> makan buah pertama lurus (skor 10).
  await evalJs('document.querySelector("[data-ular-main]").click()');
  await tunggu('window.__ular.fase() === "main"', 5000, 'fase main');
  await tunggu('window.__ular.state().skor >= 10', 6000, 'makan buah pertama');
  hasil.audioSesudahGesture = await evalJs('window.__audioCtxCount');
  hasil.skorSesudahMakan = await evalJs('window.__ular.state().skor');
  // Belok atas lalu kiri via keyboard sungguhan.
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'ArrowUp', key: 'ArrowUp' });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'ArrowUp', key: 'ArrowUp' });
  await sleep(500);
  await shot('ular-main-desktop.png');
  hasil.frame = await evalJs('window.__ular.statistik()');

  // Jeda via tombol, screenshot panel, lanjut.
  await evalJs(`[...document.querySelectorAll('.gn-tombol')]
    .find(b => b.textContent.includes('Jeda')).click()`);
  await tunggu('window.__ular.fase() === "jeda"', 3000, 'fase jeda');
  await sleep(300);
  await shot('ular-jeda-desktop.png');
  hasil.runTersimpanSaatJeda = await evalJs('window.__ular.data().run?.skor');
  await evalJs(`[...document.querySelectorAll('.gn-layar button')]
    .find(b => b.textContent === 'Lanjut').click()`);
  await tunggu('window.__ular.fase() === "main"', 5000, 'lanjut dari jeda');

  // Reload di tengah run: resume IndexedDB end-to-end.
  const skorSebelumReload = await evalJs('window.__ular.state().skor');
  await sleep(1200); // autosave batas aman
  await send('Page.reload');
  await tunggu('!!window.__ular', 10000, 'controller sesudah reload');
  await tunggu(`[...document.querySelectorAll('button')]
    .some(b => b.textContent.startsWith('Lanjutkan') && !b.hidden)`, 8000, 'tombol Lanjutkan run');
  hasil.resume = await evalJs(`({
    teksTombol: [...document.querySelectorAll('button')]
      .find(b => b.textContent.startsWith('Lanjutkan'))?.textContent,
    runSkor: window.__ular.data().run?.skor,
    terbaikKlasik: window.__ular.data().terbaik.klasik.skor,
  })`);
  hasil.skorSebelumReload = skorSebelumReload;
  await evalJs('document.querySelector(".gn-panggung").scrollIntoView()');
  await sleep(250);
  await shot('ular-resume-desktop.png');
  await evalJs(`[...document.querySelectorAll('button')]
    .find(b => b.textContent.startsWith('Lanjutkan')).click()`);
  await tunggu('window.__ular.fase() === "main"', 5000, 'resume jalan');
  hasil.skorSesudahResume = await evalJs('window.__ular.state().skor');

  // Mati menabrak dinding: belok atas terus sampai hasil.
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'ArrowUp', key: 'ArrowUp' });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'ArrowUp', key: 'ArrowUp' });
  await tunggu('window.__ular.fase() === "hasil"', 15000, 'panel hasil');
  await sleep(400);
  hasil.hasilAkhir = await evalJs(`({
    terbaik: window.__ular.data().terbaik,
    total: window.__ular.data().total,
    run: window.__ular.data().run,
    kartu: (() => { const i = document.querySelector('.gn-kartu-pratinjau');
      return i ? { lebar: i.naturalWidth, tinggi: i.naturalHeight, alt: i.alt } : null; })(),
  })`);
  await shot('ular-hasil-desktop.png');

  // Mode Rintangan: ganti mode dari hasil, main, screenshot seni.
  await evalJs(`[...document.querySelectorAll('.gn-layar button')]
    .find(b => b.textContent === 'Ganti mode').click()`);
  await sleep(300);
  await evalJs(`document.querySelector('[data-mode="rintangan"]').click()`);
  await sleep(250);
  await evalJs('document.querySelector("[data-ular-main]").click()');
  await tunggu('window.__ular.fase() === "main"', 5000, 'rintangan jalan');
  await sleep(900);
  hasil.tataLetak = await evalJs('window.__ular.state().tataLetak');
  await shot('ular-rintangan-desktop.png');
  // Jeda -> keluar menu untuk uji mobile bersih.
  await evalJs(`[...document.querySelectorAll('.gn-tombol')]
    .find(b => b.textContent.includes('Jeda')).click()`);
  await sleep(350);
  await evalJs(`[...document.querySelectorAll('.gn-layar button')]
    .find(b => b.textContent === 'Keluar ke menu').click()`);
  await sleep(350);

  // Sentuh terukur desktop.
  hasil.sentuh = await evalJs(`[...document.querySelectorAll('.gn-panggung button')]
    .filter(b => b.offsetParent !== null)
    .map(b => ({ teks: b.textContent.trim().slice(0, 24),
      h: Math.round(b.getBoundingClientRect().height),
      w: Math.round(b.getBoundingClientRect().width),
      primer: b.classList.contains('gn-primer'),
      dpad: !!b.closest('.gn-ular-dpad') }))`);

  // Mobile 390 + 360x640: overflow, D-pad, papan+D-pad muat.
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Emulation.setDeviceMetricsOverride',
    { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(600);
  hasil.overflow390 = await evalJs('document.documentElement.scrollWidth - 390');
  await evalJs('document.querySelector(".gn-panggung").scrollIntoView()');
  await sleep(300);
  await shot('ular-menu-mobile.png');
  await evalJs('document.querySelector("[data-ular-main]")?.click()');
  await sleep(300);
  // Mungkin panel timpa run: pilih mulai baru bila muncul.
  await evalJs(`[...document.querySelectorAll('.gn-layar button')]
    .find(b => b.textContent.startsWith('Mulai baru'))?.click()`);
  await tunggu('window.__ular.fase() === "main"', 6000, 'mobile main');
  await sleep(1200);
  hasil.mobile = await evalJs(`(() => {
    const papan = document.querySelector('.gn-ular-papan').getBoundingClientRect();
    const dpad = document.querySelector('.gn-ular-dpad').getBoundingClientRect();
    const hud = document.querySelector('.gn-ular-hudbar').getBoundingClientRect();
    const tombolDpad = [...document.querySelectorAll('.gn-ular-dpad button')]
      .map(b => Math.round(b.getBoundingClientRect().height));
    return { papan: Math.round(papan.width), dpadTinggi: Math.round(dpad.height),
      hudKeDpadBawah: Math.round(dpad.bottom - hud.top), tombolDpad,
      dpadTampil: getComputedStyle(document.querySelector('.gn-ular-dpad')).display };
  })()`);
  await shot('ular-main-mobile.png');
  await send('Emulation.setDeviceMetricsOverride',
    { width: 360, height: 640, deviceScaleFactor: 2, mobile: true });
  await sleep(600);
  hasil.overflow360 = await evalJs('document.documentElement.scrollWidth - 360');
  hasil.fit360 = await evalJs(`(() => {
    const hud = document.querySelector('.gn-ular-hudbar').getBoundingClientRect();
    const dpad = document.querySelector('.gn-ular-dpad').getBoundingClientRect();
    const papan = document.querySelector('.gn-ular-papan').getBoundingClientRect();
    return { papan: Math.round(papan.width), hudKeDpadBawah: Math.round(dpad.bottom - hud.top) };
  })()`);
  await shot('ular-main-360.png');

  // Offline PWA: SW aktif lalu jaringan mati, reload tetap main.
  await send('Emulation.setDeviceMetricsOverride',
    { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false });
  hasil.sw = await evalJs(`navigator.serviceWorker?.ready.then(r => ({
    aktif: !!r.active, scope: r.scope }))`);
  await sleep(1500);
  await send('Network.emulateNetworkConditions',
    { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await send('Page.reload');
  await sleep(2500);
  hasil.offline = await evalJs(`({
    adaController: !!window.__ular,
    h1: document.querySelector('h1')?.textContent,
    fase: window.__ular?.fase(),
  })`);
  await shot('ular-offline-desktop.png');
  await send('Network.emulateNetworkConditions',
    { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
} finally {
  proc.kill(); server.close();
}
console.log(JSON.stringify({ ...hasil, consoleErrors }, null, 1));
const gagal = [];
if (hasil.audioSebelumGesture !== 0) gagal.push('AudioContext lahir sebelum gesture');
if (hasil.audioSesudahGesture !== 1) gagal.push('AudioContext tidak lahir sesudah gesture');
if (hasil.skorSesudahMakan < 10) gagal.push('tidak makan buah pertama');
if (!hasil.resume?.teksTombol?.startsWith('Lanjutkan')) gagal.push('resume tidak ditawarkan');
if (hasil.skorSesudahResume !== hasil.resume?.runSkor) gagal.push('skor resume tidak persis');
if (hasil.hasilAkhir?.run !== null) gagal.push('snapshot run tidak bersih sesudah mati');
if (!hasil.hasilAkhir?.kartu || hasil.hasilAkhir.kartu.lebar !== 1200
  || hasil.hasilAkhir.kartu.tinggi !== 630) gagal.push('kartu skor bukan 1200x630');
if (hasil.overflow390 > 0) gagal.push('overflow 390: ' + hasil.overflow390);
if (hasil.overflow360 > 0) gagal.push('overflow 360: ' + hasil.overflow360);
if (hasil.fit360 && hasil.fit360.hudKeDpadBawah > 640) {
  gagal.push('HUD+papan+D-pad tidak muat 640: ' + hasil.fit360.hudKeDpadBawah);
}
for (const t of hasil.sentuh ?? []) {
  const min = t.dpad ? 56 : t.primer ? 52 : 44;
  if (t.h < min) gagal.push(`sentuh ${t.teks} ${t.h}px < ${min}`);
}
for (const h of hasil.mobile?.tombolDpad ?? []) {
  if (h < 56) gagal.push('D-pad mobile ' + h + 'px');
}
if (!hasil.offline?.adaController) gagal.push('offline: controller tidak terpasang');
if (!hasil.splashHilang) gagal.push('splash tidak hilang sesudah Masuk');
if (!hasil.penuh) gagal.push('fullscreen/panggung-penuh tidak aktif sesudah Masuk');
if (!(hasil.splashMasukTinggi >= 52)) gagal.push('tombol Masuk splash <52: ' + hasil.splashMasukTinggi);
if (consoleErrors.length) gagal.push('console error: ' + consoleErrors.join('; '));
if (gagal.length) { console.error('GAGAL:', gagal.join(' | ')); process.exit(1); }
console.log('SMOKE GAM-2 LULUS');
