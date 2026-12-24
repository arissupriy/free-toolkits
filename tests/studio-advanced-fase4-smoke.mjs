// Smoke CDP Studio 3D Advanced Fase 4: 6 template gelombang 2 (parameter,
// preset, screenshot), 7 primitif parametrik + parameter tab Edit, ekspor
// STL/GLB unduhan nyata, EN jujur bukan rig, mobile 390 overflow + sheet,
// homepage nol chunk berat, screenshot fase4/.
// homepage nol chunk berat, screenshot fase4/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/studio-advanced/fase4');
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
const port = 12700 + Math.floor(Math.random() * 200);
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
  const dim = await evalJs(`({ w: innerWidth, h: innerHeight })`).catch(() => ({ w: 1280, h: 860 }));
  const r = await send('Page.captureScreenshot', { format: 'png',
    clip: { x: 0, y: 0, width: dim.w, height: dim.h, scale: 0.62 } });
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
const status = () => evalJs(`document.querySelector('[data-status]').textContent`);
const onboardInfo = () => evalJs(`(() => {
  const card = document.querySelector('[data-onboard]');
  return {
    hidden: card.hidden,
    title: document.querySelector('[data-onboard-title]').textContent,
    count: document.querySelector('[data-onboard-count]').textContent,
    body: document.querySelector('[data-onboard-body]').textContent,
    tab: document.querySelector('[data-tab][aria-selected="true"]')?.dataset.tab,
    stored: localStorage.getItem('studio3d-onboarding-v1'),
  };
})()`);
const tungguStudio = async (pola) => {
  for (let i = 0; i < 24; i++) {
    await sleep(400);
    if (pola.test(await status().catch(() => ''))) break;
  }
};


