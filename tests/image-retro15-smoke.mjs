// Smoke CDP RETRO-15 sisa gambar B-2 (390px terisi + screenshot desktop/mobile).
// Re-review design-fix f0cd0ef: overlay+readout splitter/slicer sudah ada
// tapi geometri sisa tepi tidak jujur & cap 12/24 menyimpang dari engine;
// galeri ICO/tangga png-to-ico dibatasi 96px; ICO/BMP belum auto-run.
// Pakai sesudah build: node tests/image-retro14-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/retro-15');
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
await goto('image-splitter');
await MAKE([{ w: 801, h: 601, name: 'grid.png', blocks: true }]);
await ready();
await waitFor(`document.querySelectorAll('.overlay-cell').length===9`, 30000, 'grid 3x3');
let sp = await evalJs(`(() => ({ cells: document.querySelectorAll('.overlay-cell').length,
  badges: document.querySelectorAll('.overlay-cell b').length,
  remY: !!document.querySelector('.overlay-remainder-y'), remX: !!document.querySelector('.overlay-remainder:not(.overlay-remainder-y)'),
  insight: document.querySelector('.preview-insight').textContent.replace(/\\s+/g,' ') }))()`);
check('splitter: grid bernomor 3x3 + tile persis 267×200 + arsir sisa bawah', sp.cells === 9 && sp.badges === 9 && sp.remY && !sp.remX && sp.insight.includes('Tile persis 267 × 200') && sp.insight.includes('Sisa tepi 0 px kanan · 1 px bawah'), JSON.stringify(sp));
await evalJs(`document.querySelector('[data-step-for="cols"][data-step-dir="1"]').click()`);
await waitFor(`document.querySelectorAll('.overlay-cell').length===12`, 30000, 'stepper kolom 4');
sp = await evalJs(`(() => ({ insight: document.querySelector('.preview-insight').textContent.replace(/\\s+/g,' '),
  remX: !!document.querySelector('.overlay-remainder:not(.overlay-remainder-y)') }))()`);
check('splitter: stepper menggambar ulang + readout 12 tile 200×200 sisa kanan', sp.insight.includes('12 tile') && sp.insight.includes('Tile persis 200 × 200') && sp.remX, JSON.stringify(sp));
await evalJs(`(() => { const el=document.querySelector('[name=cols]'); el.value='99';
  el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); })()`);
await sleep(400);
check('splitter: ketik 99 dijepit 12 (overlay=readout=engine)', await evalJs(`document.querySelector('[name=cols]').value==='12' && document.querySelectorAll('.overlay-cell').length===36`));
await evalJs(`document.querySelector('[data-number-preset="rows"][data-number-value="2"]').click();
  document.querySelector('[data-number-preset="cols"][data-number-value="2"]').click()`);
await ready();
await evalJs(`document.querySelector('.run').click()`);
await waitFor(`document.querySelectorAll('.outputs figure a[download]').length>=4`, 60000, 'hasil splitter');
let spOut = await evalJs(`(() => { const img=document.querySelector('.outputs figure img');
  return { n: document.querySelectorAll('.outputs figure').length, w: img.naturalWidth, h: img.naturalHeight }; })()`);
check('splitter: Proses 4 tile 400×300 persis readout', spOut.n === 4 && spOut.w === 400 && spOut.h === 300, JSON.stringify(spOut));
await audit('image-splitter'); await shots('image-splitter');

// ---------- sprite-slicer ----------
await goto('sprite-slicer');
await MAKE([{ w: 800, h: 600, name: 'sheet.png', blocks: true }]);
await ready();
await waitFor(`document.querySelectorAll('.overlay-cell').length===108`, 30000, 'grid sprite 12x9');
let sl = await evalJs(`(() => ({ cells: document.querySelectorAll('.overlay-cell').length,
  insight: document.querySelector('.preview-insight').textContent.replace(/\\s+/g,' ') }))()`);
check('slicer: overlay 108 sel + readout 12×9 sisa 32/24', sl.cells === 108 && sl.insight.includes('12 × 9 = 108 sprite utuh') && sl.insight.includes('Sisa tepi 32 px'), JSON.stringify(sl));
await evalJs(`document.querySelector('[data-number-preset="cellWidth"][data-number-value="32"]').click()`);
await waitFor(`document.querySelector('.preview-insight').textContent.includes('25 × 9 = 225')`, 30000, 'preset sel 32');
check('slicer: preset 32 menggambar ulang 225 sel (cap lama 24 kolom hilang)', await evalJs(`document.querySelectorAll('.overlay-cell').length===225`));
await evalJs(`(() => { for (const n of ['cellWidth','cellHeight']) { const el=document.querySelector('[name='+n+']');
  el.value='16'; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); } })()`);
