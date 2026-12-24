// Smoke CDP Studio 3D Advanced Fase 5: preset gerak jalan, putar/scrub,
// ekspor GLB beranimasi terbaca balik (JSON chunk animations), WebM
// terunduh (magic EBML), clip impor GLB dipertahankan/dimainkan, EN,
// mobile 390 overflow + sheet Gerak, homepage nol chunk berat.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/studio-advanced/fase5');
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


const DL = join(process.env.HOME, 'workspace/design-screenshots/studio-advanced/fase5/unduhan');
mkdirSync(DL, { recursive: true });
for (const f of readdirSync(DL)) { try { unlinkSync(join(DL, f)); } catch { /* abaikan */ } }
await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DL });
await send('Emulation.setDeviceMetricsOverride',
  { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
await tungguStudio(/Warung Kopi/);
await evalJs(`document.querySelector('[data-onboard-skip]')?.click()`);
await sleep(400);

// Tab Gerak + preset warung buka-tutup pada template awal.
await evalJs(`document.querySelector('[data-tab="gerak"]').click()`);
await sleep(350);
const presetInfo = await evalJs(`(() => ({
  preset: document.querySelectorAll('[data-motion-preset]').length,
  panel: !document.querySelector('[data-panel="gerak"]').hidden,
}))()`);
wajib('tab Gerak: 7 preset satu ketuk', presetInfo.preset === 7 && presetInfo.panel,
  JSON.stringify(presetInfo));
await evalJs(`document.querySelector('[data-motion-preset="warung-buka"]').click()`);
await sleep(900);
const warungInfo = await evalJs(`(() => ({
  status: document.querySelector('[data-status]').textContent,
  kartu: document.querySelectorAll('[data-motion-card]').length,
  bar: !document.querySelector('[data-motionbar]').hidden,
  pemicu: document.querySelector('[data-motion-card] [data-motion-field="trigger"]')?.value,
}))()`);
cek('warung-buka', warungInfo);
wajib('preset warung membuat state ketuk terlihat + bilah gerak',
  warungInfo.kartu >= 1 && warungInfo.bar && warungInfo.pemicu === 'ketuk',
  JSON.stringify(warungInfo));
await shot('desktop-gerak-warung-panel.png');

// Putar + scrub: waktu maju, lalu scrub ke akhir.
await evalJs(`document.querySelector('[data-motion-preset="turntable"]').click()`);
await sleep(900);
await evalJs(`document.querySelector('[data-motion-play]').click()`);
// Headless swiftshader lambat: tunggu garis waktu benar-benar melewati 0,3.
for (let i = 0; i < 16; i++) {
  await sleep(500);
  const v = await evalJs(`Number(document.querySelector('[data-motion-scrub]').value)`);
  if (v > 0.35) break;
}
const putarInfo = await evalJs(`(() => ({
  label: document.querySelector('[data-motion-time]').textContent,
  scrub: Number(document.querySelector('[data-motion-scrub]').value),
  pressed: document.querySelector('[data-motion-play]').getAttribute('aria-pressed'),
}))()`);
cek('putar', putarInfo);
wajib('putar gerak: garis waktu maju', putarInfo.scrub > 0.3 && putarInfo.pressed === 'true',
  JSON.stringify(putarInfo));
await shot('desktop-gerak-putar-turntable.png');
await evalJs(`(() => { const s = document.querySelector('[data-motion-scrub]');
  s.value = s.max; s.dispatchEvent(new Event('input', { bubbles: true })); })()`);
await sleep(400);
const scrubInfo = await evalJs(`(() => ({
  label: document.querySelector('[data-motion-time]').textContent,
  scrub: Number(document.querySelector('[data-motion-scrub]').value),
  max: Number(document.querySelector('[data-motion-scrub]').max),
}))()`);
wajib('scrub ke akhir garis waktu', Math.abs(scrubInfo.scrub - scrubInfo.max) < 0.05,
  JSON.stringify(scrubInfo));
await evalJs(`document.querySelector('[data-motion-play]').click()`); // jeda
await sleep(300);

// Ekspor GLB beranimasi: unduhan nyata + animations terbaca balik.
await evalJs(`document.querySelector('[data-panel="gerak"] [data-export-glb-anim]').click()`);
await sleep(1600);
let berkas = readdirSync(DL);
const glbAnim = berkas.find((f) => f.endsWith('.glb'));
let glbInfo = { ada: Boolean(glbAnim) };
if (glbAnim) {
  const buf = readFileSync(join(DL, glbAnim));
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  glbInfo = { ada: true, ukuran: buf.length, magic: buf.subarray(0, 4).toString('utf8'),
    animasi: (json.animations ?? []).length,
    channel: json.animations?.[0]?.channels?.length ?? 0,
    nama: json.animations?.[0]?.name };
}
cek('glb-animasi', glbInfo);
wajib('GLB beranimasi terunduh, track terbaca balik',
  glbInfo.ada && glbInfo.magic === 'glTF' && glbInfo.animasi >= 1 && glbInfo.channel >= 3,
  JSON.stringify(glbInfo));

// Rekam WebM lokal (durasi garis waktu 6 dtk turntable).
const tWebm = Date.now();
await evalJs(`document.querySelector('[data-panel="gerak"] [data-record-webm]').click()`);
for (let i = 0; i < 30; i++) {
  await sleep(600);
  if (/Video WebM diunduh/.test(await status().catch(() => ''))) break;
}
berkas = readdirSync(DL);
const webm = berkas.find((f) => f.endsWith('.webm'));
let webmInfo = { ada: Boolean(webm), ms: Date.now() - tWebm, status: await status() };
if (webm) {
  const buf = readFileSync(join(DL, webm));
  webmInfo = { ...webmInfo, ukuran: buf.length,
    magic: [...buf.subarray(0, 4)].map((b) => b.toString(16).padStart(2, '0')).join(' ') };
}
cek('webm', webmInfo);
wajib('WebM terunduh magic EBML', webmInfo.ada && webmInfo.magic === '1a 45 df a3'
  && webmInfo.ukuran > 5000 && /Video WebM diunduh/.test(webmInfo.status),
  JSON.stringify(webmInfo));

// Pintu membuka di rumah + ledakan produk + pose karakter + kamera orbit.
await evalJs(`document.querySelector('[data-tab="template"]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-show-all-templates]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-template-card="rumah-pekarangan"]').click()`);
await tungguStudio(/dimuat/);
await sleep(600);
await evalJs(`document.querySelector('[data-tab="objek"]').click()`);
await sleep(350);
await evalJs(`[...document.querySelectorAll('[data-tree-id]')]
  .find((b) => b.textContent.includes('Pintu') && !b.textContent.includes('Gagang'))?.click()`);
await sleep(350);
await evalJs(`document.querySelector('[data-tab="gerak"]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-motion-preset="pintu"]').click()`);
await sleep(900);
const pintuInfo = await evalJs(`(() => ({
  status: document.querySelector('[data-status]').textContent,
  kartu: document.querySelectorAll('[data-motion-card]').length,
}))()`);
wajib('preset pintu membuka (engsel) jadi state', pintuInfo.kartu >= 1 && /Pintu membuka/.test(pintuInfo.status),
  JSON.stringify(pintuInfo));
await evalJs(`document.querySelector('[data-motion-play]').click()`);
await sleep(700);
await shot('desktop-gerak-pintu.png');
await evalJs(`document.querySelector('[data-motion-play]').click()`);

await evalJs(`document.querySelector('[data-tab="template"]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-template-card="produk-podium"]').click()`);
await tungguStudio(/dimuat/);
await sleep(600);
await evalJs(`document.querySelector('[data-tab="gerak"]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-motion-preset="ledakan"]').click()`);
await sleep(900);
const ledakInfo = await evalJs(`document.querySelectorAll('[data-motion-card]').length`);
wajib('preset ledakan komponen banyak state', ledakInfo >= 3, String(ledakInfo));
await evalJs(`document.querySelector('[data-motion-preset="kamera-orbit"]').click()`);
await sleep(900);
await evalJs(`document.querySelector('[data-motion-play]').click()`);
await sleep(900);
await shot('desktop-gerak-ledakan-orbit.png');
await evalJs(`document.querySelector('[data-motion-play]').click()`);

await evalJs(`document.querySelector('[data-tab="template"]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-template-card="karakter-lowpoly"]').click()`);
await tungguStudio(/dimuat/);
await sleep(600);
await evalJs(`document.querySelector('[data-tab="gerak"]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-motion-preset="pose-melambai"]').click()`);
await sleep(900);
const poseInfo = await evalJs(`(() => ({
  kartu: document.querySelectorAll('[data-motion-card]').length,
  status: document.querySelector('[data-status]').textContent,
}))()`);
wajib('preset pose melambai lengan karakter', poseInfo.kartu >= 1 && /Pose melambai/.test(poseInfo.status),
  JSON.stringify(poseInfo));
await evalJs(`document.querySelector('[data-motion-play]').click()`);
await sleep(800);
await shot('desktop-gerak-pose-melambai.png');
await evalJs(`document.querySelector('[data-motion-play]').click()`);

// Impor GLB beranimasi: clip dipertahankan + terpilih dimainkan.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) { blob.arrayBuffer().then((ab) => { this.result = ab; this.onloadend?.(); }); }
  readAsDataURL(blob) { blob.arrayBuffer().then((ab) => {
    this.result = 'data:application/octet-stream;base64,' + Buffer.from(ab).toString('base64');
    this.onloadend?.(); }); }
};
const THREE = await import('../node_modules/three/build/three.module.js');
const { GLTFExporter } = await import('../node_modules/three/examples/jsm/exporters/GLTFExporter.js');
const scene = new THREE.Scene();
const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: 0x22c55e }));
mesh.name = 'KotakImpor'; mesh.position.y = 0.5; scene.add(mesh);
const clip = new THREE.AnimationClip('Lompat', 1.2, [
  new THREE.VectorKeyframeTrack('KotakImpor.position', [0, 0.6, 1.2],
    [0, 0.5, 0, 0, 1.4, 0, 0, 0.5, 0]),
]);
const glbBuf = Buffer.from(await new GLTFExporter().parseAsync(scene,
  { binary: true, animations: [clip] }));