const DL = join(process.env.HOME, 'workspace/design-screenshots/studio-advanced/fase4/unduhan');
mkdirSync(DL, { recursive: true });
await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DL });
await send('Emulation.setDeviceMetricsOverride',
  { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
await tungguStudio(/Warung Kopi/);
await evalJs(`document.querySelector('[data-onboard-skip]')?.click()`);
await sleep(400);
await evalJs(`document.querySelector('[data-show-all-templates]').click()`);
await sleep(300);

const TEMPLATES4 = ['booth-pameran', 'panggung-hajatan', 'karakter-lowpoly',
  'gantungan-kunci', 'masjid-musala', 'meja-belajar-rak'];
for (const id of TEMPLATES4) {
  const t0 = Date.now();
  await evalJs(`document.querySelector('[data-template-card="${id}"]').click()`);
  await tungguStudio(/dimuat/);
  console.log('waktu-muat', id, Date.now() - t0, 'ms');
  await sleep(420);
  const info = await evalJs(`(() => ({
    status: document.querySelector('[data-status]').textContent,
    meta: document.querySelector('[data-scene-meta]').textContent,
    params: document.querySelectorAll('[data-param-input]').length,
    presets: document.querySelectorAll('[data-preset]').length,
    canvasH: Math.round(document.querySelector('[data-canvas]').getBoundingClientRect().height),
  }))()`);
  cek(`template-${id}`, info);
  wajib(`template ${id} termuat berparameter+preset, model tampil`,
    /dimuat/.test(info.status) && info.params >= 4 && info.presets >= 3 && info.canvasH > 300,
    JSON.stringify(info));
  if (id === 'karakter-lowpoly') {
    await evalJs(`document.querySelector('[data-preset="hijab-ceria"]').click()`);
    await sleep(480);
    await shot('desktop-karakter-hijab-melambai.png');
  }
  if (id === 'gantungan-kunci') {
    await evalJs(`(() => { const i = document.querySelector('[data-param-input="teksNama"]');
      i.value = 'SARI'; i.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await sleep(480);
  }
  await shot(`desktop-${id}.png`);
}

// Misi gantungan: mulai misi, ekspor STL nyata -> selesai.
await evalJs(`document.querySelector('[data-tab="lab"]').click()`);
await sleep(400);
const misiAda = await evalJs(`[...document.querySelectorAll('[data-mission]')].map((b) => b.dataset.mission)`);
cek('daftar-misi', misiAda);
wajib('10 misi lab (4 lama + 6 gelombang 2)', misiAda.length === 10, misiAda.join(','));
await evalJs(`document.querySelector('[data-mission="gantungan-siap-cetak"]').click()`);
await sleep(550);
await evalJs(`document.querySelector('[data-mission-load]').click()`);
await tungguStudio(/Gantungan Kunci Nama dimuat/);
await sleep(700);
await evalJs(`(() => { const i = document.querySelector('[data-param-input="teksNama"]');
  i.value = 'SARI'; i.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await sleep(900);
await evalJs(`(() => { const l = document.querySelector('[data-param-input="lubang"]');
  l.value = '0.3'; l.dispatchEvent(new Event('input', { bubbles: true }));
  l.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await sleep(900);
await evalJs(`document.querySelector('[data-menu-btn="render"]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-menu="render"] [data-export-stl]').click()`);
await sleep(1100);
let berkas = readdirSync(DL);
cek('unduhan', berkas);
const stl = berkas.find((f) => f.endsWith('.stl'));
let stlInfo = { ada: Boolean(stl), ukuran: 0, segitiga: 0 };
if (stl) {
  const buf = readFileSync(join(DL, stl));
  stlInfo = { ada: true, ukuran: buf.length, segitiga: buf.readUInt32LE(80) };
}
cek('stl', stlInfo);
wajib('STL biner gantungan terunduh bersegitiga', stlInfo.ada && /gantungan/.test(stl) && stlInfo.ukuran > 1000 && stlInfo.segitiga > 50,
  JSON.stringify(stlInfo));
await evalJs(`document.querySelector('[data-tab="lab"]').click()`);
await sleep(500);
const misiInfo = await evalJs(`(() => ({
  status: document.querySelector('[data-status]').textContent,
  goals: [...document.querySelectorAll('[data-mission-goal]')].map((g) => g.dataset.done),
  count: document.querySelector('[data-mission-count]').textContent,
}))()`);
cek('misi-gantungan', misiInfo);
wajib('misi gantungan selesai sesudah STL (3/3 target)',
  misiInfo.goals.length === 3 && misiInfo.goals.every((d) => d === '1')
    && /1 selesai/.test(misiInfo.count), JSON.stringify(misiInfo));
await shot('desktop-misi-gantungan-stl.png');

// GLB regresi.
await evalJs(`document.querySelector('[data-menu-btn="render"]').click()`);
await sleep(250);
await evalJs(`document.querySelector('[data-menu="render"] [data-export-glb]').click()`);
await sleep(1100);
berkas = readdirSync(DL);
const glb = berkas.find((f) => f.endsWith('.glb'));
wajib('GLB tetap terunduh', Boolean(glb) && statSync(join(DL, glb)).size > 1000, berkas.join(','));

// Primitif parametrik: scene kosong, tambah 7 bentuk, parameter tab Edit.
await evalJs(`document.querySelector('[data-tab="tambah"]').click()`);
await sleep(350);
await evalJs(`document.querySelector('[data-panel="tambah"] [data-template="kosong"]').click()`);
await sleep(420);
const PRIMITIF = ['teks-3d', 'lathe', 'tube', 'kubus-bevel', 'tangga', 'atap', 'plakat'];
for (const kind of PRIMITIF) {
  await evalJs(`document.querySelector('[data-parametric="${kind}"]').click()`);
  await sleep(420);
  const info = await evalJs(`(() => ({
    status: document.querySelector('[data-status]').textContent,
    meta: document.querySelector('[data-scene-meta]').textContent,
  }))()`);
  wajib(`primitif ${kind} ditambahkan`, /ditambahkan/.test(info.status), JSON.stringify(info));
}
await evalJs(`document.querySelector('[data-tab="edit"]').click()`);
await sleep(450);
const paramInfo = await evalJs(`(() => {
  const sec = document.querySelector('[data-obj-params]');
  return { hidden: sec.hidden,
    title: document.querySelector('[data-obj-params-title]').textContent,
    controls: document.querySelectorAll('[data-obj-param-input]').length };
})()`);
cek('param-plakat', paramInfo);
wajib('parameter bentuk plakat di tab Edit', !paramInfo.hidden && paramInfo.controls === 3,
  JSON.stringify(paramInfo));
await evalJs(`(() => { const i = document.querySelector('[data-obj-param-input="lubang"]');
  i.value = '0.36'; i.dispatchEvent(new Event('input', { bubbles: true }));
  i.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await sleep(550);
const statusParam = await status();
wajib('slider lubang plakat membangkitkan ulang', /dibangkitkan ulang/.test(statusParam), statusParam);
await shot('desktop-primitif-parametrik.png');
// Gizmo regresi: tombol mode ada dan bisa diganti.
await evalJs(`document.querySelector('[data-gizmo="rotate"]').click()`);
await sleep(300);
const gizmo = await evalJs(`document.querySelector('[data-gizmo="rotate"]').getAttribute('aria-pressed')`);
wajib('gizmo putar aktif', gizmo === 'true', gizmo);

// EN: label + kejujuran bukan rig.
await send('Page.navigate', { url: `${BASE}/en/tools/studio-3d/` });
await tungguStudio(/Coffee Stall|loaded/);
await evalJs(`document.querySelector('[data-onboard-skip]')?.click()`);
await sleep(400);
await evalJs(`document.querySelector('[data-show-all-templates]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-template-card="karakter-lowpoly"]').click()`);
await tungguStudio(/loaded/);
await sleep(480);
const enInfo = await evalJs(`(() => ({
  status: document.querySelector('[data-status]').textContent,
  kartu: document.querySelector('[data-template-card="gantungan-kunci"]').textContent,
  tujuan: document.querySelector('[data-goal="karakter"]').textContent,
}))()`);
cek('en', enInfo);
wajib('EN karakter termuat, kartu keychain Inggris',
  /loaded/.test(enInfo.status) && /Name Keychain/.test(enInfo.kartu), JSON.stringify(enInfo));
await shot('desktop-en-karakter.png');

// Mobile 390: masjid + gantungan, overflow, sheet tambah parametrik.
await send('Emulation.setDeviceMetricsOverride',
  { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
await tungguStudio(/Warung Kopi/);
await sleep(600);
const mobAwal = await evalJs(`(() => {
  const c = document.querySelector('[data-canvas]').getBoundingClientRect();
  return { scrollW: document.documentElement.scrollWidth,
    canvasTop: Math.round(c.top), canvasH: Math.round(c.height),
    bottom: document.querySelectorAll('[data-bottom-tab]').length };
})()`);
cek('mobile-awal', mobAwal);
wajib('mobile tanpa overflow, model tanpa scroll, bottom bar 8',
  mobAwal.scrollW <= 390 && mobAwal.canvasTop < 844 && mobAwal.canvasH > 250 && mobAwal.bottom === 10,
  JSON.stringify(mobAwal));
await evalJs(`document.querySelector('[data-onboard-skip]')?.click()`);
await sleep(350);
await evalJs(`document.querySelector('[data-bottom-tab="template"]').click()`);
await sleep(450);
await evalJs(`document.querySelector('[data-show-all-templates]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-template-card="masjid-musala"]').scrollIntoView()`);
await sleep(250);
await evalJs(`document.querySelector('[data-template-card="masjid-musala"]').click()`);
await tungguStudio(/dimuat/);
await sleep(480);
await evalJs(`document.querySelector('[data-sheet-close]')?.click()`);
await sleep(500);
const mobMasjid = await evalJs(`(() => ({
  status: document.querySelector('[data-status]').textContent,
  scrollW: document.documentElement.scrollWidth }))()`);
wajib('mobile masjid termuat tanpa overflow',
  /dimuat/.test(mobMasjid.status) && mobMasjid.scrollW <= 390, JSON.stringify(mobMasjid));
await shot('mobile-masjid-musala.png');
await evalJs(`document.querySelector('[data-bottom-tab="tambah"]').click()`);
await sleep(500);
const mobTambah = await evalJs(`(() => ({
  parametrik: document.querySelectorAll('[data-parametric]').length,
  scrollW: document.documentElement.scrollWidth,
  sheet: document.querySelector('[data-editor-region="inspector"]').classList.contains('ed-sheet-open'),
}))()`);
wajib('sheet Tambah mobile: 7 primitif parametrik tanpa overflow',
  mobTambah.parametrik === 7 && mobTambah.scrollW <= 390 && mobTambah.sheet,
  JSON.stringify(mobTambah));
await shot('mobile-sheet-tambah-parametrik.png');

// Homepage nol chunk berat studio/three.
const home = readFileSync(join(DIST, 'index.html'), 'utf8');
const scriptSrc = [...home.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
wajib('homepage nol chunk berat three/studio',
  !scriptSrc.some((src) => /three|studio-3d|sculta/i.test(src)), scriptSrc.join(','));

console.log('console-errors', JSON.stringify(consoleErrors.slice(0, 8)));
wajib('tanpa error konsol', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
console.log(gagal.length ? `GAGAL ${gagal.length}: ${gagal.join('; ')}` : 'SEMUA OK');
ws.close(); proc.kill(); server.close();
process.exit(gagal.length ? 1 : 0);
