// Smoke CDP RETRO-14 sisa gambar B-1 (390px terisi + screenshot desktop/mobile).
// Re-review design-fix f0cd0ef: yang sudah ada dibuktikan, sisa asli diuji:
// kunci rasio+target per berkas, favicon ukuran asli, readout dimensi Base64,
// batang proporsional+toast palet, sudut bebas rotator, papan catur sumber.
// Pakai sesudah build: node tests/image-retro14-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/retro-14');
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
  const run=root.querySelector('.run');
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

// ---------- bulk-image-resizer ----------
await goto('bulk-image-resizer');
await MAKE([{ w: 800, h: 600, name: 'lebar.png' }, { w: 600, h: 800, name: 'tegak.png' }]);
await ready();
await evalJs(`document.querySelector('[data-number-preset="width"][data-number-value="1024"]').click()`);
await waitFor(`document.querySelector('.batch-dims')?.textContent.includes('1024×1365')`, 30000, 'target per berkas');
let rz = await evalJs(`(() => ({ w: document.querySelector('[name=width]').value, h: document.querySelector('[name=height]').value,
  lock: document.querySelector('.aspect-lock').checked,
  batch: document.querySelector('.batch-dims').textContent.replace(/\\s+/g,' '),
  overlay: document.querySelector('.overlay-target span')?.textContent || '' }))()`);
