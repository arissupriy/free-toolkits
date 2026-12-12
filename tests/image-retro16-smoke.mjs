// Smoke CDP RETRO-16 image-collage (390px terisi + screenshot desktop/mobile).
// Re-review design-fix f0cd0ef: pratinjau hidup + panel urutan seret HTML5/panah
// + chip gap + glyph layout SUDAH ADA; sisa asli: seret sentuh Pointer Events +
// ketuk-tukar, BottomSheet mobile, readout ekspor persis (chip lama = dimensi
// pratinjau), slot bernomor, field target relevan saja, jepit gap/target.
// Pakai sesudah build: node tests/image-retro16-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/retro-16');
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
  await evalJs(`document.querySelector('${sel}').scrollIntoView({block:'start'})`); await sleep(550);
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
    px: ${JSON.stringify(pts)}.map(([fx,fy]) => [...cx.getImageData(Math.min(cnv.width-1,Math.floor(fx*cnv.width)), Math.min(cnv.height-1,Math.floor(fy*cnv.height)),1,1).data].slice(0,3)) };
})()`);
const near = (px, rgb, tol = 24) => px.every((v, i) => Math.abs(v - rgb[i]) <= tol);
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

// ---------- horizontal bawaan: readout ekspor persis + slot bernomor ----------
await goto('image-collage');
await MAKE_SOLID();
await ready();
await waitFor(`document.querySelectorAll('.overlay-slot').length===3`, 30000, 'slot overlay 3');
let st = await evalJs(`(() => ({
  insight: document.querySelector('.preview-insight').textContent.replace(/\\s+/g,' '),
  badges: [...document.querySelectorAll('.overlay-slot b')].map(e=>e.textContent),
  previewW: document.querySelector('.preview-img').naturalWidth,
  previewH: document.querySelector('.preview-img').naturalHeight,
  heightVisible: !!document.querySelector('[name=height]').offsetParent,
  widthVisible: !!document.querySelector('[name=width]').offsetParent,
  gripDraggable: document.querySelector('.reorder-grip').draggable,
  sheetToggleVisible: getComputedStyle(document.querySelector('[data-sheet-toggle]')).display !== 'none',
  fieldsInSheet: !!document.querySelector('[data-sheet-panel] .fields'),
  reorderInSheet: !!document.querySelector('[data-sheet-panel] .reorder-panel'),
  aturVisible: !!document.querySelector('.collage-atur') && getComputedStyle(document.querySelector('.collage-atur')).display !== 'none',
}))()`);
check('horizontal: readout ekspor persis 2.466×600 (bukan dimensi pratinjau)', st.insight.includes('Hasil ekspor 2.466 × 600'), st.insight);
check('horizontal: slot bernomor 1-3 + daftar slot per berkas', st.badges.join() === '1,2,3' && st.insight.includes('800 × 600') && st.insight.includes('450 × 600') && st.insight.includes('1.200 × 600'), JSON.stringify(st.badges));
check('horizontal: rasio pratinjau = rasio ekspor', Math.abs(st.previewW / st.previewH - 2466 / 600) < 0.02, `${st.previewW}x${st.previewH}`);
check('field relevan saja: tinggi tampil, lebar sembunyi (horizontal)', st.heightVisible && !st.widthVisible, JSON.stringify(st));
check('seret bukan HTML5 DnD lagi (Pointer Events)', st.gripDraggable === false);
check('BottomSheet mobile: toggle+Atur tampil, urutan+pengaturan di dalam sheet', st.sheetToggleVisible && st.fieldsInSheet && st.reorderInSheet && st.aturVisible, JSON.stringify(st));

// ---------- gap chip hidup ----------
await actAndPreview(`document.querySelector('[data-number-preset="gap"][data-number-value="32"]').click()`);
check('gap 32: readout ekspor 2.514×600', (await insightText()).includes('Hasil ekspor 2.514 × 600'), await insightText());

// ---------- BottomSheet: buka dari actionbar, ganti layout+bg di dalam sheet ----------
await evalJs(`document.querySelector('.collage-atur').click()`);
await sleep(500);
st = await evalJs(`(() => ({ open: document.querySelector('[data-sheet]').dataset.open,
  sheetRect: (() => { const r=document.querySelector('[data-sheet-panel]').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; })() }))()`);
check('sheet terbuka dari tombol Atur (meluncur dari bawah)', st.open === '1' && st.sheetRect[0] > 0 && st.sheetRect[0] < 844, JSON.stringify(st));
await evalJs(`document.querySelector('[data-sheet-panel]').scrollIntoView()`);
await sleep(400);
let cap = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(join(SHOTS, 'image-collage-sheet-mobile.png'), Buffer.from(cap.result.data, 'base64'));
await actAndPreview(`document.querySelector('[data-choice-for="layout"][data-choice-value="grid"]').click()`);
await actAndPreview(`document.querySelector('[data-color-for="background"][data-color-value="#f59e0b"]').click()`);
await evalJs(`document.querySelector('[data-sheet-close]').click()`);
await sleep(450);
st = await evalJs(`(() => ({
  insight: document.querySelector('.preview-insight').textContent.replace(/\\s+/g,' '),
  widthVisible: !!document.querySelector('[name=width]').offsetParent,
  heightVisible: !!document.querySelector('[name=height]').offsetParent,
  widthLabel: document.querySelector('[name=width]').closest('.field-block').querySelector('.field-block-label').textContent,
  slots: document.querySelectorAll('.overlay-slot').length,
}))()`);
check('grid: readout 2×2 sel, ekspor 1.232×1.232, field sel relevan', st.insight.includes('Hasil ekspor 1.232 × 1.232') && st.insight.includes('2 kolom × 2 baris') && st.widthVisible && !st.heightVisible && st.widthLabel.includes('sel'), JSON.stringify(st));
check('grid: catatan pangkas tengah jujur', st.insight.includes('dipangkas tengah'), st.insight);

// ---------- ekspor grid: piksel slot/gap/sel kosong = komposisi pratinjau ----------
await proses();
let out = await SAMPLE(`document.querySelector('.outputs img').src`,
  [[300/1232,300/1232],[932/1232,300/1232],[300/1232,932/1232],[932/1232,932/1232],[616/1232,300/1232]]);
check('ekspor grid 1232×1232: A/B/C di slotnya, sel kosong+gaps = latar amber',
  out.w === 1232 && out.h === 1232 && near(out.px[0], RED) && near(out.px[1], GREEN) && near(out.px[2], BLUE) && near(out.px[3], AMBER) && near(out.px[4], AMBER),
  JSON.stringify(out));
let prev = await SAMPLE(`document.querySelector('.preview-img').src`,
  [[300/1232,300/1232],[932/1232,300/1232],[300/1232,932/1232],[932/1232,932/1232]]);
check('pratinjau grid: komposisi sama dengan ekspor (fraksi slot sama)',
  near(prev.px[0], RED) && near(prev.px[1], GREEN) && near(prev.px[2], BLUE) && near(prev.px[3], AMBER), JSON.stringify(prev));

// ---------- vertikal + gap 8 ----------
await actAndPreview(`document.querySelector('[data-choice-for="layout"][data-choice-value="vertical"]').click()`);
await actAndPreview(`document.querySelector('[data-number-preset="gap"][data-number-value="8"]').click()`);
check('vertikal: readout ekspor 600×1.566', (await insightText()).includes('Hasil ekspor 600 × 1.566'), await insightText());
await proses();
out = await SAMPLE(`document.querySelector('.outputs img').src`, [[.5,225/1566],[.5,858/1566],[.5,1416/1566],[.5,454/1566]]);
check('ekspor vertikal: urutan A-B-C + gap amber di antara slot',
  out.w === 600 && out.h === 1566 && near(out.px[0], RED) && near(out.px[1], GREEN) && near(out.px[2], BLUE) && near(out.px[3], AMBER), JSON.stringify(out));

// ---------- ketuk-tukar 1<->3 ----------
await evalJs(`document.querySelectorAll('.reorder-main')[0].click()`); await sleep(350);
st = await evalJs(`(() => ({ pressed: document.querySelectorAll('.reorder-main')[0].getAttribute('aria-pressed'),
  selected: document.querySelectorAll('.reorder-item.swap-selected').length }))()`);
check('ketuk pertama memilih slot untuk ditukar', st.pressed === 'true' && st.selected === 1, JSON.stringify(st));
await actAndPreview(`document.querySelectorAll('.reorder-main')[2].click()`);
let names = await orderNames();
check('ketuk-tukar: urutan jadi C-B-A + slot readout mengikuti', names[0].includes('c-biru') && names[2].includes('a-merah')
  && (await insightText()).includes('1. c-biru.png'), names.join(' | '));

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

// ---------- jepit gap/target ----------
await evalJs(`(() => { const el=document.querySelector('[name=gap]'); el.value='-50';
  el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); })()`);
await sleep(500);
check('gap -50 dijepit 0 di field (overlay=readout=engine)', await evalJs(`document.querySelector('[name=gap]').value==='0'`));
await actAndPreview(`document.querySelector('[data-choice-for="layout"][data-choice-value="horizontal"]').click()`);
await evalJs(`(() => { const el=document.querySelector('[name=height]'); el.value='99999';
  el.dispatchEvent(new Event('change',{bubbles:true})); })()`);
await sleep(300);
check('tinggi 99999 dijepit 2048', await evalJs(`document.querySelector('[name=height]').value==='2048'`));
await actAndPreview(`(() => { const h=document.querySelector('[name=height]'); h.value='600';
  h.dispatchEvent(new Event('input',{bubbles:true})); h.dispatchEvent(new Event('change',{bubbles:true}));
  document.querySelector('[data-number-preset="gap"][data-number-value="8"]').click(); })()`);
check('horizontal urutan C-A-B: readout ekspor 2.466×600', (await insightText()).includes('Hasil ekspor 2.466 × 600'), await insightText());
await proses();
out = await SAMPLE(`document.querySelector('.outputs img').src`, [[600/2466,.5],[1608/2466,.5],[2237/2466,.5],[1204/2466,.5]]);
check('ekspor horizontal sesudah tukar/seret/panah: C-A-B persis, gap amber',
  out.w === 2466 && out.h === 600 && near(out.px[0], BLUE) && near(out.px[1], RED) && near(out.px[2], GREEN) && near(out.px[3], AMBER), JSON.stringify(out));

await sleep(600);
st = await evalJs(`(() => { const img=document.querySelector('.preview-img').getBoundingClientRect();
  const ov=document.querySelector('.preview-overlay').getBoundingClientRect();
  const slots=[...document.querySelectorAll('.overlay-slot')].map(e=>e.getBoundingClientRect());
  return { dx: Math.abs(ov.left-img.left), dw: Math.abs(ov.width-img.width), dh: Math.abs(ov.height-img.height),
    lastRight: Math.abs(slots[2].right-img.right) }; })()`);
check('overlay slot menempel persis gambar pratinjau (≤2px)', st.dx<=2 && st.dw<=2 && st.dh<=2 && st.lastRight<=2, JSON.stringify(st));
await audit('image-collage');
await shots('image-collage');

// ---------- satu gambar: catatan jujur ----------
await goto('image-collage');
await MAKE([{ w: 800, h: 600, name: 'sendiri.png', blocks: true }]);
await ready();
st = await insightText();
check('satu gambar: catatan minimal 2 gambar tampil', st.includes('minimal 2 gambar'), st);

console.log(`\nRETRO-16 smoke: ${results.filter(Boolean).length}/${results.length} lulus`);
ws.close(); proc.kill(); server.close();
