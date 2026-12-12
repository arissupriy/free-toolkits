// Smoke CDP RETRO-17 sprite-sheet-generator (390px terisi + screenshot).
// Re-review design-fix f0cd0ef + RETRO-16: pratinjau hidup + panel urutan
// (seret Pointer Events/ketuk-tukar/panah) + chip padding + tabel atlas/CSS
// SUDAH ADA; sisa asli: outline frame bernomor + chip x, readout ekspor
// persis (chip lama = dimensi pratinjau), ThumbSlider padding sinkron chip,
// BottomSheet Atur sprite, jepit padding, pratinjau satu faktor bersama,
// ekspor + atlas.json + CSS cocok geometri pratinjau persis.
// Pakai sesudah build: node tests/image-retro17-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/retro-17');
mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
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
const port = 10300 + Math.floor(Math.random() * 200);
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
  throw new Error('timeout: ' + label + ' :: ' + await evalJs(`document.querySelector('.imgtool')?.innerText.slice(0,700)`).catch(() => '?'));
}
await send('Page.enable'); await send('Runtime.enable');
async function setViewport(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: w < 600 ? 2 : 1, mobile: w < 600 }); await sleep(450); }
await setViewport(390, 844);
const results = [];
function check(name, ok, detail = '') { results.push(ok); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`); if (!ok) process.exitCode = 1; }
async function goto(slug) { await send('Page.navigate', { url: `${BASE}/tools/${slug}/` }); await waitFor(`document.readyState==='complete' && document.querySelector('.imgtool')`, 20000, slug); await sleep(800); }
const TOUCH = `(() => { const root=document.querySelector('.imgtool'); const bad=[];
  root.querySelectorAll('button,select,input,a[download]').forEach(el=>{
    if(el.type==='hidden'||el.type==='file')return;
    const r=el.getBoundingClientRect(); if(!r.width&&!r.height)return;
    if(getComputedStyle(el).visibility==='hidden')return;
    if(r.height<43.5)bad.push((el.className||el.tagName)+'['+(el.getAttribute('name')||el.textContent.trim().slice(0,16))+'] '+Math.round(r.width)+'x'+Math.round(r.height));});
  const run=root.querySelector('.run')||root.querySelector('.outputs a[download]');
  return {bad, overflow:document.documentElement.scrollWidth-390,
    primaryH: run&&run.getBoundingClientRect().height?Math.round(run.getBoundingClientRect().height):0}; })()`;
async function audit(slug) { const a = await evalJs(TOUCH); check(`${slug}: sentuh≥44 primer≥52 overflow0`, a.bad.length === 0 && a.overflow <= 0 && a.primaryH >= 52, JSON.stringify(a)); }
async function shots(slug, sel = '.imgtool .preview') {
  await evalJs(`(() => { const e=document.querySelector('${sel}'); window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 170); })()`); await sleep(550);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('.imgtool').scrollIntoView()`); await sleep(600);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}