await evalJs(`(() => {
  const bin = atob('${glbBuf.toString('base64')}');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const file = new File([bytes], 'kotak-lompat.glb', { type: 'model/gltf-binary' });
  const dt = new DataTransfer(); dt.items.add(file);
  const input = document.getElementById('studio-3d-input');
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await sleep(2200);
const imporInfo = await evalJs(`(() => ({
  status: document.querySelector('[data-status]').textContent,
  clipSection: !document.querySelector('[data-clip-section]').hidden,
  clipValue: document.querySelector('[data-clip-select]')?.value,
}))()`);
cek('impor-clip', imporInfo);
wajib('clip impor dipertahankan, terpilih, dimainkan',
  imporInfo.clipSection && imporInfo.clipValue === 'Lompat' && /clip animasi/.test(imporInfo.status),
  JSON.stringify(imporInfo));
await shot('desktop-gerak-clip-impor.png');

// EN: tab Motion + preset Inggris.
await send('Page.navigate', { url: `${BASE}/en/tools/studio-3d/` });
await tungguStudio(/Coffee Stall|loaded/);
await evalJs(`document.querySelector('[data-onboard-skip]')?.click()`);
await sleep(400);
await evalJs(`document.querySelector('[data-tab="gerak"]').click()`);
await sleep(350);
const enInfo = await evalJs(`(() => ({
  tab: document.querySelector('[data-tab="gerak"]').textContent.trim(),
  preset: document.querySelector('[data-motion-preset="turntable"]').textContent.trim(),
  panel: document.querySelector('[data-panel="gerak"]').textContent.includes('whole-object'),
}))()`);
cek('en-gerak', enInfo);
wajib('EN Motion tab + preset + batas jujur', enInfo.tab === 'Motion'
  && /Spin product/.test(enInfo.preset) && enInfo.panel, JSON.stringify(enInfo));
await shot('desktop-en-motion.png');

// Mobile 390: bottom bar 10, sheet Gerak, bilah gerak dalam lebar.
await send('Emulation.setDeviceMetricsOverride',
  { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
await tungguStudio(/Warung Kopi/);
await sleep(600);
await evalJs(`document.querySelector('[data-onboard-skip]')?.click()`);
await sleep(350);
const mobAwal = await evalJs(`(() => {
  const c = document.querySelector('[data-canvas]').getBoundingClientRect();
  return { scrollW: document.documentElement.scrollWidth,
    canvasTop: Math.round(c.top), canvasH: Math.round(c.height),
    bottom: document.querySelectorAll('[data-bottom-tab]').length };
})()`);
cek('mobile-awal', mobAwal);
wajib('mobile tanpa overflow, model tanpa scroll, bottom bar 10',
  mobAwal.scrollW <= 390 && mobAwal.canvasTop < 844 && mobAwal.canvasH > 250 && mobAwal.bottom === 10,
  JSON.stringify(mobAwal));
await evalJs(`document.querySelector('[data-bottom-tab="gerak"]').click()`);
await sleep(500);
await evalJs(`document.querySelector('[data-motion-preset="warung-buka"]').click()`);
await sleep(1000);
const mobGerak = await evalJs(`(() => {
  const bar = document.querySelector('[data-motionbar]').getBoundingClientRect();
  return { kartu: document.querySelectorAll('[data-motion-card]').length,
    sheet: document.querySelector('[data-editor-region="inspector"]').classList.contains('ed-sheet-open'),
    barKiri: Math.round(bar.left), barKanan: Math.round(bar.right),
    scrollW: document.documentElement.scrollWidth };
})()`);
cek('mobile-gerak', mobGerak);
wajib('sheet Gerak mobile: state jadi, bilah dalam 390px, tanpa overflow',
  mobGerak.kartu >= 1 && mobGerak.sheet && mobGerak.barKiri >= 0
    && mobGerak.barKanan <= 390 && mobGerak.scrollW <= 390,
  JSON.stringify(mobGerak));
await shot('mobile-sheet-gerak.png');
await evalJs(`document.querySelector('[data-sheet-close]')?.click()`);
await sleep(450);
await evalJs(`document.querySelector('[data-motion-play]').click()`);
await sleep(800);
await shot('mobile-gerak-putar.png');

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