await waitFor(`!!document.querySelector('.overlay-lines')`, 30000, 'garis pola sel raksasa');
sl = await evalJs(`(() => ({ lines: !!document.querySelector('.overlay-lines'),
  insight: document.querySelector('.preview-insight').textContent.replace(/\\s+/g,' ') }))()`);
check('slicer: sel 16 = 50×37=1850 garis pola + readout persis', sl.lines && sl.insight.includes('50 × 37 = 1850 sprite utuh'), JSON.stringify(sl));
await evalJs(`(() => { const el=document.querySelector('[name=cellWidth]'); el.value='1024';
  el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); })()`);
await waitFor(`document.querySelector('.preview-insight').textContent.includes('tidak ada sprite utuh')`, 30000, 'sel raksasa 0 sprite');
check('slicer: sel > gambar = 0 sprite jujur, tanpa grid palsu', await evalJs(`document.querySelectorAll('.overlay-cell').length===0`));
await evalJs(`(() => { for (const n of ['cellWidth','cellHeight']) { const el=document.querySelector('[name='+n+']');
  el.value='200'; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); } })()`);
await ready();
await evalJs(`document.querySelector('.run').click()`);
await waitFor(`document.querySelectorAll('.outputs figure a[download]').length>=12`, 60000, 'hasil slicer');
check('slicer: Proses 12 sprite 200×200', await evalJs(`document.querySelectorAll('.outputs figure').length===12 && document.querySelector('.outputs figure img').naturalWidth===200`));
await audit('sprite-slicer'); await shots('sprite-slicer');

// ---------- ico-to-png ----------
await goto('ico-to-png');
await evalJs(`(async () => {
  const sizes=[16,32,48,256]; const layers=[];
  for (const size of sizes) { const cnv=document.createElement('canvas'); cnv.width=size; cnv.height=size;
    const cx=cnv.getContext('2d'); cx.fillStyle='#ea580c'; cx.beginPath(); cx.arc(size/2,size/2,size/2.4,0,7); cx.fill();
    cx.fillStyle='#fff'; cx.font='bold '+Math.max(9,size/2.6)+'px sans-serif'; cx.textAlign='center'; cx.fillText('I',size/2,size/1.55);
    layers.push(new Uint8Array(await (await new Promise(r=>cnv.toBlob(r,'image/png'))).arrayBuffer())); }
  const head=new DataView(new ArrayBuffer(6+16*sizes.length));
  head.setUint16(2,1,true); head.setUint16(4,sizes.length,true);
  let off=6+16*sizes.length;
  sizes.forEach((size,i)=>{ const e=6+16*i; head.setUint8(e,size===256?0:size); head.setUint8(e+1,size===256?0:size);
    head.setUint16(e+4,1,true); head.setUint16(e+6,32,true);
    head.setUint32(e+8,layers[i].length,true); head.setUint32(e+12,off,true); off+=layers[i].length; });
  const file=new File([head.buffer,...layers],'ikon.ico',{type:'image/x-icon'});
  const input=document.querySelector('.imgtool input[type=file]');
  const dt=new DataTransfer(); dt.items.add(file); input.files=dt.files;
  input.dispatchEvent(new Event('change',{bubbles:true}));
})()`);
await waitFor(`document.querySelector('.status').textContent.startsWith('Selesai')`, 90000, 'ico auto-run selesai');
let ico = await evalJs(`(() => ({ run: !!document.querySelector('.run'),
  previewVisible: !document.querySelector('.preview').hidden,
  tiles: [...document.querySelectorAll('img[data-true-size]')].map(img=>({size:Number(img.dataset.trueSize),rendered:Math.round(img.getBoundingClientRect().width)})),
  labels: document.querySelector('.preview-insight').textContent.replace(/\\s+/g,' '),
  dl: document.querySelector('.outputs a[download]')?.download || '' }))()`);
check('ico-to-png: auto-run tanpa Proses + galeri ukuran asli 16/32/48/256 + ZIP', !ico.run && ico.previewVisible && ico.tiles.length === 4 && ico.tiles.every(t => t.rendered === t.size) && ico.labels.includes('256 × 256') && ico.dl.endsWith('.zip'), JSON.stringify(ico));
await audit('ico-to-png'); await shots('ico-to-png', '.imgtool .size-gallery');

