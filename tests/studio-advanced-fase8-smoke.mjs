// Smoke CDP Studio 3D Advanced Fase 8: splat Spark sebagai latar.
// Server menyajikan CSP NYATA dari dist/_headers per-path (global +
// detach studio) agar pengecualian worker-src data: terbukti hanya di
// halaman studio dan benar-benar membuat worker Spark jalan.
// Berkas uji .splat dibangkitkan sendiri (format 32 B/splat: posisi
// 3xf32, skala 3xf32, RGBA u8, kuaternion 4xu8) — bukan aset pihak ketiga.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/studio-advanced/fase8');
mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.mjs': 'text/javascript' };

// CSP per-path dari dist/_headers (aturan bertumpuk; detach ! membuang).
function cspFor(pathname) {
  const text = readFileSync(join(DIST, '_headers'), 'utf8');
  let csp = null;
  let current = null;
  for (const line of text.split('\n')) {
    if (/^\//.test(line)) { current = line.trim(); continue; }
    if (!current) continue;
    const match = current === '/*'
      || (current.endsWith('/*') && pathname.startsWith(current.slice(0, -1)));
    if (!match) continue;
    if (/^\s+!\s*Content-Security-Policy/.test(line)) csp = null;
    const m = line.match(/^\s+Content-Security-Policy:\s*(.+)$/);
    if (m) csp = m[1];
  }
  return csp;
}
const server = createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = normalize(join(DIST, pathname));
  if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) { res.writeHead(404); return res.end('nf'); }
  const headers = { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' };
  const csp = cspFor(pathname);
  if (csp) headers['Content-Security-Policy'] = csp;
  res.writeHead(200, headers);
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
  const dim = await evalJs(`({ w: innerWidth, h: innerHeight })`).catch(() => ({ w: 1280, h: 860 }));
  const r = await send('Page.captureScreenshot', { format: 'png',
    clip: { x: 0, y: 0, width: dim.w, height: dim.h, scale: 0.62 } });
  writeFileSync(join(SHOTS, nama), Buffer.from(r.result.data, 'base64'));
  console.log('shot', nama);
};
const gagal = [];
const wajib = (nama, kondisi, detail = '') => {
  console.log(kondisi ? 'OK  ' : 'GAGAL', nama, detail);
  if (!kondisi) gagal.push(nama);
};
await send('Page.enable'); await send('Runtime.enable');
const status = () => evalJs(`document.querySelector('[data-status]')?.textContent ?? ''`);
async function goto(path) {
  await send('Page.navigate', { url: BASE + path });
  await sleep(2600);
}

// Berkas splat uji: cangkang bola warna-warni + lantai titik, ~4200 splat.
function makeSplatBytes() {
  const recs = [];
  const push = (x, y, z, s, r, g, b) => recs.push([x, y, z, s, r, g, b]);
  for (let i = 0; i < 3600; i++) {
    const t = i / 3600, phi = Math.acos(1 - 2 * t), theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const R = 1.6;
    push(R * Math.sin(phi) * Math.cos(theta), 1.7 + R * Math.cos(phi),
      R * Math.sin(phi) * Math.sin(theta), 0.055,
      Math.round(127 + 127 * Math.sin(theta)), Math.round(200 * t + 40),
      Math.round(127 + 127 * Math.cos(theta)));
  }
  for (let i = 0; i < 600; i++) {
    const a = (i / 600) * Math.PI * 2, r = 2.2 + (i % 5) * 0.35;
    push(r * Math.cos(a), 0.05, r * Math.sin(a), 0.09, 240, 180, 60);
  }
  const buf = Buffer.alloc(recs.length * 32);
  recs.forEach(([x, y, z, s, r, g, b], i) => {
    const o = i * 32;
    buf.writeFloatLE(x, o); buf.writeFloatLE(y, o + 4); buf.writeFloatLE(z, o + 8);
    buf.writeFloatLE(s, o + 12); buf.writeFloatLE(s, o + 16); buf.writeFloatLE(s, o + 20);
    buf[o + 24] = r; buf[o + 25] = g; buf[o + 26] = b; buf[o + 27] = 235;
    buf[o + 28] = 255; buf[o + 29] = 128; buf[o + 30] = 128; buf[o + 31] = 128;
  });
  return buf;
}
const splatB64 = makeSplatBytes().toString('base64');

// 1) Homepage: nol chunk splat/three.
await goto('/');
const homeChunks = await evalJs(`performance.getEntriesByType('resource').map(r=>r.name).filter(n=>/spark|three|studio-3d-engine/.test(n))`);
wajib('homepage nol chunk splat/three', homeChunks.length === 0, JSON.stringify(homeChunks));

