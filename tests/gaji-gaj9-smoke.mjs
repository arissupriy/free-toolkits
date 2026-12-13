// Smoke CDP integrasi akhir GAJ-9: 13 tool Kategori 14 keadaan
// terisi (contoh hidup bawaan) + halaman kategori — audit sentuh
// mobile 390px (kontrol >=44px, primer >=52px, overflow 0) dan
// screenshot desktop + mobile ke
// ~/workspace/design-screenshots/gaji-9/ untuk diperiksa mata.
// Sesudah build: node tests/gaji-gaj9-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/gaji-9');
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
const port = 10900 + Math.floor(Math.random() * 200);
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
await send('Page.enable'); await send('Runtime.enable');
async function setViewport(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: w < 600 ? 2 : 1, mobile: w < 600 }); await sleep(450); }
const results = [];
function check(name, ok, detail = '') { results.push(ok); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`); if (!ok) process.exitCode = 1; }
async function goto(path, rootSel) {
  await send('Page.navigate', { url: `${BASE}${path}` });
  await waitFor(`document.readyState==='complete' && document.querySelector('${rootSel}')`, 30000, path);
  await sleep(900);
}
async function shots(name) {
  await setViewport(390, 844);
  await evalJs(`window.scrollTo(0,0)`); await sleep(500);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`window.scrollTo(0,0)`); await sleep(500);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
}
async function auditMobile(rootSel) {
  await setViewport(390, 844);
  return evalJs(`(() => { const root=document.querySelector('${rootSel}'); const bad=[];
    let kontrol=0;
    root.querySelectorAll('button,select,input,textarea').forEach(el=>{
      if(el.type==='hidden'||el.type==='checkbox'||el.type==='radio')return;
      const r=el.getBoundingClientRect(); if(!r.width&&!r.height)return;
      if(getComputedStyle(el).visibility==='hidden')return;
      if(el.closest('[hidden]'))return;
      kontrol++;
      if(r.height<43.5)bad.push((el.className||el.tagName)+'['+el.textContent.trim().slice(0,18)+'] '+Math.round(r.width)+'x'+Math.round(r.height));});
    const primer=root.querySelector('[data-gj-primer]');
    return {bad, kontrol, overflow:document.documentElement.scrollWidth-390,
      faq:document.querySelectorAll('.faq-item').length,
      primerH: primer ? Math.round(primer.getBoundingClientRect().height) : 0}; })()`);
}

const TOOLS = [
  'gaji-bersih', 'kalkulator-thr', 'kalkulator-lembur',
  'kalkulator-pesangon', 'slip-gaji', 'kwitansi-umkm',
  'harga-jual-umkm', 'pajak-umkm', 'bphtb-pbb', 'simulasi-kpr',
  'pajak-kendaraan', 'token-listrik', 'patungan',
];
let totalKontrol = 0;
for (const slug of TOOLS) {
  const sel = `[data-file-tool="${slug}"]`;
  await setViewport(1280, 900);
  await goto(`/tools/${slug}/`, sel);
  const audit = await auditMobile(sel);
  totalKontrol += audit.kontrol;
  check(`${slug} mobile 390: sentuh>=44 primer>=52 overflow 0 FAQ 5`,
    audit.bad.length === 0 && audit.overflow <= 0 && audit.primerH >= 52 && audit.faq === 5,
    JSON.stringify(audit));
  await shots(slug);
}

// Halaman kategori: tepat 13 kartu + screenshot.
await setViewport(1280, 900);
await goto('/kategori/kalkulator-gaji-pajak-umkm/', 'main');
const cat = await evalJs(`(() => {
  const links=[...new Set([...document.querySelectorAll('a[href^="/tools/"]')].map(a=>a.getAttribute('href')))];
  return { h1: document.querySelector('h1')?.textContent?.trim(), toolLinks: links.length,
    overflow390: null }; })()`);
await setViewport(390, 844);
cat.overflow390 = await evalJs(`document.documentElement.scrollWidth-390`);
check('kategori: 13 kartu tool, overflow mobile 0',
  cat.toolLinks === 13 && cat.overflow390 <= 0, JSON.stringify(cat));
await shots('kategori');

console.log(`\nGAJ-9 smoke: ${results.filter(Boolean).length}/${results.length} lolos; total kontrol terukur ${totalKontrol}; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
