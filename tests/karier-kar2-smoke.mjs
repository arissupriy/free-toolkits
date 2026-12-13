// Smoke CDP Sprint KAR-2: pas-foto + kompres-target-kb keadaan terisi
// (contoh bawaan tool), sentuh >=44/primer >=52, overflow 390px,
// screenshot desktop + mobile ke ~/workspace/design-screenshots/ekspansi-fase1-kar2/.
// Pakai sesudah build: node tests/karier-kar2-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase1-kar2');
mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.mjs': 'text/javascript' };
const server = createServer((req, res) => {
  let pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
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
const port = 10400 + Math.floor(Math.random() * 200);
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
async function waitFor(expr, timeout = 60000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if (await evalJs(`Boolean(${expr})`)) return true; await sleep(250); }
  throw new Error('timeout: ' + label);
}
await send('Page.enable'); await send('Runtime.enable');
async function setViewport(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: w < 600 ? 2 : 1, mobile: w < 600 }); await sleep(450); }
const results = [];
function check(name, ok, detail = '') { results.push(ok); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`); if (!ok) process.exitCode = 1; }
async function goto(slug, rootSel) {
  await send('Page.navigate', { url: `${BASE}/tools/${slug}/` });
  await waitFor(`document.readyState==='complete' && document.querySelector('${rootSel}')`, 30000, slug);
  await sleep(700);
}
async function audit(rootSel, primarySel, label) {
  const a = await evalJs(`(() => { const root=document.querySelector('${rootSel}'); const bad=[];
    root.querySelectorAll('button,select,input,a[download]').forEach(el=>{
      if(el.type==='hidden'||el.type==='file'||el.type==='checkbox')return; // checkbox di dalam label >=44px
      const r=el.getBoundingClientRect(); if(!r.width&&!r.height)return;
      if(getComputedStyle(el).visibility==='hidden')return;
      if(el.closest('[hidden]'))return;
      if(r.height<43.5)bad.push((el.className||el.tagName)+'['+el.textContent.trim().slice(0,18)+'] '+Math.round(r.width)+'x'+Math.round(r.height));});
    const run=root.querySelector('${primarySel}');
    return {bad, overflow:document.documentElement.scrollWidth-390,
      primaryH: run?Math.round(run.getBoundingClientRect().height):0}; })()`);
  check(`${label}: sentuh≥44 primer≥52 overflow0 @390`, a.bad.length === 0 && a.overflow <= 0 && a.primaryH >= 52, JSON.stringify(a));
}
async function shots(slug, rootSel) {
  await evalJs(`document.querySelector('${rootSel}').scrollIntoView()`); await sleep(600);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('${rootSel}').scrollIntoView()`); await sleep(600);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}

// ===== pas-foto =====
await setViewport(390, 844);
await goto('pas-foto', '[data-pf]');
await shots('pas-foto-empty', '[data-pf]');
await evalJs(`document.querySelector('[data-example]').click()`);
await waitFor(`!document.querySelector('[data-dl-single]').disabled`, 30000, 'pas-foto contoh');
await evalJs(`document.querySelector('[data-bg="merah"]').click()`);
await sleep(900);
const pf = await evalJs(`(() => ({
  badge: document.querySelector('[data-badge]').textContent,
  meter: document.querySelector('[data-sizemeter]').textContent,
  sheet: document.querySelector('[data-sheetmeter]').textContent,
  dl: document.querySelector('[data-dl-single]').textContent,
  dlSheet: document.querySelector('[data-dl-sheet]').textContent,
  warnHidden: document.querySelector('[data-bgwarn]').hidden,
  faq: document.querySelectorAll('.faq-item').length,
  title: document.title, h1: document.querySelector('h1').textContent,
}))()`);
console.log('pas-foto:', JSON.stringify(pf));
check('pas-foto: contoh terisi + latar merah + label unduh berukuran', /3×4/.test(pf.badge) && /KB|MB/.test(pf.dl) && /Lembar Cetak/.test(pf.dlSheet), pf.dl + ' | ' + pf.dlSheet);
check('pas-foto: lembar 4R 8 salinan', /8 salinan/.test(pf.sheet), pf.sheet);
check('pas-foto: FAQ tampil 5 + title/H1 spec', pf.faq === 5 && pf.title.startsWith('Pas Foto 2×3') && pf.h1 === 'Pembuat Pas Foto Online', pf.title);
await evalJs(`document.querySelector('[data-size="4x6"]').click()`); await sleep(900);
const pf46 = await evalJs(`document.querySelector('[data-pxmeter]').textContent + ' | ' + document.querySelector('[data-sheetmeter]').textContent`);
check('pas-foto: chip 4x6 meter 472×709', /472 × 709/.test(pf46), pf46);
await evalJs(`document.querySelector('[data-size="3x4"]').click()`); await sleep(900);
await audit('[data-pf]', '[data-dl-single]', 'pas-foto');
await shots('pas-foto', '[data-pf]');

// ===== kompres-target-kb =====
await goto('kompres-target-kb', '[data-kt]');
await shots('kompres-target-kb-empty', '[data-kt]');
await evalJs(`document.querySelector('[data-example]').click()`);
await waitFor(`document.querySelector('.kt-row') && /di dalam jendela|di bawah|di atas/.test(document.querySelector('.kt-status')?.textContent||'')`, 60000, 'kompres contoh');
await sleep(600);
const kt = await evalJs(`(() => ({
  meter: document.querySelector('[data-meter]').textContent,
  status: document.querySelector('.kt-status').textContent,
  sizes: document.querySelector('.kt-sizes').textContent,
  zip: document.querySelector('[data-dl-zip]').textContent,
  note: document.querySelector('[data-presetnote]').textContent,
  previewHidden: document.querySelector('[data-preview]').hidden,
  faq: document.querySelectorAll('.faq-item').length,
  title: document.title, h1: document.querySelector('h1').textContent,
}))()`);
console.log('kompres:', JSON.stringify(kt));
check('kompres: contoh masuk jendela SSCASN 80–200', /di dalam jendela 80–200/.test(kt.status), kt.sizes);
check('kompres: ZIP berlabel + pratinjau tampil', /ZIP \(1 berkas/.test(kt.zip) && !kt.previewHidden, kt.zip);
check('kompres: preset bertanggal + FAQ 5 + title/H1 spec', /12 Des 2026/.test(kt.note) && kt.faq === 5 && kt.title.startsWith('Kompres Foto ke Target KB'), kt.title);
// Edit manual tidak terkunci preset: ubah maks ke 120, meter mengikuti.
await evalJs(`(() => { const i=document.querySelector('[data-max]'); i.value='120'; i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await waitFor(`/80–120/.test(document.querySelector('.kt-status')?.textContent||'')`, 60000, 'kompres edit manual');
check('kompres: edit manual maks 120 diikuti meter', true);
await evalJs(`document.querySelector('[data-preset="sscasn"]').click()`);
await waitFor(`/80–200/.test(document.querySelector('.kt-status')?.textContent||'')`, 60000, 'kompres preset kembali');
await audit('[data-kt]', '[data-dl-zip]', 'kompres-target-kb');
await shots('kompres-target-kb', '[data-kt]');

console.log(`\n${results.filter(Boolean).length}/${results.length} cek lolos; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
