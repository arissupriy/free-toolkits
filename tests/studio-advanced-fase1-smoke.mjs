// Smoke CDP Studio 3D Advanced Fase 1: tujuan menyaring template, 4 template
// parametrik dimuat, slider mengubah geometri (jumlah objek/segitiga),
// preset + override + acak seed + reset, EN, mobile 390 sheet + bottom bar,
// fullscreen berlabel, screenshot ke design-screenshots/studio-advanced/fase1/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/studio-advanced/fase1');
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
  { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
await sleep(4000);
const awal = await evalJs(`(() => {
  const c = document.querySelector('[data-canvas]').getBoundingClientRect();
  const fs = document.querySelector('[data-ed-fullscreen]');
  return {
    scrollY, status: document.querySelector('[data-status]').textContent,
    scene: document.querySelector('[data-scene-name]').textContent,
    tujuanAktif: document.querySelector('[data-goal][aria-pressed="true"]')?.dataset.goal,
    kartuTerlihat: [...document.querySelectorAll('[data-template-card]')]
      .filter((k) => !k.hidden).map((k) => k.dataset.templateCard),
    slider: document.querySelectorAll('[data-param-input]').length,
    persen: Math.round(c.width * c.height / (innerWidth * innerHeight) * 1000) / 10,
    fsLabel: fs.textContent.trim(),
    fsTerlihat: fs.getBoundingClientRect().bottom <= innerHeight,
  };
})()`);
cek('awal', awal);
wajib('awal warung kopi tanpa scroll', awal.scrollY === 0 && /Warung Kopi/.test(awal.scene));
wajib('tujuan awal produk-umkm menyaring galeri',
  awal.tujuanAktif === 'produk-umkm'
  && awal.kartuTerlihat.includes('warung-kopi')
  && awal.kartuTerlihat.includes('gerobak-bakso')
  && awal.kartuTerlihat.includes('produk-podium')
  && !awal.kartuTerlihat.includes('rumah-pekarangan'), awal.kartuTerlihat.join(','));
wajib('slider parameter warung tampil', awal.slider === 6, `${awal.slider}`);
wajib('canvas dominan + Layar penuh berlabel terlihat',
  awal.persen >= 40 && /Layar penuh/.test(awal.fsLabel) && awal.fsTerlihat, `${awal.persen}%`);
await shot('desktop-warung-kopi.png');

// Slider meja 3 -> 6 mengubah geometri (objek + segitiga bertambah).
const sebelumSlider = await meta();
await evalJs(`(() => {
  const input = document.querySelector('[data-param-input="meja"]');
  input.value = '6';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await sleep(900);
const sesudahSlider = await meta();
const override = await evalJs(`document.querySelector('[data-override-line]').textContent`);
cek('slider-meja', { sebelumSlider, sesudahSlider, override, status: await status() });
wajib('slider mengubah geometri', sebelumSlider !== sesudahSlider,
  `${sebelumSlider} -> ${sesudahSlider}`);
wajib('override dari preset ditampilkan', /diubah dari preset/.test(override), override);

// Preset + acak seed + reset.
await evalJs(`document.querySelector('[data-preset="modern"]').click()`);
await sleep(1000);
const presetInfo = await evalJs(`({
  override: document.querySelector('[data-override-line]').textContent,
  papan: document.querySelector('[data-param-input="papanNama"]').value,
})`);
cek('preset-modern', presetInfo);
wajib('preset modern bersih + papan berubah',
  /sama dengan preset/.test(presetInfo.override) && presetInfo.papan === 'KOPI SENJA');
await evalJs(`document.querySelector('[data-random-variant]').click()`);
await sleep(1000);
const acak = await evalJs(`({
  seed: document.querySelector('[data-seed-label]').textContent,
  status: document.querySelector('[data-status]').textContent,
})`);
cek('acak', acak);
wajib('acak varian ber-seed', /seed \d+/.test(acak.seed), acak.seed);
await evalJs(`document.querySelector('[data-reset-preset]').click()`);
await sleep(1000);
wajib('reset ke preset bersih',
  /sama dengan preset/.test(await evalJs(
    `document.querySelector('[data-override-line]').textContent`)));

// Tujuan ruang-rumah menyaring ke rumah; muat tiap template parametrik.
await evalJs(`document.querySelector('[data-goal="ruang-rumah"]').click()`);
await sleep(400);
const saring = await evalJs(`[...document.querySelectorAll('[data-template-card]')]
  .filter((k) => !k.hidden).map((k) => k.dataset.templateCard)`);
cek('saring-ruang-rumah', saring);
wajib('tujuan ruang-rumah menyaring galeri',
  saring.includes('rumah-pekarangan') && !saring.includes('gerobak-bakso'), saring.join(','));
await evalJs(`document.querySelector('[data-show-all-templates]').click()`);
await sleep(300);

const PARAM_COUNT = { 'warung-kopi': 6, 'gerobak-bakso': 7, 'produk-podium': 6, 'rumah-pekarangan': 8 };
for (const [id, count] of Object.entries(PARAM_COUNT)) {
  await evalJs(`document.querySelector('[data-template-card="${id}"]').click()`);
  await sleep(1000);
  const info = await evalJs(`({
    scene: document.querySelector('[data-scene-name]').textContent,
    slider: document.querySelectorAll('[data-param-input]').length,
    preset: document.querySelectorAll('[data-preset]').length,
    meta: document.querySelector('[data-scene-meta]').textContent,
    status: document.querySelector('[data-status]').textContent,
  })`);
  cek(`template-${id}`, info);
  wajib(`template ${id} dimuat berparameter`,
    info.slider === count && info.preset >= 3, JSON.stringify(info));
  await shot(`desktop-${id}.png`);
}

// Slider pertama tiap template digeser ke maks: geometri/status berubah.
await evalJs(`document.querySelector('[data-template-card="gerobak-bakso"]').click()`);
await sleep(900);
const gerobakSebelum = await meta();
await evalJs(`(() => {
  const input = document.querySelector('[data-param-input="bangku"]');
  input.value = input.max;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await sleep(900);
wajib('slider bangku gerobak mengubah geometri', gerobakSebelum !== await meta(),
  `${gerobakSebelum} -> ${await meta()}`);

// Template klasik tetap bisa dimuat tanpa parameter.
await evalJs(`document.querySelector('[data-template-card="meja-kursi"]').click()`);
await sleep(900);
const klasik = await evalJs(`({
  scene: document.querySelector('[data-scene-name]').textContent,
  kosongTerlihat: !document.querySelector('[data-param-empty]').hidden,
  meta: document.querySelector('[data-scene-meta]').textContent,
})`);
cek('klasik', klasik);
wajib('template klasik tidak regresi', /Meja/.test(klasik.scene) && klasik.kosongTerlihat);

// Fullscreen berlabel + screenshot.
await evalJs(`document.querySelector('[data-template-card="warung-kopi"]').click()`);
await sleep(900);
await evalJs(`document.querySelector('[data-ed-fullscreen]').click()`);
await sleep(1000);
const fsInfo = await evalJs(`(() => {
  const root = document.querySelector('[data-studio3d]');
  const c = document.querySelector('[data-canvas]').getBoundingClientRect();
  return {
    aktif: document.fullscreenElement === root || root.classList.contains('ed-expanded'),
    persen: Math.round(c.width * c.height / (innerWidth * innerHeight) * 1000) / 10,
    label: document.querySelector('[data-ed-fullscreen]').textContent.trim(),
  };
})()`);
cek('fullscreen', fsInfo);
wajib('fullscreen aktif canvas dominan', fsInfo.aktif && fsInfo.persen >= 55, `${fsInfo.persen}%`);
await shot('desktop-fullscreen.png');
await evalJs(`document.querySelector('[data-ed-fullscreen]').click()`);
await sleep(700);

// EN: tujuan + template + parameter dwibahasa.
await send('Page.navigate', { url: `${BASE}/en/tools/studio-3d/` });
for (let i = 0; i < 20; i++) {
  await sleep(700);
  const siap = await evalJs(`Boolean(document.querySelector('[data-goal="produk-umkm"]'))
    && /Coffee Stall/.test(document.querySelector('[data-status]')?.textContent ?? '')`);
  if (siap) break;
}
const en = await evalJs(`({
  scene: document.querySelector('[data-scene-name]').textContent,
  tujuan: document.querySelector('[data-goal="produk-umkm"]').textContent.trim(),
  kartu: document.querySelector('[data-template-card="gerobak-bakso"]').textContent.replace(/\\s+/g, ' ').trim(),
  param: document.querySelector('[data-param-row="lebar"] .s3d-param-head').textContent.replace(/\\s+/g, ' ').trim(),
  status: document.querySelector('[data-status]').textContent,
})`);
cek('en', en);
wajib('EN dwibahasa penuh',
  /Coffee Stall/.test(en.scene) && /SME Product/.test(en.tujuan)
  && /Meatball Street Cart/.test(en.kartu) && /Stall width/.test(en.param),
  JSON.stringify(en));
await shot('desktop-en.png');

// Mobile 390: bottom bar 6, sheet template, tanpa overflow, model terlihat.
await send('Emulation.setDeviceMetricsOverride',
  { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
for (let i = 0; i < 20; i++) {
  await sleep(700);
  const siap = await evalJs(`/Warung Kopi/.test(document.querySelector('[data-status]')?.textContent ?? '')`);
  if (siap) break;
}
const mobile = await evalJs(`(() => {
  const c = document.querySelector('[data-canvas]').getBoundingClientRect();
  return {
    scrollW: document.documentElement.scrollWidth,
    bottom: document.querySelectorAll('[data-bottom-tab]').length,
    canvasTop: Math.round(c.top), canvasH: Math.round(c.height),
    fsLabel: document.querySelector('[data-ed-fullscreen]').textContent.trim(),
  };
})()`);
cek('mobile-awal', mobile);
wajib('mobile tanpa overflow + bottom bar 6',
  mobile.scrollW <= 390 && mobile.bottom === 10, JSON.stringify(mobile));
wajib('mobile model terlihat tanpa scroll', mobile.canvasTop < 844 && mobile.canvasH > 250);
await shot('mobile-awal.png');
await evalJs(`document.querySelector('[data-bottom-tab="template"]').click()`);
await sleep(1800);
const sheet = await evalJs(`(() => {
  const insp = document.querySelector('[data-editor-region="inspector"]');
  const r = insp.getBoundingClientRect();
  const slider = document.querySelector('[data-param-input="lebar"]');
  return {
    terbuka: insp.classList.contains('ed-sheet-open'),
    sheetTop: Math.round(r.top), sheetBottom: Math.round(r.bottom),
    sliderH: slider ? Math.round(slider.getBoundingClientRect().height) : 0,
    scrollW: document.documentElement.scrollWidth,
  };
})()`);
cek('mobile-sheet', sheet);
wajib('sheet template mobile terbuka di atas bottom bar',
  sheet.terbuka && sheet.sheetBottom <= 844 && sheet.scrollW <= 390, JSON.stringify(sheet));
wajib('slider jempol >=44px', sheet.sliderH >= 44, `${sheet.sliderH}px`);
await shot('mobile-template-sheet.png');
// Geser slider di mobile mengubah geometri.
const mobileSebelum = await meta();
await evalJs(`(() => {
  const input = document.querySelector('[data-param-input="kursi"]');
  input.value = '12';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await sleep(900);
wajib('slider mobile mengubah geometri', mobileSebelum !== await meta(),
  `${mobileSebelum} -> ${await meta()}`);

cek('console-errors', consoleErrors);
wajib('console error 0', consoleErrors.length === 0, consoleErrors.join(' | '));

ws.close();
proc.kill();
server.close();
console.log(gagal.length ? `GAGAL ${gagal.length}: ${gagal.join('; ')}` : 'SEMUA LULUS');
process.exit(gagal.length ? 1 : 0);