// ---------- png-to-ico ----------
await goto('png-to-ico');
await MAKE([{ w: 512, h: 512, name: 'ikon.png', alpha: true }]);
await waitFor(`document.querySelector('.status').textContent.startsWith('Selesai')`, 90000, 'png-ico auto-run selesai');
let p2i = await evalJs(`(() => ({ run: !!document.querySelector('.run'),
  previewVisible: !document.querySelector('.preview').hidden,
  tiles: [...document.querySelectorAll('img[data-true-size]')].map(img=>({size:Number(img.dataset.trueSize),rendered:Math.round(img.getBoundingClientRect().width)})),
  insight: document.querySelector('.preview-insight').textContent.replace(/\\s+/g,' '),
  dl: document.querySelector('.outputs a[download]')?.download || '' }))()`);
check('png-to-ico: auto-run + tangga ukuran asli 16→256 + badge sumber + .ico', !p2i.run && p2i.previewVisible && p2i.tiles.length === 7 && p2i.tiles.every(t => t.rendered === t.size) && p2i.tiles[6].size === 256 && p2i.insight.includes('Sumber 512 × 512') && p2i.dl.endsWith('.ico'), JSON.stringify(p2i));
await audit('png-to-ico'); await shots('png-to-ico', '.imgtool .size-gallery');

// ---------- bmp-converter ----------
await goto('bmp-converter');
await MAKE([{ w: 400, h: 300, name: 'foto.png' }]);
await waitFor(`document.querySelector('.status').textContent.startsWith('Selesai')`, 90000, 'bmp auto-run selesai');
let bmp = await evalJs(`(() => ({ run: !!document.querySelector('.run'),
  previewVisible: !document.querySelector('.preview').hidden,
  insight: document.querySelector('.preview-insight').textContent.replace(/\\s+/g,' '),
  dl: document.querySelector('.outputs a[download]')?.download || '',
  summary: document.querySelector('.imgtool').textContent.replace(/\\s+/g,' ') }))()`);
check('bmp: auto-run PNG→BMP + badge PNG 400×300 + estimasi + delta ringkasan', !bmp.run && bmp.previewVisible && bmp.insight.includes('PNG') && bmp.insight.includes('400 × 300 px') && bmp.insight.includes('Perkiraan BMP') && bmp.dl.endsWith('.bmp') && bmp.summary.includes('Bertambah'), JSON.stringify({ ...bmp, summary: bmp.summary.slice(0, 200) }));
await evalJs(`document.querySelector('[data-choice-for="to"][data-choice-value="png"]').click()`);
await waitFor(`document.querySelector('.preview-note').textContent.includes('bukan file BMP')`, 30000, 'arah salah catatan jujur');
check('bmp: toggle arah salah = catatan jujur, engine tidak dijalankan', await evalJs(`document.querySelector('.status').textContent.includes('tidak cocok')`));
await evalJs(`document.querySelector('[data-choice-for="to"][data-choice-value="bmp"]').click()`);
await waitFor(`document.querySelector('.status').textContent.startsWith('Selesai')`, 90000, 'bmp auto-run ulang');
check('bmp: toggle balik auto-run lagi', true);
// Berkas BMP asli (dari hasil di atas): arah harus menyesuaikan sendiri ke PNG.
await evalJs(`(async () => { const a=document.querySelector('.outputs a[download]');
  const blob=await (await fetch(a.href)).blob();
  [...document.querySelectorAll('button')].filter(b=>b.textContent==='Hapus').forEach(b=>b.click());
  const file=new File([blob],'masuk.bmp',{type:'image/bmp'});
  const input=document.querySelector('.imgtool input[type=file]');
  const dt=new DataTransfer(); dt.items.add(file); input.files=dt.files;
  input.dispatchEvent(new Event('change',{bubbles:true})); })()`);
await waitFor(`document.querySelector('.outputs a[download]')?.download.endsWith('.png') && document.querySelector('.status').textContent.startsWith('Selesai')`, 90000, 'bmp masuk auto PNG');
bmp = await evalJs(`(() => ({ to: document.querySelector('[name=to]').value,
  status: document.querySelector('.status').textContent,
  insight: document.querySelector('.preview-insight').textContent.replace(/\\s+/g,' '),
  dl: document.querySelector('.outputs a[download]')?.download || '' }))()`);
check('bmp: berkas BMP arah menyesuaikan ke PNG + badge BMP + hasil PNG', bmp.to === 'png' && bmp.insight.includes('BMP') && bmp.insight.includes('400 × 300 px') && bmp.dl.endsWith('.png'), JSON.stringify(bmp));
await audit('bmp-converter'); await shots('bmp-converter');

console.log(`\nRETRO-15 smoke: ${results.filter(Boolean).length}/${results.length} lolos`);
ws.close(); proc.kill(); server.close();