// Berkas uji di browser: specs [{w,h,name,alpha}]
const MAKE = (specs) => evalJs(`(async () => {
  const files = [];
  for (const sp of ${JSON.stringify(specs)}) {
    const cnv = document.createElement('canvas'); cnv.width = sp.w; cnv.height = sp.h;
    const cx = cnv.getContext('2d');
    if (sp.alpha) { cx.fillStyle = '#2563eb'; cx.beginPath(); cx.arc(sp.w/2, sp.h/2, sp.w/3, 0, 7); cx.fill();
      cx.fillStyle = '#f59e0b'; cx.fillRect(sp.w*0.15, sp.h*0.15, sp.w*0.25, sp.h*0.25); }
    else if (sp.blocks) { const cols=['#dc2626','#16a34a','#2563eb','#f59e0b','#7c3aed','#0891b2'];
      cols.forEach((c,i)=>{ cx.fillStyle=c; cx.fillRect((i%3)*sp.w/3, Math.floor(i/3)*sp.h/2, sp.w/3, sp.h/2); }); }
    else { const g=cx.createLinearGradient(0,0,sp.w,sp.h); g.addColorStop(0,'#e11d48'); g.addColorStop(.5,'#f59e0b'); g.addColorStop(1,'#2563eb');
      cx.fillStyle=g; cx.fillRect(0,0,sp.w,sp.h); cx.fillStyle='#fff'; cx.font='bold '+Math.round(sp.h/9)+'px sans-serif'; cx.fillText('UJI', sp.w*0.08, sp.h*0.2); }
    files.push(new File([await new Promise(r=>cnv.toBlob(r,'image/png'))], sp.name, {type:'image/png'}));
  }
  const input = document.querySelector('.imgtool input[type=file]');
  const dt = new DataTransfer(); files.forEach(f=>dt.items.add(f));
  input.files = dt.files; input.dispatchEvent(new Event('change',{bubbles:true}));
  return files.map(f=>f.name);
})()`);
const ready = () => waitFor(`document.querySelector('.preview').dataset.state==='ready'`, 60000, 'pratinjau ready');

// ---------- image-splitter ----------
// Tiga warna solid beda rasio: A merah 800x600, B hijau 600x800, C biru 1000x500.
const MAKE_SOLID = () => evalJs(`(async () => {
  const specs = [['a-merah.png',800,600,'#dc2626'],['b-hijau.png',600,800,'#16a34a'],['c-biru.png',1000,500,'#2563eb']];
  const files = [];
  for (const [name,w,h,color] of specs) {
    const cnv = document.createElement('canvas'); cnv.width=w; cnv.height=h;
    const cx = cnv.getContext('2d'); cx.fillStyle=color; cx.fillRect(0,0,w,h);
    cx.fillStyle='rgba(255,255,255,.85)'; cx.font='bold '+Math.round(h/6)+'px sans-serif';
    cx.fillText(name[0].toUpperCase(), w*0.08, h*0.25);
    files.push(new File([await new Promise(r=>cnv.toBlob(r,'image/png'))], name, {type:'image/png'}));
  }
  const input = document.querySelector('.imgtool input[type=file]');
  const dt = new DataTransfer(); files.forEach(f=>dt.items.add(f));
  input.files = dt.files; input.dispatchEvent(new Event('change',{bubbles:true}));
  return files.length;
})()`);
const SAMPLE = (urlExpr, pts) => evalJs(`(async () => {
  const img = new Image(); img.src = ${urlExpr}; await img.decode();
  const cnv = document.createElement('canvas'); cnv.width=img.naturalWidth; cnv.height=img.naturalHeight;
  const cx = cnv.getContext('2d'); cx.drawImage(img,0,0);
  return { w: img.naturalWidth, h: img.naturalHeight,
    px: ${JSON.stringify(pts)}.map(([fx,fy]) => [...cx.getImageData(Math.min(cnv.width-1,Math.floor(fx*cnv.width)), Math.min(cnv.height-1,Math.floor(fy*cnv.height)),1,1).data].slice(0,4)) };
})()`);
const near = (px, rgb, tol = 24) => rgb.every((v, i) => Math.abs(px[i] - v) <= tol);
const RED = [220,38,38], GREEN = [22,163,74], BLUE = [37,99,235], AMBER = [245,158,11], WHITE = [255,255,255];
const insightText = () => evalJs(`document.querySelector('.preview-insight').textContent.replace(/\\s+/g,' ')`);
const orderNames = () => evalJs(`[...document.querySelectorAll('.reorder-item .reorder-name')].map(e=>e.textContent)`);
async function actAndPreview(expr) {
  const prev = await evalJs(`document.querySelector('.preview-img').src`);
  await evalJs(expr);
  await waitFor(`document.querySelector('.preview-img').src!==${JSON.stringify(prev)} && document.querySelector('.preview').dataset.state==='ready'`, 60000, 'pratinjau berubah: ' + expr.slice(0, 60));
}
async function proses() {
  await evalJs(`document.querySelector('.run').click()`);
  await waitFor(`document.querySelector('.outputs a[download]') && !document.querySelector('.run').disabled`, 60000, 'hasil proses');
  await sleep(400);
}