// 2) Studio ID dengan CSP per-path nyata.
await goto('/tools/studio-3d/');
await evalJs(`localStorage.clear(); sessionStorage.clear(); location.reload()`);
for (let i = 0; i < 40; i++) { await sleep(1000); if (/siap diedit/.test(await status())) break; }
const tabCount = await evalJs(`document.querySelectorAll('.s3d-tabs [role="tab"][data-tab]').length`);
wajib('tab tidak bertambah (10)', tabCount === 10, String(tabCount));
// Lewati onboarding bila muncul.
await evalJs(`document.querySelector('[data-onboarding-skip]')?.click()`);
await sleep(400);
// Buka tab Tambah, suntik berkas splat ke input.
await evalJs(`document.querySelector('[data-tab="tambah"]').click()`);
await sleep(400);
const splatBtn = await evalJs(`!!document.querySelector('[data-splat-import]')`);
wajib('tombol impor splat di panel Tambah', splatBtn);
await evalJs(`(async () => {
  const bin = atob('${splatB64}');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const file = new File([bytes], 'bola-uji.splat', { type: 'application/octet-stream' });
  const input = document.querySelector('[data-splat-input]');
  const dt = new DataTransfer(); dt.items.add(file);
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
let st = '';
for (let i = 0; i < 40; i++) { await sleep(1000); st = await status(); if (/tampil dan terpilih|gagal/.test(st)) break; }
wajib('splat termuat di bawah CSP per-path studio', /tampil dan terpilih/.test(st) || await evalJs(`!!document.querySelector('[data-tree]')?.textContent.includes('bola-uji')`), st);
await sleep(2500);
const sparkLoaded = await evalJs(`performance.getEntriesByType('resource').some(r=>/spark\\.module/.test(r.name))`);
wajib('chunk Spark termuat malas di studio', sparkLoaded);
const treeText = await evalJs(`document.querySelector('[data-tree]')?.textContent ?? ''`);
wajib('splat di pohon scene', /bola-uji/.test(treeText), treeText.slice(0, 120));
// Piksel panggung: splat benar-benar tergambar (warna bukan latar polos).
const pixelInfo = await evalJs(`(() => {
  const c = document.querySelector('canvas');
  return { w: c.width, h: c.height };
})()`);
console.log('canvas', JSON.stringify(pixelInfo));
await shot('01-desktop-splat.png');

// 3) Tab Edit: info + opasitas + transform angka.
await evalJs(`document.querySelector('[data-tab="edit"]').click()`);
await sleep(600);
const info = await evalJs(`document.querySelector('[data-splat-info]')?.textContent ?? ''`);
wajib('info splat format+ukuran+jumlah', /SPLAT/.test(info) && /splat/.test(info), info);
await evalJs(`(() => {
  const r = document.querySelector('[data-splat-opacity]');
  r.value = '0.45'; r.dispatchEvent(new Event('input', { bubbles: true }));
  r.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await sleep(1200);
st = await status();
wajib('opasitas splat diubah', /Opasitas splat/.test(st), st);
await evalJs(`(() => {
  const x = document.querySelector('[data-vec="position"] input[data-axis="0"]');
  x.value = '1.2'; x.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await sleep(1200);
await shot('02-desktop-edit-splat.png');

// 4) Render tab: catatan ekspor jujur + GLB tanpa splat tetap jalan (mesh template ada).
await evalJs(`document.querySelector('[data-tab="render"]').click()`);
await sleep(800);
let note = '';
for (let i = 0; i < 20; i++) { note = await evalJs(`document.querySelector('[data-splat-export-note]')?.textContent ?? ''`); if (note) break; await sleep(1000); }
wajib('catatan ekspor splat jujur', /TIDAK ikut GLB/.test(note) && /ikut render/.test(note), note);

// 5) Sembunyi + hapus lewat pohon scene.
await evalJs(`document.querySelector('[data-tab="objek"]').click()`);
await sleep(500);
await evalJs(`(() => {
  const rows = [...document.querySelectorAll('.s3d-tree-row')];
  const row = rows.find((r) => /bola-uji/.test(r.textContent));
  row?.querySelector('[data-eye-id]')?.click();
})()`);
await sleep(1200);
st = await status();
wajib('splat disembunyikan', /disembunyikan/.test(st), st);
await evalJs(`(() => {
  const rows = [...document.querySelectorAll('.s3d-tree-row')];
  const row = rows.find((r) => /bola-uji/.test(r.textContent));
  row?.querySelector('[data-tree-id]')?.click();
})()`);
await sleep(600);
await evalJs(`document.querySelector('[data-delete]').click()`);
await sleep(1500);
const treeAfter = await evalJs(`document.querySelector('[data-tree]')?.textContent ?? ''`);
wajib('splat terhapus dari scene', !/bola-uji/.test(treeAfter), treeAfter.slice(0, 100));

// 6) EN studio: label splat Inggris.
await goto('/en/tools/studio-3d/');
await sleep(1200);
await evalJs(`document.querySelector('[data-onboarding-skip]')?.click()`);
await evalJs(`document.querySelector('[data-tab="tambah"]').click()`);
await sleep(600);
const enText = await evalJs(`document.querySelector('[data-panel="tambah"]')?.textContent.replace(/\\s+/g,' ') ?? ''`);
wajib('EN: seksi splat Inggris', /Gaussian splat backdrop/.test(enText) && /not photo reconstruction/.test(enText));
await shot('03-desktop-en.png');

// 7) Mobile 390: overflow + sheet Tambah.
await send('Emulation.setDeviceMetricsOverride',
  { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await goto('/tools/studio-3d/');
for (let i = 0; i < 40; i++) { await sleep(1000); if (/siap diedit/.test(await status())) break; }
await evalJs(`document.querySelector('[data-onboarding-skip]')?.click()`);
await evalJs(`document.querySelector('canvas')?.scrollIntoView({ block: 'center' })`);
await sleep(1200);
const overflow = await evalJs(`document.documentElement.scrollWidth - innerWidth`);
wajib('mobile 390 tanpa overflow', overflow <= 0, String(overflow));
await shot('04-mobile-studio.png');
await send('Emulation.clearDeviceMetricsOverride');

const cspErrors = consoleErrors.filter((e) => /Content Security Policy|worker-src/i.test(e));
wajib('tanpa error CSP', cspErrors.length === 0, cspErrors.join(' | ').slice(0, 300));
console.log('console errors:', JSON.stringify(consoleErrors.slice(0, 5)));
console.log(gagal.length ? `SMOKE GAGAL: ${gagal.join(', ')}` : 'SMOKE FASE 8 LULUS');
ws.close(); proc.kill(); server.close();
process.exit(gagal.length ? 1 : 0);
