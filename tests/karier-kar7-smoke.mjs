// Smoke CDP Sprint KAR-7: label-pengiriman keadaan contoh+terisi+
// meluber+batch CSV, barcode hidup per ketukan, unduh PDF thermal/A4,
// profil pengirim lokal simpan/hapus, sentuh >=44/primer >=52,
// overflow 390px, screenshot desktop + mobile ke
// ~/workspace/design-screenshots/ekspansi-fase1-kar7/. Sesudah build:
// node tests/karier-kar7-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase1-kar7');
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
const port = 10600 + Math.floor(Math.random() * 200);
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
  await setViewport(390, 844);
  await evalJs(`document.querySelector('${rootSel}').scrollIntoView()`); await sleep(600);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('${rootSel}').scrollIntoView()`); await sleep(600);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}

// ===== label-pengiriman: contoh -> ketik hidup -> meluber -> batch =====
await setViewport(1280, 900);
await goto('label-pengiriman', '[data-lb]');
const awal = await evalJs(`(() => ({
  title: document.title, h1: document.querySelector('h1').textContent,
  faq: document.querySelectorAll('.faq-item').length,
  chip: !document.querySelector('[data-example-chip]').hidden,
  paper: (() => { const r = document.querySelector('[data-paper]').getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); })(),
  bars: document.querySelectorAll('[data-paper] [data-barcode] rect').length,
  resi: document.querySelector('[data-paper] .lb-resi')?.textContent,
  privacy: document.querySelector('.lb-privacy').textContent.includes('Bukan label resmi ekspedisi'),
  dl: document.querySelector('[data-download]').textContent,
}))()`);
check('contoh rekaan: label 2:3 + barcode tergambar + chip contoh + title/H1/FAQ/jujur',
  awal.title.startsWith('Buat Label Pengiriman') && awal.h1 === 'Pembuat Label Pengiriman'
  && awal.faq === 5 && awal.chip && awal.bars > 10 && awal.resi === 'JNE1234567890CONTOH'
  && awal.privacy && /1 label/.test(awal.dl), JSON.stringify(awal));
await shots('label-contoh', '[data-lb]');

const barsBefore = await evalJs(`document.querySelector('[data-paper] [data-barcode]').innerHTML.length`);
await evalJs(`(() => { const i=document.querySelector('[data-f="resi"]');
  i.value='SICEPAT998877CONTOH'; i.dispatchEvent(new Event('input',{bubbles:true}));
  const n=document.querySelector('[data-f="penerima"]');
  n.value='Dewi Contoh'; n.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(600);
const hidup = await evalJs(`(() => ({
  resi: document.querySelector('[data-paper] .lb-resi')?.textContent,
  nama: document.querySelector('[data-paper]').textContent.includes('Dewi Contoh'),
  chip: document.querySelector('[data-example-chip]').hidden,
  barsLen: document.querySelector('[data-paper] [data-barcode]').innerHTML.length,
}))()`);
check('ketik hidup: label + barcode menggambar ulang, chip contoh hilang',
  hidup.resi === 'SICEPAT998877CONTOH' && hidup.nama && hidup.chip && hidup.barsLen !== barsBefore,
  JSON.stringify(hidup));
await shots('label-terisi', '[data-lb]');

// Unduh PDF thermal + A4 (pesan hasil berisi ukuran sebenarnya)
await evalJs(`document.querySelector('[data-download]').click()`);
await sleep(1200);
const dlMsg = await evalJs(`document.querySelector('[data-msg]').textContent`);
check('unduh PDF thermal: pesan 1 label persis 100×150 + KB sebenarnya',
  /PDF 1 label terunduh \(\d+ KB, thermal persis 100×150 mm\)/.test(dlMsg), dlMsg);
await evalJs(`document.querySelector('[data-mode="a4"]').click()`);
await sleep(400);
const a4note = await evalJs(`document.querySelector('[data-mode-note]').textContent`);
check('mode A4 jujur: skala ±96% + mm sebenarnya dinyatakan', /95,7×143,5 mm \(skala ±96%/.test(a4note), a4note);
await evalJs(`document.querySelector('[data-mode="thermal"]').click()`);
await sleep(300);

// Alamat sangat panjang -> peringatan meluber
await evalJs(`(() => { const t=document.querySelector('[data-f="penerimaAlamat"]');
  t.value='Jl. Sangat Panjang Sekali '.repeat(14); t.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(500);
const luber = await evalJs(`(() => { const w=document.querySelector('[data-warn]');
  return { hidden: w.hidden, text: w.textContent }; })()`);
check('alamat raksasa: peringatan meluber + baris terpotong dinyatakan',
  !luber.hidden && /meluber/.test(luber.text) && /terpotong/.test(luber.text), JSON.stringify(luber));
await shots('label-meluber', '[data-lb]');

// Profil pengirim lokal: simpan -> kunci ada; hapus -> kunci hilang
await evalJs(`document.querySelector('[data-example]').click()`);
await sleep(400);
await evalJs(`document.querySelector('[data-save-sender]').click()`);
await sleep(300);
const saved = await evalJs(`Object.keys(localStorage).filter(k => k.includes('label-pengiriman'))`);
await evalJs(`document.querySelector('[data-delete-sender]').click()`);
await sleep(300);
const afterDelete = await evalJs(`Object.keys(localStorage).filter(k => k.includes('label-pengiriman'))`);
check('profil pengirim lokal: tersimpan berlabel lalu terhapus bersih',
  saved.length === 1 && afterDelete.length === 0, JSON.stringify({ saved, afterDelete }));

// Batch CSV tempelan: 3 baris (1 fatal, 1 duplikat); profil pengirim diisi lagi
await evalJs(`document.querySelector('[data-example]').click()`);
await sleep(400);
const csv = [
  'penerima,alamat,hp,resi,ekspedisi,layanan,catatan',
  '"Sari Contoh","Jl. Merdeka 10, Bandung",081200000000,JNE001CONTOH,JNE,REG,Kaos',
  '"","",,JNE002CONTOH,JNE,REG,',
  '"Budi Contoh","Jl. Sudirman 25, Jakarta",082100000000,jne001contoh,SiCepat,BEST,Buku',
].join('\n');
await evalJs(`(() => { document.querySelector('[data-paste]').value = ${JSON.stringify(csv)};
  document.querySelector('[data-parse-paste]').click(); })()`);
await sleep(800);
const batch = await evalJs(`(() => ({
  summary: document.querySelector('[data-batch-summary]').textContent,
  rows: document.querySelectorAll('[data-table] tbody tr').length,
  fatal: document.querySelectorAll('[data-table] .lb-row-fatal').length,
  warn: document.querySelectorAll('[data-table] .lb-row-warn').length,
  gallery: document.querySelectorAll('.lb-paper-mini').length,
  dl: document.querySelector('[data-download]').textContent,
  selects: document.querySelectorAll('[data-mapping] select').length,
}))()`);
check('batch CSV: pemetaan 7 kolom + baris fatal/duplikat ditandai + galeri + ekspor 2 layak',
  batch.rows === 3 && batch.fatal === 1 && batch.warn === 1 && batch.gallery === 2
  && batch.selects === 7 && /2 label/.test(batch.dl), JSON.stringify(batch));
await shots('label-batch', '[data-panel="batch"]');

await evalJs(`document.querySelector('[data-download]').click()`);
await sleep(1200);
const batchDl = await evalJs(`document.querySelector('[data-msg]').textContent`);
check('unduh PDF batch: 2 label layak saja', /PDF 2 label terunduh/.test(batchDl), batchDl);

// Mobile 390: tab Isi/Pratinjau/Batch terisi, sentuh + overflow
await setViewport(390, 844);
await goto('label-pengiriman', '[data-lb]');
await audit('[data-lb]', '[data-example]', 'label mobile tab Isi');
await evalJs(`document.querySelector('[data-tab="pratinjau"]').click()`);
await sleep(500);
await audit('[data-lb]', '[data-download]', 'label mobile tab Pratinjau');
await shots('label-mobile-pratinjau', '[data-lb]');
await evalJs(`document.querySelector('[data-tab="batch"]').click()`);
await sleep(400);
await evalJs(`(() => { document.querySelector('[data-paste]').value = ${JSON.stringify(csv)};
  document.querySelector('[data-parse-paste]').click(); })()`);
await sleep(800);
await audit('[data-lb]', '[data-parse-paste]', 'label mobile tab Batch terisi');
await shots('label-mobile-batch', '[data-lb]');

console.log(`\n${results.filter(Boolean).length}/${results.length} cek lolos; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