// ---------- bawaan padding 0: outline frame + readout ekspor persis ----------
await goto('sprite-sheet-generator');
await MAKE_SOLID();
await ready();
await waitFor(`document.querySelectorAll('.overlay-frame').length===3`, 30000, 'outline frame 3');
let st = await evalJs(`(() => ({
  insight: document.querySelector('.preview-insight').textContent.replace(/\\s+/g,' '),
  badges: [...document.querySelectorAll('.overlay-frame b')].map(e=>e.textContent),
  xchips: [...document.querySelectorAll('.overlay-frame-x')].map(e=>e.textContent),
  previewW: document.querySelector('.preview-img').naturalWidth,
  previewH: document.querySelector('.preview-img').naturalHeight,
  slider: (() => { const r=document.querySelector('[name=padding]'); return r ? [r.type, r.min, r.max, r.value] : null; })(),
  num: document.querySelector('[data-thumb-slider] [data-num]')?.value,
  chips: [...document.querySelectorAll('[data-number-preset="padding"]')].map(e=>e.textContent.trim()),
  gripDraggable: document.querySelector('.reorder-grip').draggable,
  fieldsInSheet: !!document.querySelector('[data-sheet-panel] .fields'),
  reorderInSheet: !!document.querySelector('[data-sheet-panel] .reorder-panel'),
  aturVisible: !!document.querySelector('.arrange-atur') && getComputedStyle(document.querySelector('.arrange-atur')).display !== 'none',
  aturLabel: document.querySelector('.arrange-atur')?.textContent.trim(),
}))()`);
check('readout ekspor persis 2.400×800 (bukan dimensi pratinjau)', st.insight.includes('Hasil ekspor 2.400 × 800'), st.insight);
check('outline frame bernomor 1-3 + chip koordinat x atlas', st.badges.join() === '1,2,3' && st.xchips.join() === 'x 0,x 800,x 1.400', JSON.stringify(st.xchips));
check('daftar frame: nama + x/y/w/h per sprite', st.insight.includes('1. a-merah.png') && st.insight.includes('x 800 · y 0 · 600 × 800') && st.insight.includes('x 1.400 · y 0 · 1.000 × 500'), st.insight);
check('rasio pratinjau = rasio ekspor (satu faktor bersama)', Math.abs(st.previewW / st.previewH - 2400 / 800) < 0.02, `${st.previewW}x${st.previewH}`);
check('padding ThumbSlider 0..64 + angka sinkron + chip 0/4/8/16', st.slider?.join() === 'range,0,64,0' && st.num === '0' && st.chips.join() === '0 px,4 px,8 px,16 px', JSON.stringify(st.slider) + ' ' + st.chips.join());
check('seret bukan HTML5 DnD (Pointer Events RETRO-16 ikut terbukti)', st.gripDraggable === false);
check('BottomSheet Atur sprite: urutan+pengaturan di sheet, tombol tampil', st.fieldsInSheet && st.reorderInSheet && st.aturVisible && st.aturLabel === 'Atur sprite', JSON.stringify(st));
check('catatan rata atas + transparan jujur', st.insight.includes('rata atas') && st.insight.includes('tetap transparan'), st.insight);