check('resizer: preset 1024 + kunci rasio + target per berkas + overlay', rz.w === '1024' && rz.h === '0' && rz.lock && rz.batch.includes('800×600 → 1024×768') && rz.batch.includes('600×800 → 1024×1365') && rz.overlay.includes('1024 × 768'), JSON.stringify(rz));
await evalJs(`document.querySelector('.aspect-lock').click()`);
await sleep(400);
rz = await evalJs(`(() => ({ w: document.querySelector('[name=width]').value, h: document.querySelector('[name=height]').value }))()`);
check('resizer: kunci mati mengisi target persis', rz.w === '1024' && rz.h === '768', JSON.stringify(rz));
await evalJs(`(() => { const h=document.querySelector('[name=height]'); h.value='500'; h.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(300);
check('resizer: target persis bebas diubah', await evalJs(`document.querySelector('[name=width]').value==='1024' && document.querySelector('[name=height]').value==='500'`));
await evalJs(`document.querySelector('.aspect-lock').click()`);
await sleep(300);
check('resizer: kunci hidup lagi melepas tinggi ke otomatis', await evalJs(`document.querySelector('[name=height]').value==='0'`));
await ready();
await evalJs(`document.querySelector('.run').click()`);
await waitFor(`document.querySelectorAll('.outputs figure a[download]').length>=2`, 60000, 'hasil resizer');
check('resizer: Proses 2 unduhan', true);
await audit('bulk-image-resizer'); await shots('bulk-image-resizer');

// ---------- favicon-generator ----------
await goto('favicon-generator');
await MAKE([{ w: 512, h: 512, name: 'ikon.png', alpha: true }]);
await waitFor(`document.querySelectorAll('img[data-true-size]').length>=6`, 30000, 'galeri ukuran asli sejak pilih');
let fv = await evalJs(`(() => [...document.querySelectorAll('img[data-true-size]')].map(img => ({
  size: Number(img.dataset.trueSize), rendered: Math.round(img.getBoundingClientRect().width),
  checker: getComputedStyle(img).backgroundImage.includes('repeating-conic') })))()`);
check('favicon: grid ukuran asli 16/32/48/180/192/512 papan catur', fv.length === 6 && fv.every(x => x.rendered === x.size && x.checker), JSON.stringify(fv));
check('favicon: mockup tab+layar utama', await evalJs(`!!document.querySelector('.browser-tab img') && !!document.querySelector('.phone-mock img')`));
await ready();
await evalJs(`document.querySelector('.run').click()`);
await waitFor(`document.querySelector('.outputs figure a[download]')`, 60000, 'paket favicon');
check('favicon: Proses paket terunduh', true, await evalJs(`document.querySelector('.outputs figure a[download]').download`));
await audit('favicon-generator'); await shots('favicon-generator', '.imgtool .size-gallery');

// ---------- base64-to-image ----------
await goto('base64-to-image');
await evalJs(`(async () => { const cnv=document.createElement('canvas'); cnv.width=320; cnv.height=240;
  const cx=cnv.getContext('2d'); cx.fillStyle='#059669'; cx.fillRect(0,0,320,240);
  cx.fillStyle='#fff'; cx.font='bold 40px sans-serif'; cx.fillText('B64', 30, 70);
  const ta=document.querySelector('.b64-input'); ta.value=cnv.toDataURL('image/png');
  ta.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await waitFor(`document.querySelector('.b64-status').textContent.includes('320 × 240')`, 30000, 'readout dimensi b64');
await ready();
let b64 = await evalJs(`(() => ({ status: document.querySelector('.b64-status').textContent,
  insight: document.querySelector('.preview-insight').textContent.replace(/\\s+/g,' ') }))()`);
check('base64: tempel decode hidup + readout format/dimensi/ukuran', b64.status.includes('PNG') && b64.status.includes('320 × 240') && b64.insight.includes('320 × 240'), JSON.stringify(b64));
await evalJs(`document.querySelector('.run').click()`);
await waitFor(`document.querySelector('.outputs figure a[download]')`, 60000, 'hasil b64');
await evalJs(`(() => { const ta=document.querySelector('.b64-input'); ta.value=''; ta.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await waitFor(`document.querySelector('.preview').hidden`, 30000, 'kosong membersihkan antrean');
check('base64: kosongkan textarea membersihkan pratinjau basi', true);
await evalJs(`(async () => { const cnv=document.createElement('canvas'); cnv.width=320; cnv.height=240;
  const cx=cnv.getContext('2d'); cx.fillStyle='#059669'; cx.fillRect(0,0,320,240);
  cx.fillStyle='#fff'; cx.font='bold 40px sans-serif'; cx.fillText('B64', 30, 70);
  const ta=document.querySelector('.b64-input'); ta.value=cnv.toDataURL('image/png');
  ta.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await ready();
await audit('base64-to-image'); await shots('base64-to-image');

// ---------- color-palette-extractor ----------
await goto('color-palette-extractor');
await MAKE([{ w: 600, h: 400, name: 'blok.png', blocks: true }]);
await ready();
await waitFor(`document.querySelectorAll('.preview-meta .swatch').length>=2`, 30000, 'swatch awal');
const before = await evalJs(`document.querySelectorAll('.preview-meta .swatch').length`);
await evalJs(`(() => { const el=document.querySelector('[name=count]'); el.value='4';
  el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); })()`);
await waitFor(`document.querySelectorAll('.preview-meta .swatch').length===4`, 60000, 'ekstraksi hidup count=4');
let pal = await evalJs(`(() => ({ before: ${before},
  strip: document.querySelectorAll('.palette-strip i').length,
  stripW: [...document.querySelectorAll('.palette-strip i')].map(i=>parseFloat(i.style.width)),
  bars: [...document.querySelectorAll('.swatch-bar i')].map(i=>parseFloat(i.style.width)) }))()`);
check('palet: slider count hidup + strip & batang proporsional', pal.strip === 4 && pal.bars.length === 4 && pal.stripW.every(w => w > 0) && Math.abs(pal.stripW.reduce((a, b) => a + b, 0) - 100) < 6, JSON.stringify(pal));
await evalJs(`document.querySelector('.preview-meta .swatch').click()`);
await waitFor(`!document.querySelector('.img-toast').hidden && document.querySelector('.img-toast').textContent.includes('tersalin')`, 10000, 'toast salin hex');
await sleep(1800);
let pal2 = await evalJs(`(() => ({ toast: document.querySelector('.img-toast').textContent,
  swatchChildren: document.querySelector('.preview-meta .swatch').children.length,
  hex: document.querySelector('.preview-meta .swatch strong')?.textContent || '' }))()`);
check('palet: ketuk swatch toast hex + isi swatch utuh', pal2.toast.includes(pal2.hex) && pal2.swatchChildren >= 4, JSON.stringify(pal2));
await audit('color-palette-extractor'); await shots('color-palette-extractor');

// ---------- image-rotator ----------
await goto('image-rotator');
await MAKE([{ w: 800, h: 600, name: 'putar.png' }]);
await ready();
await evalJs(`document.querySelector('[data-rotate-step="90"]').click()`);
await sleep(300);
check('rotator: ketuk +90 dari 90 ke 180', await evalJs(`document.querySelector('[name=angle]').value==='180'`));
await evalJs(`document.querySelector('[data-rotate-step="90"]').click()`);
await sleep(300);
check('rotator: ketuk +90 membungkus ke -90', await evalJs(`document.querySelector('[name=angle]').value==='-90'`));
let approx = await evalJs(`(() => { const el=document.querySelector('[name=angle]'); el.value='30';
  el.dispatchEvent(new Event('input',{bubbles:true}));
  const img=document.querySelector('.preview-img');
  return { transform: img.style.transform, visible: !img.hidden }; })()`);
check('rotator: slider sudut bebas transform seketika', approx.visible && approx.transform.includes('rotate(30deg)'), JSON.stringify(approx));
await waitFor(`document.querySelector('.preview-insight').textContent.includes('993 × 920')`, 60000, 'readout bbox 30°');
await ready();
await evalJs(`document.querySelector('.run').click()`);
await waitFor(`document.querySelector('.outputs figure img')?.naturalWidth===993`, 60000, 'ekspor bbox');
let rot = await evalJs(`(() => { const img=document.querySelector('.outputs figure img');
  return { w: img.naturalWidth, h: img.naturalHeight }; })()`);
check('rotator: ekspor 30° kanvas membesar 993×920 tak terpotong', rot.w === 993 && rot.h === 920, JSON.stringify(rot));
await audit('image-rotator'); await shots('image-rotator');

// ---------- png-transparency-bg ----------
await goto('png-transparency-bg');
await MAKE([{ w: 600, h: 600, name: 'bening.png', alpha: true }]);
await ready();
let tr = await evalJs(`(() => ({ checkerVisible: !document.querySelector('.preview-img').hidden,
  baHidden: document.querySelector('.ba').hidden,
  insight: document.querySelector('.preview-insight').textContent.replace(/\\s+/g,' ') }))()`);
check('transparansi: papan catur sumber + % area bening', tr.checkerVisible && tr.baHidden && /% piksel transparan/.test(tr.insight), JSON.stringify(tr));
await evalJs(`[...document.querySelectorAll('.insight-actions button')].find(b=>b.textContent.includes('warna latar')).click()`);
await sleep(400);
check('transparansi: warna latar menampilkan BA ekspor', await evalJs(`!document.querySelector('.ba').hidden && document.querySelector('.preview-img').hidden`));
await evalJs(`document.querySelector('[data-color-value="#2563eb"]').click()`);
await ready();
await evalJs(`document.querySelector('.run').click()`);
await waitFor(`document.querySelector('.outputs figure a[download]')`, 60000, 'hasil transparansi');
check('transparansi: preset swatch + Proses unduhan', await evalJs(`document.querySelector('[name=background]').value==='#2563eb'`));
await audit('png-transparency-bg'); await shots('png-transparency-bg');

console.log(`\nRETRO-14 smoke: ${results.filter(Boolean).length}/${results.length} lolos`);
ws.close(); proc.kill(); server.close();
