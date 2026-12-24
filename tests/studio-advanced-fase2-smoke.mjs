// Smoke CDP Studio 3D Advanced Fase 2 (paket rasa): 6 environment prosedural
// + 5 style + tone mapping + skybox/intensity/rotation/kompas + clay/matcap/
// solo/xray + belajar cahaya + material berkategori + HDR pengguna, EN,
// mobile 390 sheet Cahaya + bottom bar 7, screenshot fase2/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/studio-advanced/fase2');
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
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self' blob: data:; font-src 'self' data:; frame-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'" });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const port = 12400 + Math.floor(Math.random() * 200);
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

await send('Page.enable'); await send('Runtime.enable');
const meta = () => evalJs(`document.querySelector('[data-scene-meta]').textContent`);
const status = () => evalJs(`document.querySelector('[data-status]').textContent`);

await send('Emulation.setDeviceMetricsOverride',
  { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
for (let i = 0; i < 24; i++) {
  await sleep(400);
  if (/Warung Kopi/.test(await status().catch(() => ''))) break;
}
const awal = await evalJs(`(() => {
  const c = document.querySelector('[data-canvas]').getBoundingClientRect();
  return {
    scrollY, status: document.querySelector('[data-status]').textContent,
    tabs: [...document.querySelectorAll('[data-tab]')].map((b) => b.dataset.tab),
    persen: Math.round(c.width * c.height / (innerWidth * innerHeight) * 1000) / 10,
  };
})()`);
cek('awal', awal);
wajib('awal warung tanpa scroll, tab cahaya ada',
  awal.scrollY === 0 && awal.tabs.includes('cahaya') && awal.persen >= 35,
  JSON.stringify(awal));

// Template produk untuk menilai rasa; tab Cahaya.
await evalJs(`document.querySelector('[data-template-card="produk-podium"]').click()`);
await sleep(800);
await evalJs(`document.querySelector('[data-tab="cahaya"]').click()`);
await sleep(400);
const panel = await evalJs(`({
  style: document.querySelectorAll('[data-style-preset]').length,
  env: document.querySelectorAll('[data-env-preset]').length,
  tone: document.querySelectorAll('[data-tone-mapping]').length,
  terlihat: !document.querySelector('[data-panel="cahaya"]').hidden,
})`);
cek('panel-cahaya', panel);
wajib('panel cahaya: 5 style, 6 environment, 3 tone mapping',
  panel.style === 5 && panel.env === 6 && panel.tone === 3 && panel.terlihat);

// Tiap environment: klik, ukur waktu sampai status, screenshot.
const waktuEnv = {};
for (const id of ['studio-putih', 'studio-produk', 'warung-sore',
  'langit-tropis', 'ruangan-hangat', 'malam-kota']) {
  const t0 = Date.now();
  await evalJs(`document.querySelector('[data-env-preset="${id}"]').click()`);
  let ok = false;
  for (let i = 0; i < 30; i++) {
    await sleep(100);
    ok = await evalJs(`document.querySelector('[data-env-preset="${id}"]')
      .getAttribute('aria-pressed') === 'true'
      && /Environment/.test(document.querySelector('[data-status]').textContent)`);
    if (ok) break;
  }
  waktuEnv[id] = Date.now() - t0;
  wajib(`environment ${id} aktif`, ok, `${waktuEnv[id]} ms`);
  await sleep(200);
  await shot(`desktop-env-${id}.png`);
}
cek('waktu-ganti-environment-ms', waktuEnv);

// Skybox + intensity + rotation + kompas.
await evalJs(`document.querySelector('[data-env-preset="langit-tropis"]').click()`);
await sleep(450);
await evalJs(`document.querySelector('[data-env-skybox]').click()`);
await sleep(450);
await shot('desktop-skybox-tropis.png');
const sky = await evalJs(`document.querySelector('[data-env-skybox]').checked`);
wajib('skybox toggle terpisah', sky === true);
await evalJs(`(() => {
  const rot = document.querySelector('[data-env-rotation]');
  rot.value = '140';
  rot.dispatchEvent(new Event('input', { bubbles: true }));
  rot.dispatchEvent(new Event('change', { bubbles: true }));
  const inten = document.querySelector('[data-env-intensity]');
  inten.value = '1.8';
  inten.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await sleep(800);
const rotInfo = await evalJs(`({
  label: document.querySelector('[data-env-rotation-val]').textContent,
  kompas: document.querySelector('[data-compass-arrow]').style.transform,
  intensitas: document.querySelector('[data-env-intensity-val]').textContent,
})`);
cek('rotation-intensity', rotInfo);
wajib('rotation 140 + kompas bergerak + intensity 1,8',
  rotInfo.label === '140°' && /rotate\(/.test(rotInfo.kompas)
  && rotInfo.intensitas === '1,80', JSON.stringify(rotInfo));
await shot('desktop-rotation-140.png');

// Tone mapping bernama.
for (const id of ['standard', 'aces', 'pbr-neutral']) {
  await evalJs(`document.querySelector('[data-tone-mapping="${id}"]').click()`);
  await sleep(400);
  const info = await evalJs(`({
    pressed: document.querySelector('[data-tone-mapping="${id}"]').getAttribute('aria-pressed'),
    desc: document.querySelector('[data-tone-desc]').textContent,
  })`);
  wajib(`tone mapping ${id}`, info.pressed === 'true' && info.desc.length > 10, info.desc);
}
await shot('desktop-tone-pbr-neutral.png');

// Tiap style satu klik + screenshot.
const waktuStyle = {};
for (const id of ['katalog-putih', 'produk-premium', 'sore-hangat', 'blueprint', 'clay']) {
  const t0 = Date.now();
  await evalJs(`document.querySelector('[data-style-preset="${id}"]').click()`);
  let ok = false;
  for (let i = 0; i < 30; i++) {
    await sleep(100);
    ok = await evalJs(`document.querySelector('[data-style-preset="${id}"]')
      .getAttribute('aria-pressed') === 'true'
      && /Style/.test(document.querySelector('[data-status]').textContent)`);
    if (ok) break;
  }
  waktuStyle[id] = Date.now() - t0;
  wajib(`style ${id} aktif`, ok, `${waktuStyle[id]} ms`);
  await sleep(200);
  await shot(`desktop-style-${id}.png`);
}
cek('waktu-ganti-style-ms', waktuStyle);
const clayMode = await evalJs(
  `document.querySelector('[data-view-mode="clay"]').getAttribute('aria-pressed')`);
wajib('style clay mengikat mode clay', clayMode === 'true');

// Mode cepat matcap + xray + solo.
await evalJs(`document.querySelector('[data-view-mode="matcap"]').click()`);
await sleep(450);
await shot('desktop-mode-matcap.png');
wajib('mode matcap', await evalJs(
  `document.querySelector('[data-view-mode="matcap"]').getAttribute('aria-pressed') === 'true'`));
await evalJs(`document.querySelector('[data-view-mode="pbr"]').click()`);
await sleep(400);
await evalJs(`document.querySelector('[data-view-xray]').click()`);
await sleep(450);
await shot('desktop-mode-xray.png');
await evalJs(`document.querySelector('[data-view-xray]').click()`);
await sleep(400);
await evalJs(`document.querySelector('[data-view-solo]').click()`);
await sleep(450);
await shot('desktop-mode-solo.png');
const soloInfo = await evalJs(`({
  solo: document.querySelector('[data-view-solo]').checked,
  chip: document.querySelector('[data-chip-name]').textContent,
})`);
cek('solo', soloInfo);
wajib('solo aktif dengan objek terpilih', soloInfo.solo && soloInfo.chip.length > 0);
await evalJs(`document.querySelector('[data-view-solo]').click()`);
await sleep(400);

// Belajar cahaya: logam poles + slider 0 vs 1.
await evalJs(`document.querySelector('[data-tab="bahan"]').click()`);
await sleep(300);
const matInfo = await evalJs(`({
  kategori: document.querySelectorAll('.s3d-matcat').length,
  preset: document.querySelectorAll('[data-material-preset]').length,
  batik: Boolean(document.querySelector('[data-material-preset="kain-batik"]')),
})`);
cek('material-berkategori', matInfo);
wajib('material berkategori tampil', matInfo.kategori >= 6 && matInfo.preset >= 18 && matInfo.batik,
  JSON.stringify(matInfo));
await shot('desktop-bahan-berkategori.png');
await evalJs(`document.querySelector('[data-material-preset="logam-poles"]').click()`);
await sleep(650);
wajib('preset logam poles diterapkan', /Logam Poles/.test(await status()), await status());
await evalJs(`document.querySelector('[data-tab="cahaya"]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-style-preset="produk-premium"]').click()`);
await sleep(400);
await evalJs(`(() => {
  const s = document.querySelector('[data-ibl-compare]');
  s.value = '0';
  s.dispatchEvent(new Event('input', { bubbles: true }));
})()`);
await sleep(400);
await shot('desktop-belajar-tanpa-ibl.png');
await evalJs(`(() => {
  const s = document.querySelector('[data-ibl-compare]');
  s.value = '1';
  s.dispatchEvent(new Event('input', { bubbles: true }));
})()`);
await sleep(400);
await shot('desktop-belajar-dengan-ibl.png');
const belajar = await evalJs(
  `document.querySelector('[data-panel="cahaya"]').textContent.includes('pantulan ruangan')`);
wajib('penjelasan belajar cahaya ID tampil', belajar);

// Material prosedural batik + kayu jati (tekstur canvas).
await evalJs(`document.querySelector('[data-tab="bahan"]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-material-preset="kain-batik"]').click()`);
await sleep(650);
await shot('desktop-material-batik.png');
wajib('preset batik diterapkan', /Batik/.test(await status()), await status());

// HDR pengguna lewat input berkas (CDP setFileInputFiles).
await evalJs(`document.querySelector('[data-tab="cahaya"]').click()`);
await sleep(300);
await send('DOM.enable');
const docNode = await send('DOM.getDocument');
const inputNode = await send('DOM.querySelector', {
  nodeId: docNode.result.root.nodeId, selector: '[data-hdr-input]',
});
await send('DOM.setFileInputFiles', {
  nodeId: inputNode.result.nodeId, files: ['/tmp/langit-uji.hdr'],
});
await sleep(1500);
const hdrInfo = await evalJs(`({
  status: document.querySelector('[data-status]').textContent,
  note: document.querySelector('[data-hdr-note]').textContent,
  skybox: document.querySelector('[data-env-skybox]').checked,
})`);
cek('hdr-pengguna', hdrInfo);
wajib('HDR pengguna dipakai lokal', /langit-uji\.hdr/.test(hdrInfo.status) && hdrInfo.skybox,
  JSON.stringify(hdrInfo));
await shot('desktop-hdr-pengguna.png');

// Undo mengembalikan look sebelumnya (style/env ikut riwayat).
await evalJs(`document.querySelector('[data-undo]').click()`);
await sleep(650);
wajib('undo look bekerja', /Diurungkan/.test(await status()), await status());

// EN dwibahasa paket rasa.
await send('Page.navigate', { url: `${BASE}/en/tools/studio-3d/` });
for (let i = 0; i < 24; i++) {
  await sleep(400);
  if (/Coffee Stall/.test(await status().catch(() => ''))) break;
}
await evalJs(`document.querySelector('[data-tab="cahaya"]').click()`);
await sleep(400);
const en = await evalJs(`({
  tab: document.querySelector('[data-tab="cahaya"]').textContent.trim(),
  style: document.querySelector('[data-style-preset="katalog-putih"]').textContent.replace(/\\s+/g, ' '),
  env: document.querySelector('[data-env-preset="warung-sore"]').textContent.replace(/\\s+/g, ' '),
  belajar: document.querySelector('[data-panel="cahaya"]').textContent.includes('reflects emptiness'),
})`);
cek('en', en);
wajib('EN paket rasa dwibahasa',
  en.tab === 'Light' && /White Catalog/.test(en.style)
  && /Stall at Dusk/.test(en.env) && en.belajar, JSON.stringify(en));
await shot('desktop-en-cahaya.png');

// Mobile 390: bottom bar 7, sheet Cahaya, overflow, model terlihat.
await send('Emulation.setDeviceMetricsOverride',
  { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
for (let i = 0; i < 24; i++) {
  await sleep(400);
  if (/Warung Kopi/.test(await status().catch(() => ''))) break;
}
const mobile = await evalJs(`(() => {
  const c = document.querySelector('[data-canvas]').getBoundingClientRect();
  return {
    scrollW: document.documentElement.scrollWidth,
    innerW: innerWidth,
    bottom: document.querySelectorAll('[data-bottom-tab]').length,
    canvasH: Math.round(c.height),
    scrollY,
  };
})()`);
cek('mobile-awal', mobile);
wajib('mobile 390 tanpa overflow, bottom bar 7, model terlihat',
  mobile.scrollW <= mobile.innerW && mobile.bottom === 10
  && mobile.canvasH > 300 && mobile.scrollY === 0, JSON.stringify(mobile));
await shot('mobile-awal.png');
await evalJs(`document.querySelector('[data-bottom-tab="cahaya"]').click()`);
await sleep(400);
const sheet = await evalJs(`(() => {
  const insp = document.querySelector('[data-editor-region="inspector"]');
  const card = document.querySelector('[data-style-preset="sore-hangat"]')
    .getBoundingClientRect();
  return {
    open: insp.classList.contains('ed-sheet-open'),
    title: document.querySelector('[data-sheet-title]').textContent,
    cardH: Math.round(card.height),
    scrollW: document.documentElement.scrollWidth,
  };
})()`);
cek('mobile-sheet-cahaya', sheet);
wajib('sheet Cahaya mobile terbuka, kartu sentuh besar',
  sheet.open && sheet.title === 'Cahaya' && sheet.cardH >= 80 && sheet.scrollW <= 390,
  JSON.stringify(sheet));
await shot('mobile-sheet-cahaya.png');
await evalJs(`document.querySelector('[data-style-preset="sore-hangat"]').click()`);
await sleep(800);
wajib('style sore hangat dari sheet mobile', /Sore Hangat/.test(await status()), await status());
await evalJs(`document.querySelector('[data-sheet-close]').click()`);
await sleep(450);
await shot('mobile-style-sore-hangat.png');
const mobileAkhir = await evalJs(`({
  scrollW: document.documentElement.scrollWidth,
  status: document.querySelector('[data-status]').textContent,
})`);
wajib('mobile akhir tanpa overflow', mobileAkhir.scrollW <= 390, JSON.stringify(mobileAkhir));

console.log('console-errors', JSON.stringify(consoleErrors.slice(0, 8)));
wajib('tanpa error konsol', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
console.log(gagal.length ? `GAGAL ${gagal.length}: ${gagal.join('; ')}` : 'SEMUA OK');
ws.close(); proc.kill(); server.close();
process.exit(gagal.length ? 1 : 0);