// ---------- chip padding 16: slider+angka+readout+outline mengalir ----------
await actAndPreview(`document.querySelector('[data-number-preset="padding"][data-number-value="16"]').click()`);
st = await evalJs(`(() => ({
  insight: document.querySelector('.preview-insight').textContent.replace(/\\s+/g,' '),
  slider: document.querySelector('[name=padding]').value,
  num: document.querySelector('[data-thumb-slider] [data-num]').value,
  chipPressed: document.querySelector('[data-number-preset="padding"][data-number-value="16"]').getAttribute('aria-pressed'),
  xchips: [...document.querySelectorAll('.overlay-frame-x')].map(e=>e.textContent),
}))()`);
check('chip 16: readout 2.432×800, slider+angka 16, chip tertekan, x bergeser',
  st.insight.includes('Hasil ekspor 2.432 × 800') && st.slider === '16' && st.num === '16' && st.chipPressed === 'true'
  && st.xchips.join() === 'x 0,x 816,x 1.432', JSON.stringify(st));

// ---------- slider digeser ke 8: hidup tanpa chip ----------
await actAndPreview(`(() => { const r=document.querySelector('[name=padding]'); r.value='8';
  r.dispatchEvent(new Event('input',{bubbles:true})); r.dispatchEvent(new Event('change',{bubbles:true})); })()`);
st = await evalJs(`(() => ({ insight: document.querySelector('.preview-insight').textContent.replace(/\\s+/g,' '),
  num: document.querySelector('[data-thumb-slider] [data-num]').value,
  chip8: document.querySelector('[data-number-preset="padding"][data-number-value="8"]').getAttribute('aria-pressed') }))()`);
check('slider 8: readout 2.416×800 + angka/chip sinkron', st.insight.includes('Hasil ekspor 2.416 × 800') && st.num === '8' && st.chip8 === 'true', JSON.stringify(st));

// ---------- BottomSheet: buka dari actionbar, padding 4 + format JPEG di sheet ----------
await evalJs(`document.querySelector('.arrange-atur').click()`);
await sleep(500);
st = await evalJs(`(() => ({ open: document.querySelector('[data-sheet]').dataset.open,
  sheetRect: (() => { const r=document.querySelector('[data-sheet-panel]').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; })() }))()`);
check('sheet terbuka dari tombol Atur sprite', st.open === '1' && st.sheetRect[0] > 0 && st.sheetRect[0] < 844, JSON.stringify(st));
await evalJs(`document.querySelector('[data-sheet-panel]').scrollIntoView()`);
await sleep(400);
let cap = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(join(SHOTS, 'sprite-sheet-generator-sheet-mobile.png'), Buffer.from(cap.result.data, 'base64'));
await actAndPreview(`document.querySelector('[data-number-preset="padding"][data-number-value="4"]').click()`);
await actAndPreview(`document.querySelector('[data-choice-for="format"][data-choice-value="image/jpeg"]').click()`);
check('JPEG: catatan ruang kosong terisi hitam jujur', (await insightText()).includes('terisi hitam'), await insightText());
await actAndPreview(`document.querySelector('[data-choice-for="format"][data-choice-value="image/png"]').click()`);
await evalJs(`document.querySelector('[data-sheet-close]').click()`);
await sleep(450);
check('padding 4 dari sheet: readout ekspor 2.408×800', (await insightText()).includes('Hasil ekspor 2.408 × 800'), await insightText());

// ---------- ekspor: sheet + atlas persis geometri pratinjau ----------
await proses();
let out = await SAMPLE(`document.querySelector('.outputs img').src`,
  [[400/2408,300/800],[1104/2408,400/800],[1908/2408,250/800],[802/2408,400/800],[400/2408,700/800],[1908/2408,700/800]]);
check('ekspor 2408×800: A/B/C di frame-nya, celah padding + bawah sprite pendek transparan',
  out.w === 2408 && out.h === 800 && near(out.px[0], RED) && near(out.px[1], GREEN) && near(out.px[2], BLUE)
  && out.px[3][3] === 0 && out.px[4][3] === 0 && out.px[5][3] === 0, JSON.stringify(out));
let prev = await SAMPLE(`document.querySelector('.preview-img').src`,
  [[400/2408,300/800],[1104/2408,400/800],[1908/2408,250/800],[400/2408,700/800]]);
