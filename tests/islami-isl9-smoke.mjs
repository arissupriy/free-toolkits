// Smoke CDP Sprint ISL-9 (integrasi akhir Fase 3): 10 tool +
// kategori + beranda — 0 request eksternal, 0 console error,
// overflow 390 = 0, screenshot terisi desktop + mobile 390 ke
// ~/workspace/design-screenshots/ekspansi-fase3-isl9/;
// fallback sejauh headless: geolocation ditolak (jadwal +
// kiblat), sensor orientasi absen (kiblat dial manual), offline
// via service worker + emulasi jaringan (jadwal/kiblat/tasbih
// reload offline tetap berfungsi).
// Sensor/geolocation/getar/wake/clipboard/cetak perangkat
// nyata tetap UNVERIFIED headless.
// Sesudah build: node tests/islami-isl9-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase3-isl9');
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
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, '--window-size=1280,900', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('devtools timeout')), 20000);
  proc.stderr.on('data', (d) => { if (String(d).includes('DevTools listening')) { clearTimeout(to); res(); } });
});
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function evalJs(expr) {
  const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) throw new Error('eval: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 700));
  return res.result?.result?.value;
}
async function waitFor(expr, timeout = 30000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if (await evalJs(`Boolean(${expr})`)) return true; await sleep(250); }
  throw new Error('timeout: ' + label);
}
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
const consoleErrors = [];
const externalReqs = [];
const origOnMessage = ws.onmessage;
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrors.push(JSON.stringify(m.params.args).slice(0, 200));
  if (m.method === 'Runtime.exceptionThrown') consoleErrors.push('exception: ' + JSON.stringify(m.params.exceptionDetails).slice(0, 200));
  if (m.method === 'Network.requestWillBeSent') {
    const url = m.params.request.url;
    if (!url.startsWith(BASE) && !url.startsWith('data:') && !url.startsWith('blob:')) externalReqs.push(url);
  }
  origOnMessage(ev);
};
async function setViewport(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: w < 600 ? 2 : 1, mobile: w < 600 }); await sleep(450); }
const results = [];
function check(name, ok, detail = '') { results.push(ok); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`); if (!ok) process.exitCode = 1; }
async function goto(path, rootSel) {
  await send('Page.navigate', { url: `${BASE}${path}` });
  await waitFor(`document.readyState==='complete' && document.querySelector('${rootSel}')`, 30000, path);
  await sleep(1100);
}
async function shot(slug) {
  for (const [label, w, h] of [['mobile', 390, 844], ['desktop', 1280, 900]]) {
    await setViewport(w, h);
    await evalJs(`document.querySelector('[data-file-tool="${slug}"]')?.scrollIntoView()`);
    await sleep(650); await evalJs(`window.scrollBy(0,-140)`); await sleep(350);
    const cap = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(SHOTS, `${slug}-${label}.png`), Buffer.from(cap.result.data, 'base64'));
  }
  await setViewport(390, 844);
}

const TOOLS = ['jadwal-sholat', 'kalkulator-zakat', 'waris-faraid',
  'konverter-hijriah', 'kalender-puasa', 'tasbih-digital', 'arah-kiblat',
  'nama-bayi-islami', 'imsakiyah-cetak', 'konverter-satuan-tanah'];

// Beranda + kategori: 0 eksternal, kategori tepat 10 kartu.
await setViewport(390, 844);
await goto('/', 'body');
check('beranda: menaut kategori islami-budaya',
  await evalJs(`Boolean(document.querySelector('a[href*="/kategori/islami-budaya"]'))`));
await goto('/kategori/islami-budaya/', 'body');
const kartu = await evalJs(`[...new Set([...document.querySelectorAll('a[href^="/tools/"]')]
  .map(a => a.getAttribute('href').replace(/^\\/tools\\//,'').replace(/\\/$/,'')))]`);
check('kategori: tepat 10 kartu tool fase 3',
  TOOLS.every((s) => kartu.includes(s)) && kartu.filter((s) => TOOLS.includes(s)).length === 10,
  kartu.join(','));

// 10 tool: muat, overflow 390, screenshot terisi.
for (const slug of TOOLS) {
  const extBefore = externalReqs.length;
  await goto(`/tools/${slug}/`, `[data-file-tool="${slug}"]`);
  if (slug === 'tasbih-digital') {
    await evalJs(`for (let i=0;i<21;i++) document.querySelector('[data-tb-lingkaran]')?.click()`);
    await sleep(500);
  }
  if (slug === 'kalkulator-zakat') {
    await evalJs(`(() => { const el = document.querySelector('[data-zk-in="penghasilan"]')
      ?? document.querySelector('[data-zk-in]');
      el.value = '10.000.000'; el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await sleep(500);
  }
  if (slug === 'waris-faraid') {
    await evalJs(`document.querySelector('[data-wf-contoh]')?.click()`);
    await sleep(600);
  }
  const st = await evalJs(`({ overflow: document.documentElement.scrollWidth - 390,
    teks: document.querySelector('[data-file-tool="${slug}"]').textContent.trim().length })`);
  check(`${slug}: workspace terisi, overflow390=${st.overflow}, eksternal baru=${externalReqs.length - extBefore}`,
    st.overflow <= 0 && st.teks > 200 && externalReqs.length === extBefore,
    JSON.stringify(st));
  await shot(slug);
}

// Geolocation ditolak: jadwal + kiblat tetap kota manual.
for (const [slug, btn, banner] of [
  ['jadwal-sholat', '[data-js-lokasi]', '[data-js-banner]'],
  ['arah-kiblat', '[data-ak-lokasi]', '[data-ak-banner]'],
]) {
  await goto(`/tools/${slug}/`, `[data-file-tool="${slug}"]`);
  await evalJs(`Object.defineProperty(navigator, 'geolocation', { configurable: true,
    value: { getCurrentPosition: (ok, err) => err({ code: 1, message: 'denied' }) } })`);
  await evalJs(`document.querySelector('${btn}').click()`);
  await sleep(600);
  const st = await evalJs(`(() => { const b = document.querySelector('${banner}');
    return { banner: b && !b.hidden ? b.textContent.trim() : '',
      body: document.body.textContent.includes('Jakarta') }; })()`);
  check(`${slug}: lokasi ditolak -> pesan + kota manual tetap jalan`,
    st.banner.length > 5 && st.body, JSON.stringify(st).slice(0, 220));
}

// Sensor orientasi absen: kiblat dial manual kelas satu.
await goto('/tools/arah-kiblat/', '[data-file-tool="arah-kiblat"]');
const sensor = await evalJs(`({ doe: typeof DeviceOrientationEvent,
  bearing: document.querySelector('[data-ak-bearing]')?.textContent ?? '',
  slider: Boolean(document.querySelector('[data-ak-slider]')),
  note: document.querySelector('[data-ak-sensor-note]')?.textContent.trim() ?? '' })`);
check('arah-kiblat: bearing tampil + slider manual hadir (sensor headless apa adanya)',
  /\d/.test(sensor.bearing) && sensor.slider, JSON.stringify(sensor).slice(0, 260));

// Offline via service worker: kunjungi online, tunggu SW aktif,
// emulasi offline, reload jadwal/kiblat/tasbih tetap berfungsi.
for (const slug of ['jadwal-sholat', 'arah-kiblat', 'tasbih-digital']) {
  await goto(`/tools/${slug}/`, `[data-file-tool="${slug}"]`);
}
const swSiap = await evalJs(`navigator.serviceWorker.ready.then(() => true)`);
await sleep(1500);
await send('Network.emulateNetworkConditions',
  { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
for (const [slug, probe] of [
  ['jadwal-sholat', `document.querySelector('[data-js-countdown]')?.textContent ?? ''`],
  ['arah-kiblat', `document.querySelector('[data-ak-bearing]')?.textContent ?? ''`],
  ['tasbih-digital', `document.querySelector('[data-tb-angka]')?.textContent ?? ''`],
]) {
  await send('Page.navigate', { url: `${BASE}/tools/${slug}/` });
  await sleep(2500);
  const st = await evalJs(`({ root: Boolean(document.querySelector('[data-file-tool="${slug}"]')),
    probe: ${probe}, onLine: navigator.onLine })`).catch(() => null);
  check(`offline reload ${slug}: workspace dari cache SW berfungsi`,
    Boolean(swSiap && st?.root && /\d/.test(st.probe)), JSON.stringify(st));
  if (slug === 'tasbih-digital' && st?.root) {
    const sebelum = await evalJs(`document.querySelector('[data-tb-angka]').textContent`);
    await evalJs(`document.querySelector('[data-tb-lingkaran]').click()`);
    await sleep(400);
    const sesudah = await evalJs(`document.querySelector('[data-tb-angka]').textContent`);
    check('offline tasbih: ketuk menaikkan hitungan', sebelum !== sesudah,
      `${sebelum} -> ${sesudah}`);
  }
  if (slug === 'jadwal-sholat' && st?.root) {
    await evalJs(`window.dispatchEvent(new Event('offline'))`);
    await sleep(300);
    check('offline jadwal: lencana offline tampil',
      await evalJs(`!document.querySelector('[data-js-offline]').hidden`));
  }
}
await send('Network.emulateNetworkConditions',
  { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

check('0 request eksternal seluruh smoke', externalReqs.length === 0,
  externalReqs.slice(0, 5).join(', '));
check('0 console error seluruh smoke', consoleErrors.length === 0,
  consoleErrors.slice(0, 3).join(' | '));
console.log(`\nISL-9 smoke: ${results.filter(Boolean).length}/${results.length} lulus; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
