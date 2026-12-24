// Smoke CDP Studio 3D Advanced Fase 6: tab Periksa tampil (skor, vonis,
// metrik, temuan, rekomendasi), perbaikan nama duplikat + reduksi
// segitiga objek impor jalan dan bisa di-undo, laporan ekspor
// GLB/STL/render, EN, mobile 390 overflow + sheet Periksa, homepage
// nol chunk berat.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/studio-advanced/fase6');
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



const DL = join(process.env.HOME, 'workspace/design-screenshots/studio-advanced/fase6/unduhan');
mkdirSync(DL, { recursive: true });
for (const f of readdirSync(DL)) { try { unlinkSync(join(DL, f)); } catch { /* abaikan */ } }
await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DL });
await send('Emulation.setDeviceMetricsOverride',
  { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
await tungguStudio(/Warung Kopi/);
await evalJs(`document.querySelector('[data-onboard-skip]')?.click()`);
await sleep(400);

// Tab Periksa: skor, vonis, metrik, temuan, rekomendasi.
await evalJs(`document.querySelector('[data-tab="periksa"]').click()`);
await sleep(700);
const health = await evalJs(`(() => ({
  panel: !document.querySelector('[data-panel="periksa"]').hidden,
  score: Number(document.querySelector('[data-health-score]').textContent),
  grade: document.querySelector('[data-health-grade]').textContent,
  goal: document.querySelector('[data-health-goal]').textContent,
  verdicts: [...document.querySelectorAll('[data-verdict]')].map((v) =>
    v.dataset.verdict + ':' + v.dataset.ok),
  metrics: document.querySelectorAll('.s3d-metric').length,
  issues: document.querySelectorAll('.s3d-issue').length,
  recs: document.querySelectorAll('.s3d-rec').length,
  metricText: document.querySelector('[data-health-metrics]').textContent,
}))()`);
cek('periksa-warung', health);
wajib('analyzer tampil: skor 0-100, 4 vonis, 6 metrik, temuan, rekomendasi',
  health.panel && health.score > 0 && health.score <= 100
    && health.verdicts.length === 4 && health.metrics === 6
    && health.issues >= 1 && health.recs >= 3 && /Produk UMKM/.test(health.goal),
  JSON.stringify(health));
await shot('desktop-periksa-warung.png');

// Buat nama duplikat lewat inspector, lalu perbaiki satu ketuk + undo.
await evalJs(`document.querySelector('[data-tab="objek"]').click()`);
await sleep(350);
const namaAwal = await evalJs(`[...document.querySelectorAll('[data-tree-id]')]
  .slice(0, 2).map((b) => b.textContent.trim())`);
await evalJs(`document.querySelectorAll('[data-tree-id]')[1].click()`);
await sleep(350);
await evalJs(`document.querySelector('[data-tab="edit"]').click()`);
await sleep(300);
const namaPertama = await evalJs(`(() => {
  const items = [...document.querySelectorAll('[data-tree-id]')];
  return document.querySelector('[data-obj-name]').value;
})()`);
await evalJs(`document.querySelector('[data-tab="objek"]').click()`);
await sleep(300);
await evalJs(`document.querySelectorAll('[data-tree-id]')[0].click()`);
await sleep(350);
await evalJs(`document.querySelector('[data-tab="edit"]').click()`);
await sleep(300);
await evalJs(`(() => { const input = document.querySelector('[data-obj-name]');
  input.value = ${JSON.stringify('__NAMA__')};
  input.dispatchEvent(new Event('change', { bubbles: true })); })()`
  .replace('__NAMA__', namaPertama.replace(/"/g, '')));
await sleep(700);
await evalJs(`document.querySelector('[data-tab="periksa"]').click()`);
await sleep(700);
const dupInfo = await evalJs(`(() => {
  const card = document.querySelector('[data-fix-card="nama-duplikat"]');
  return { ada: Boolean(card), teks: card?.textContent.replace(/\\s+/g, ' ').trim() ?? '' };
})()`);
cek('fix-duplikat-pratinjau', dupInfo);
wajib('pratinjau perbaikan nama duplikat sebelum/sesudah angka',
  dupInfo.ada && /Sebelum/.test(dupInfo.teks) && /Sesudah/.test(dupInfo.teks)
    && /1 nama duplikat/.test(dupInfo.teks), JSON.stringify(dupInfo));
await shot('desktop-periksa-fix-duplikat.png');
await evalJs(`document.querySelector('[data-apply-fix="nama-duplikat"]').click()`);
await sleep(900);
const sesudahFix = await evalJs(`(() => ({
  status: document.querySelector('[data-status]').textContent,
  kartu: Boolean(document.querySelector('[data-fix-card="nama-duplikat"]')),
  undoAktif: !document.querySelector('[data-undo]').disabled,
}))()`);
wajib('perbaikan nama duplikat jalan, kartu hilang, undo tersedia',
  !sesudahFix.kartu && sesudahFix.undoAktif && /Nama duplikat diperbaiki/.test(sesudahFix.status),
  JSON.stringify(sesudahFix));
await evalJs(`document.querySelector('[data-undo]').click()`);
await sleep(900);
const sesudahUndo = await evalJs(`(() => ({
  status: document.querySelector('[data-status]').textContent,
  kartu: Boolean(document.querySelector('[data-fix-card="nama-duplikat"]')),
}))()`);
wajib('undo membatalkan perbaikan (duplikat kembali terdeteksi)',
  sesudahUndo.kartu && /Diurungkan/.test(sesudahUndo.status), JSON.stringify(sesudahUndo));
await evalJs(`document.querySelector('[data-redo]').click()`);
await sleep(900);

// Laporan ekspor GLB + STL + render PNG dari tab Render.
await evalJs(`document.querySelector('[data-tab="render"]').click()`);
await sleep(350);
await evalJs(`document.querySelector('[data-panel="render"] [data-export-glb]').click()`);
await sleep(1800);
let berkas = readdirSync(DL);
const laporanGlb = await evalJs(`(() => {
  const card = document.querySelector('[data-panel="render"] [data-export-report-card="glb"]');
  return { ada: Boolean(card), teks: card?.textContent.replace(/\\s+/g, ' ').trim() ?? '' };
})()`);
cek('laporan-glb', { berkas, ...laporanGlb });
wajib('GLB terunduh + laporan jujur (kamera/cahaya tidak ikut)',
  berkas.some((f) => f.endsWith('.glb')) && laporanGlb.ada
    && /Laporan ekspor/.test(laporanGlb.teks) && /kamera/i.test(laporanGlb.teks)
    && /direkomendasikan/.test(laporanGlb.teks), JSON.stringify(laporanGlb));
await shot('desktop-render-laporan-glb.png');
await evalJs(`document.querySelector('[data-panel="render"] [data-export-stl]').click()`);
await sleep(1500);
berkas = readdirSync(DL);
const laporanStl = await evalJs(`(() => {
  const card = document.querySelector('[data-panel="render"] [data-export-report-card="stl"]');
  return { ada: Boolean(card), teks: card?.textContent.replace(/\\s+/g, ' ').trim() ?? '' };
})()`);
wajib('STL terunduh + laporan tanpa warna, skala cm',
  berkas.some((f) => f.endsWith('.stl')) && laporanStl.ada
    && /Tanpa warna/.test(laporanStl.teks) && /1 satuan = 1 cm/.test(laporanStl.teks),
  JSON.stringify(laporanStl));
await evalJs(`document.querySelector('[data-panel="render"] [data-render-png]').click()`);
await sleep(2200);
berkas = readdirSync(DL);
const laporanPng = await evalJs(`(() => {
  const card = document.querySelector('[data-panel="render"] [data-export-report-card="render-png"]');
  return { ada: Boolean(card), teks: card?.textContent.replace(/\\s+/g, ' ').trim() ?? '' };
})()`);
wajib('render PNG terunduh + laporan gambar datar tanpa model 3D',
  berkas.some((f) => f.endsWith('.png')) && laporanPng.ada
    && /Tidak ada model 3D/.test(laporanPng.teks), JSON.stringify(laporanPng));

// Impor bola padat >20 rb segitiga: reduksi ditawarkan, jalan, undo.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) { blob.arrayBuffer().then((ab) => { this.result = ab; this.onloadend?.(); }); }
  readAsDataURL(blob) { blob.arrayBuffer().then((ab) => {
    this.result = 'data:application/octet-stream;base64,' + Buffer.from(ab).toString('base64');
    this.onloadend?.(); }); }
};
const THREE = await import('../node_modules/three/build/three.module.js');
const { GLTFExporter } = await import('../node_modules/three/examples/jsm/exporters/GLTFExporter.js');
const scene = new THREE.Scene();
const bola = new THREE.Mesh(new THREE.SphereGeometry(1, 220, 160),
  new THREE.MeshStandardMaterial({ color: 0x3b82f6 }));
bola.name = 'BolaPadat'; bola.position.y = 1; scene.add(bola);
const glbBuf = Buffer.from(await new GLTFExporter().parseAsync(scene, { binary: true }));
await evalJs(`(() => {
  const bin = atob('${glbBuf.toString('base64')}');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const file = new File([bytes], 'bola-padat.glb', { type: 'model/gltf-binary' });
  const dt = new DataTransfer(); dt.items.add(file);
  const input = document.getElementById('studio-3d-input');
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await sleep(3000);
await evalJs(`document.querySelector('[data-tab="periksa"]').click()`);
await sleep(900);
const reduksiInfo = await evalJs(`(() => {
  const card = document.querySelector('[data-fix-card="reduksi-segitiga"]');
  return { ada: Boolean(card), teks: card?.textContent.replace(/\\s+/g, ' ').trim() ?? '',
    status: document.querySelector('[data-status]').textContent };
})()`);
cek('fix-reduksi-pratinjau', reduksiInfo);
wajib('reduksi segitiga ditawarkan berpratinjau + peringatan UV hilang',
  reduksiInfo.ada && /segitiga/.test(reduksiInfo.teks) && /UV/.test(reduksiInfo.teks),
  JSON.stringify(reduksiInfo));
await shot('desktop-periksa-reduksi.png');
await evalJs(`document.querySelector('[data-apply-fix="reduksi-segitiga"]').click()`);
for (let i = 0; i < 20; i++) {
  await sleep(600);
  if (/Segitiga .* →/.test(await status().catch(() => ''))) break;
}
const reduksiHasil = await evalJs(`(() => ({
  status: document.querySelector('[data-status]').textContent,
  metrik: document.querySelector('[data-health-metrics]').textContent.replace(/\\s+/g, ' '),
}))()`);
cek('reduksi-hasil', reduksiHasil);
const angkaReduksi = reduksiHasil.status.match(/Segitiga ([\d.]+) → ([\d.]+)/);
wajib('reduksi segitiga jalan: sesudah lebih kecil dari sebelum',
  Boolean(angkaReduksi)
    && Number(angkaReduksi[2].replace(/\./g, '')) < Number(angkaReduksi[1].replace(/\./g, '')),
  JSON.stringify(reduksiHasil));
await shot('desktop-periksa-sesudah-reduksi.png');
await evalJs(`document.querySelector('[data-undo]').click()`);
for (let i = 0; i < 20; i++) {
  await sleep(600);
  if (/Diurungkan/.test(await status().catch(() => ''))) break;
}
await sleep(600);
const undoReduksi = await evalJs(`(() => ({
  kartu: Boolean(document.querySelector('[data-fix-card="reduksi-segitiga"]')),
  status: document.querySelector('[data-status]').textContent,
}))()`);
wajib('undo membatalkan reduksi (kartu kembali, segitiga utuh)',
  undoReduksi.kartu && /Diurungkan/.test(undoReduksi.status), JSON.stringify(undoReduksi));

// EN: tab Check + vonis Inggris.
await send('Page.navigate', { url: `${BASE}/en/tools/studio-3d/` });
await tungguStudio(/Coffee Stall|loaded/);
await evalJs(`document.querySelector('[data-onboard-skip]')?.click()`);
await sleep(400);
await evalJs(`document.querySelector('[data-tab="periksa"]').click()`);
await sleep(700);
const enInfo = await evalJs(`(() => ({
  tab: document.querySelector('[data-tab="periksa"]').textContent.trim(),
  score: Number(document.querySelector('[data-health-score]').textContent),
  verdict: document.querySelector('[data-verdict="ringan-hp"]').textContent.replace(/\\s+/g, ' ').trim(),
  fixes: document.querySelector('[data-panel="periksa"]').textContent.includes('One-tap fixes'),
}))()`);
cek('en-check', enInfo);
wajib('EN Check tab + skor + vonis Light for phones',
  enInfo.tab === 'Check' && enInfo.score > 0 && /Light for phones/.test(enInfo.verdict) && enInfo.fixes,
  JSON.stringify(enInfo));
await shot('desktop-en-check.png');

// Mobile 390: bottom bar 10, sheet Periksa, tanpa overflow, model terlihat.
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
await shot('mobile-awal.png');
await evalJs(`document.querySelector('[data-bottom-tab="periksa"]').click()`);
await sleep(800);
const mobPeriksa = await evalJs(`(() => ({
  sheet: document.querySelector('[data-editor-region="inspector"]').classList.contains('ed-sheet-open'),
  score: Number(document.querySelector('[data-health-score]').textContent),
  verdicts: document.querySelectorAll('[data-verdict]').length,
  scrollW: document.documentElement.scrollWidth,
  judul: document.querySelector('[data-sheet-title]').textContent,
}))()`);
cek('mobile-periksa', mobPeriksa);
wajib('sheet Periksa mobile: skor + vonis tampil, tanpa overflow',
  mobPeriksa.sheet && mobPeriksa.score > 0 && mobPeriksa.verdicts === 4
    && mobPeriksa.scrollW <= 390 && mobPeriksa.judul === 'Periksa',
  JSON.stringify(mobPeriksa));
await shot('mobile-sheet-periksa.png');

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