check('pratinjau: komposisi sama dengan ekspor (fraksi frame sama)',
  near(prev.px[0], RED) && near(prev.px[1], GREEN) && near(prev.px[2], BLUE) && prev.px[3][3] === 0, JSON.stringify(prev));
let atlas = await evalJs(`(async () => {
  const a = [...document.querySelectorAll('.outputs a[download]')].find(e=>e.download==='atlas.json');
  const card = document.querySelector('.outputs .insight-card')?.textContent.replace(/\\s+/g,' ') || '';
  return { atlas: JSON.parse(await (await fetch(a.href)).text()), card,
    names: [...document.querySelectorAll('.outputs a[download]')].map(e=>e.download) };
})()`);
check('atlas.json persis: x 0/804/1408 + w/h tiap sprite',
  JSON.stringify(atlas.atlas) === JSON.stringify({
    'sprite-1': { x: 0, y: 0, w: 800, h: 600 },
    'sprite-2': { x: 804, y: 0, w: 600, h: 800 },
    'sprite-3': { x: 1408, y: 0, w: 1000, h: 500 },
  }) && atlas.names.includes('spritesheet.png'), JSON.stringify(atlas.atlas));
check('kartu peta posisi hasil: baris sprite + tombol salin CSS/JSON',
  atlas.card.includes('sprite-2') && atlas.card.includes('x 804') && atlas.card.includes('Salin CSS sprite') && atlas.card.includes('Salin atlas JSON'), atlas.card);

// ---------- ketuk-tukar 1<->3 ----------
await evalJs(`document.querySelectorAll('.reorder-main')[0].click()`); await sleep(350);
st = await evalJs(`(() => ({ pressed: document.querySelectorAll('.reorder-main')[0].getAttribute('aria-pressed'),
  selected: document.querySelectorAll('.reorder-item.swap-selected').length }))()`);
check('ketuk pertama memilih frame untuk ditukar', st.pressed === 'true' && st.selected === 1, JSON.stringify(st));
await actAndPreview(`document.querySelectorAll('.reorder-main')[2].click()`);
let names = await orderNames();
check('ketuk-tukar: urutan C-B-A + daftar frame mengikuti koordinat baru',
  names[0].includes('c-biru') && names[2].includes('a-merah')
  && (await insightText()).includes('1. c-biru.png') && (await insightText()).includes('x 1.608 · y 0 · 800 × 600'),
  names.join(' | '));

// ---------- seret Pointer Events: grip item ke-3 ke atas ----------
await evalJs(`(() => {
  const items = [...document.querySelectorAll('.reorder-item')];
  const grip = items[2].querySelector('.reorder-grip');
  const from = grip.getBoundingClientRect();
  const to = items[0].getBoundingClientRect();
  const opts = (y) => ({ pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, clientX: from.left + 20, clientY: y, bubbles: true, cancelable: true });
  grip.dispatchEvent(new PointerEvent('pointerdown', opts(from.top + 20)));
  grip.dispatchEvent(new PointerEvent('pointermove', opts(to.top + 10)));
  grip.dispatchEvent(new PointerEvent('pointerup', opts(to.top + 10)));
})()`);
await sleep(900);
names = await orderNames();
check('seret sentuh (Pointer Events): A naik ke posisi pertama', names[0].includes('a-merah') && names[1].includes('c-biru'), names.join(' | '));

// ---------- panah tetap jalan ----------
await actAndPreview(`document.querySelectorAll('.reorder-item')[0].querySelectorAll('.reorder-btn')[2].click()`);
names = await orderNames();
check('panah turun: urutan C-A-B', names[0].includes('c-biru') && names[1].includes('a-merah') && names[2].includes('b-hijau'), names.join(' | '));

// ---------- jepit padding lewat angka slider ----------
await evalJs(`(() => { const n=document.querySelector('[data-thumb-slider] [data-num]'); n.value='999';
  n.dispatchEvent(new Event('input',{bubbles:true})); n.dispatchEvent(new Event('change',{bubbles:true})); })()`);
await sleep(600);
st = await evalJs(`(() => ({ slider: document.querySelector('[name=padding]').value,
  num: document.querySelector('[data-thumb-slider] [data-num]').value }))()`);
check('padding 999 dijepit 64 di slider+angka (overlay=readout=engine)', st.slider === '64' && st.num === '64', JSON.stringify(st));
await actAndPreview(`document.querySelector('[data-number-preset="padding"][data-number-value="8"]').click()`);
check('urutan C-A-B padding 8: readout ekspor 2.416×800', (await insightText()).includes('Hasil ekspor 2.416 × 800'), await insightText());

// ---------- ekspor akhir sesudah tukar/seret/panah + CSS tersalin persis ----------
await proses();
out = await SAMPLE(`document.querySelector('.outputs img').src`,
  [[500/2416,250/800],[1408/2416,300/800],[2116/2416,400/800],[1004/2416,400/800]]);
check('ekspor akhir C-A-B 2416×800 piksel frame + celah transparan persis',
  out.w === 2416 && out.h === 800 && near(out.px[0], BLUE) && near(out.px[1], RED) && near(out.px[2], GREEN) && out.px[3][3] === 0,
  JSON.stringify(out));
atlas = await evalJs(`(async () => {
  const a = [...document.querySelectorAll('.outputs a[download]')].find(e=>e.download==='atlas.json');
  return JSON.parse(await (await fetch(a.href)).text());
})()`);
check('atlas akhir persis urutan baru: x 0/1008/1816',
  JSON.stringify(atlas) === JSON.stringify({
    'sprite-1': { x: 0, y: 0, w: 1000, h: 500 },
    'sprite-2': { x: 1008, y: 0, w: 800, h: 600 },
    'sprite-3': { x: 1816, y: 0, w: 600, h: 800 },
  }), JSON.stringify(atlas));
await send('Browser.grantPermissions', { origin: BASE, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }).catch(() => {});
const cssCopied = await evalJs(`(async () => {
  const btn = [...document.querySelectorAll('.outputs button')].find(e=>e.textContent.includes('Salin CSS sprite'));
  btn.click(); await new Promise(r=>setTimeout(r,350));
  return navigator.clipboard.readText().catch(e=>'ERR:'+e.message);
})()`);
check('CSS sprite tersalin persis koordinat atlas akhir',
  cssCopied.includes('.sprite-2 { width: 800px; height: 600px; background-position: -1008px -0px; }')
  && cssCopied.includes('.sprite-3 { width: 600px; height: 800px; background-position: -1816px -0px; }'),
  String(cssCopied).slice(0, 220));

await sleep(600);
st = await evalJs(`(() => { const img=document.querySelector('.preview-img').getBoundingClientRect();
  const ov=document.querySelector('.preview-overlay').getBoundingClientRect();
  const frames=[...document.querySelectorAll('.overlay-frame')].map(e=>e.getBoundingClientRect());
  return { dx: Math.abs(ov.left-img.left), dw: Math.abs(ov.width-img.width), dh: Math.abs(ov.height-img.height),
    lastRight: Math.abs(frames[2].right-img.right), firstLeft: Math.abs(frames[0].left-img.left) }; })()`);
check('outline frame menempel persis sheet pratinjau (≤2px)', st.dx<=2 && st.dw<=2 && st.dh<=2 && st.lastRight<=2 && st.firstLeft<=2, JSON.stringify(st));
await audit('sprite-sheet-generator');
await shots('sprite-sheet-generator');

// ---------- satu sprite: catatan jujur ----------
await goto('sprite-sheet-generator');
await MAKE([{ w: 800, h: 600, name: 'sendiri.png', blocks: true }]);
await ready();
st = await insightText();
check('satu sprite: catatan minimal 2 sprite tampil', st.includes('minimal 2 sprite'), st);

console.log(`\nRETRO-17 smoke: ${results.filter(Boolean).length}/${results.length} lulus`);
ws.close(); proc.kill(); server.close();
