// Smoke CDP RETRO-18 pengecualian mobile kelas A (390px terisi + screenshot).
// hex-viewer ketuk-awal/akhir + keyboard + chip lompat; markdown toolbar
// ikon satu baris; cropper numerik X/Y/W/H + handle 44px; QR bar mini
// lengket saat mengetik; pixelate persegi seret+numerik + undo.
// Semua interaksi Pointer Events sintetis (pointerType touch), tanpa mouse.
// Pakai sesudah build: node tests/retro18-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/retro-18');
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
async function waitFor(expr, timeout = 30000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if (await evalJs(`Boolean(${expr})`)) return true; await sleep(250); }
  throw new Error('timeout: ' + label);
}
await send('Page.enable'); await send('Runtime.enable');
async function setViewport(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: w < 600 ? 2 : 1, mobile: w < 600 }); await sleep(450); }
await setViewport(390, 844);
const results = [];
function check(name, ok, detail = '') { results.push(ok); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`); if (!ok) process.exitCode = 1; }
async function goto(slug, readyExpr) {
  await send('Page.navigate', { url: `${BASE}/tools/${slug}/` });
  await waitFor(`document.readyState==='complete' && (${readyExpr})`, 20000, slug);
  await sleep(700);
}
const audit = (rootSel, primarySel) => evalJs(`(() => { const root=document.querySelector('${rootSel}'); const bad=[];
  root.querySelectorAll('button,select,input,a.btn').forEach(el=>{
    if(el.type==='hidden'||el.type==='file'||el.type==='checkbox')return;
    const r=el.getBoundingClientRect(); if(!r.width&&!r.height)return;
    if(getComputedStyle(el).visibility==='hidden')return;
    if(r.height<43.5)bad.push((el.className||el.tagName)+'['+(el.getAttribute('aria-label')||el.textContent.trim().slice(0,16))+'] '+Math.round(r.width)+'x'+Math.round(r.height));});
  const run=document.querySelector('${primarySel}');
  return {bad, overflow:document.documentElement.scrollWidth-390,
    primaryH: run&&run.getBoundingClientRect().height?Math.round(run.getBoundingClientRect().height):0}; })()`);
async function checkAudit(slug, rootSel, primarySel) {
  const a = await audit(rootSel, primarySel);
  check(`${slug}: sentuh≥44 primer≥52 overflow0`, a.bad.length === 0 && a.overflow <= 0 && a.primaryH >= 52, JSON.stringify(a));
}
async function shots(slug, sel) {
  await evalJs(`(() => { const e=document.querySelector('${sel}'); window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 150); })()`);
  await sleep(550);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('${sel}').scrollIntoView()`);
  await sleep(600);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}
// Ketuk sentuh sintetis pada elemen (pointerdown+up di tengahnya).
const tap = (sel) => evalJs(`(() => { const el=document.querySelector('${sel}'); const r=el.getBoundingClientRect();
  const o={bubbles:true,pointerId:7,pointerType:'touch',clientX:r.left+r.width/2,clientY:r.top+r.height/2};
  el.dispatchEvent(new PointerEvent('pointerdown',o)); el.dispatchEvent(new PointerEvent('pointerup',o));
  el.click(); return true; })()`);
const injectImage = (rootSel, kind) => evalJs(`(async () => {
  const cnv=document.createElement('canvas'); cnv.width=800; cnv.height=600;
  const cx=cnv.getContext('2d');
  if ('${kind}'==='checker') { for(let y=0;y<600;y+=16)for(let x=0;x<800;x+=16){cx.fillStyle=((x+y)/16)%2?'#111':'#fff';cx.fillRect(x,y,16,16);} }
  else { const g=cx.createLinearGradient(0,0,800,600); g.addColorStop(0,'#e11d48'); g.addColorStop(.5,'#f59e0b'); g.addColorStop(1,'#2563eb');
    cx.fillStyle=g; cx.fillRect(0,0,800,600); cx.fillStyle='#fff'; cx.font='bold 64px sans-serif'; cx.fillText('UJI CROP',60,120); }
  const file=new File([await new Promise(r=>cnv.toBlob(r,'image/png'))],'uji.png',{type:'image/png'});
  const input=document.querySelector('${rootSel} input[type=file]');
  const dt=new DataTransfer(); dt.items.add(file); input.files=dt.files;
  input.dispatchEvent(new Event('change',{bubbles:true})); return true; })()`);

// ---------- hex-viewer ----------
await goto('hex-viewer', `document.querySelector('[data-file-tool="hex-viewer"]')`);
await evalJs(`document.querySelector('#hv-sample').click()`);
await waitFor(`document.querySelectorAll('.hv-cell[data-off]').length>32`, 10000, 'grid contoh');
await evalJs(`document.querySelector('#hv-sel-tap').click()`);
await tap('.hv-cell[data-off="8"]');
let readout = await evalJs(`document.querySelector('#hv-sel-readout').textContent`);
check('hex: ketuk pertama memasang jangkar', /Awal .* terpasang/.test(readout), readout);
await tap('.hv-cell[data-off="20"]');
await sleep(300);
readout = await evalJs(`document.querySelector('#hv-sel-readout').textContent`);
const insp = await evalJs(`document.querySelector('.hv-insp-head')?.textContent||''`);
check('hex: ketuk akhir menutup rentang 13 byte + inspektor', readout.includes('13 byte') && insp.includes('13 byte'), `${readout} | ${insp}`);
await evalJs(`(() => { const g=document.querySelector('#hv-grid'); g.focus();
  g.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true})); })()`);
await sleep(200);
readout = await evalJs(`document.querySelector('#hv-sel-readout').textContent`);
check('hex: panah kanan pindah satu byte', readout.includes('(1 byte)'), readout);
await evalJs(`document.querySelector('#hv-grid').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',shiftKey:true,bubbles:true}))`);
await sleep(200);
readout = await evalJs(`document.querySelector('#hv-sel-readout').textContent`);
check('hex: Shift+panah bawah memperluas 17 byte', readout.includes('17 byte'), readout);
await evalJs(`(() => { document.querySelector('#hv-pattern').value='DE AD BE EF'; document.querySelector('#hv-search').click(); })()`);
await waitFor(`document.querySelector('.hv-hit')`, 15000, 'chip hasil pencarian');
const chipH = await evalJs(`Math.round(document.querySelector('.hv-hit').getBoundingClientRect().height)`);
await evalJs(`document.querySelector('.hv-hit').click()`);
await sleep(400);
readout = await evalJs(`document.querySelector('#hv-sel-readout').textContent`);
check('hex: chip lompat ≥44px + ketuk melompat', chipH >= 44 && readout.includes('(1 byte)'), `chip ${chipH}px | ${readout}`);
await checkAudit('hex-viewer', '[data-file-tool="hex-viewer"]', '#hv-search');
await shots('hex-viewer', '[data-file-tool="hex-viewer"]');

// ---------- markdown-editor ----------
await goto('markdown-editor', `document.querySelector('.md-toolbar')`);
const tb = await evalJs(`(() => { const btns=[...document.querySelectorAll('.md-tool')];
  return { n: btns.length, tops: [...new Set(btns.map(b=>Math.round(b.getBoundingClientRect().top)))],
    hs: btns.map(b=>Math.round(b.getBoundingClientRect().height)),
    ws: btns.map(b=>Math.round(b.getBoundingClientRect().width)),
    labels: btns.map(b=>b.getAttribute('aria-label')),
    titles: btns.map(b=>b.title) }; })()`);
check('markdown: toolbar ikon 8 tombol satu baris 390px', tb.n === 8 && tb.tops.length === 1, JSON.stringify(tb));
check('markdown: tombol ≥44px aria-label+title Indonesia',
  tb.hs.every((h) => h >= 44) && tb.ws.every((w) => w >= 44)
  && tb.labels.join('|') === 'Tebal|Miring|Kode inline|Sisipkan tautan|Judul tingkat 2|Daftar berbutir|Kutipan|Sisipkan tabel'
  && tb.titles.join('|') === tb.labels.join('|'), JSON.stringify(tb.labels));
const beforeMd = await evalJs(`document.querySelector('[data-codepane] textarea').value.length`);
await evalJs(`document.querySelector('[data-insert="bold"]').click()`);
await sleep(400);
const afterMd = await evalJs(`document.querySelector('[data-codepane] textarea').value`);
check('markdown: ketuk ikon tebal menyisipkan **', afterMd.includes('**tebal**') && afterMd.length > beforeMd, afterMd.slice(0, 60));
await checkAudit('markdown-editor', '[data-dev-tool="markdown-editor"]', '#md-download');
await shots('markdown-editor', '[data-dev-tool="markdown-editor"]');

// ---------- image-cropper ----------
await goto('image-cropper', `document.querySelector('.cropper')`);
await injectImage('.cropper', 'grad');
await waitFor(`!document.querySelector('.nums').hidden`, 10000, 'field numerik crop');
let numsVal = await evalJs(`[...document.querySelectorAll('.cropper .num')].map(e=>e.value).join('/')`);
check('cropper: field X/Y/W/H terisi dari crop awal', numsVal === '80/60/640/480', numsVal);
const handle = await evalJs(`(() => { const r=document.querySelector('.cropper .handle').getBoundingClientRect(); return [Math.round(r.width),Math.round(r.height)]; })()`);
check('cropper: area sentuh handle 44x44', handle[0] >= 44 && handle[1] >= 44, handle.join('x'));
await evalJs(`(() => { const set=(k,v)=>{const e=document.querySelector('.cropper .num[data-k="'+k+'"]'); e.value=v; e.dispatchEvent(new Event('change',{bubbles:true}));};
  set('x',100); set('y',50); set('w',400); set('h',300); })()`);
await sleep(300);
let info = await evalJs(`document.querySelector('.cropper .info').textContent`);
numsVal = await evalJs(`[...document.querySelectorAll('.cropper .num')].map(e=>e.value).join('/')`);
check('cropper: ketik numerik menggerakkan crop persis', info.includes('400 x 300') && numsVal === '100/50/400/300', `${info} | ${numsVal}`);
await evalJs(`document.querySelector('.cropper .presets button[data-r="1"]').click()`);
await sleep(200);
info = await evalJs(`document.querySelector('.cropper .info').textContent`);
check('cropper: preset 1:1 persegi', /Hasil: (\d+) x \1 px/.test(info), info);
await evalJs(`(() => { const b=document.querySelector('.cropper .box'); b.focus();
  b.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true})); })()`);
await sleep(200);
const xAfterKey = await evalJs(`document.querySelector('.cropper .num[data-k="x"]').value`);
check('cropper: panah keyboard memindah 1px', Number(xAfterKey) >= 1, `x=${xAfterKey}`);
await checkAudit('image-cropper', '.cropper', '.cropper .export');
await shots('image-cropper', '.cropper');

// ---------- qr-code-generator ----------
await goto('qr-code-generator', `document.querySelector('#qr-mini-box svg')`);
let mini = await evalJs(`(() => { const m=document.querySelector('#qr-mini'); const r=m.getBoundingClientRect();
  return { display:getComputedStyle(m).display, pos:getComputedStyle(m).position, top:Math.round(r.top),
    cap:document.querySelector('#qr-mini-capacity').textContent,
    ver:document.querySelector('#qr-mini-version').textContent }; })()`);
check('qr: bar mini lengket tampil mobile + QR + kapasitas', mini.display === 'flex' && mini.pos === 'sticky' && mini.cap.includes('byte'), JSON.stringify(mini));
const capBefore = mini.cap;
await evalJs(`(() => { const e=document.querySelector('#qr-url'); e.focus();
  e.value='https://arc.ai.id/tools/qr-code-generator/?uji=retro18-panjang-sekali';
  e.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(600);
mini = await evalJs(`(() => ({ cap:document.querySelector('#qr-mini-capacity').textContent,
  fill:document.querySelector('#qr-mini-fill').style.width,
  svg:!!document.querySelector('#qr-mini-box svg') }))()`);
check('qr: mini meter+QR berubah saat mengetik', mini.cap !== capBefore && mini.svg && parseFloat(mini.fill) > 0, JSON.stringify(mini));
await evalJs(`window.scrollTo(0, 1400)`);
await sleep(500);
const miniTop = await evalJs(`Math.round(document.querySelector('#qr-mini').getBoundingClientRect().top)`);
check('qr: bar mini tetap lengket sesudah gulir', miniTop >= 0 && miniTop <= 20, `top=${miniTop}`);
await evalJs(`window.scrollTo(0,0)`);
await checkAudit('qr-code-generator', '[data-file-tool="qr-code-generator"]', '#qr-download-svg');
await shots('qr-code-generator', '[data-file-tool="qr-code-generator"]');

// ---------- pixelate-tool ----------
await goto('pixelate-tool', `document.querySelector('.pix')`);
await injectImage('.pix', 'checker');
await waitFor(`!document.querySelector('.pix .controls').hidden`, 10000, 'kontrol pixelate');
const pxAt = (x, y) => evalJs(`[...document.querySelector('.pix .view').getContext('2d').getImageData(${x},${y},1,1).data].slice(0,3).join(',')`);
const origPx = await pxAt(204, 164);
const regionHash = () => evalJs(`(() => { const cx=document.querySelector('.pix .view').getContext('2d');
  const d=cx.getImageData(120,110,360,160).data; let h=0;
  for(let i=0;i<d.length;i+=28) h=(h*31+d[i])>>>0; return h; })()`);
const origHash = await regionHash();
// Sapuan kuas sentuh melintasi area uji.
await evalJs(`(() => { const v=document.querySelector('.pix .view'); const r=v.getBoundingClientRect();
  const at=(fx,fy)=>({bubbles:true,pointerId:9,pointerType:'touch',clientX:r.left+fx*r.width,clientY:r.top+fy*r.height});
  v.dispatchEvent(new PointerEvent('pointerdown',at(.2,.25)));
  v.dispatchEvent(new PointerEvent('pointermove',at(.3,.28)));
  v.dispatchEvent(new PointerEvent('pointermove',at(.4,.3)));
  v.dispatchEvent(new PointerEvent('pointerup',at(.4,.3))); })()`);
await sleep(300);
let undoEnabled = await evalJs(`!document.querySelector('.pix .undo').disabled`);
const brushedHash = await regionHash();
check('pixelate: sapuan kuas terapan + Urungkan aktif', undoEnabled && brushedHash !== origHash, `${origHash} -> ${brushedHash}`);
await evalJs(`document.querySelector('.pix .undo').click()`);
await sleep(200);
const undoneHash = await regionHash();
undoEnabled = await evalJs(`!document.querySelector('.pix .undo').disabled`);
check('pixelate: undo satu langkah memulihkan piksel', undoneHash === origHash && !undoEnabled, `${undoneHash} vs ${origHash}`);
await evalJs(`document.querySelector('.pix .tool-mode[data-tool="rect"]').click()`);
await sleep(200);
numsVal = await evalJs(`[...document.querySelectorAll('.pix .num')].map(e=>e.value).join('/')`);
check('pixelate: mode persegi field numerik tampil', numsVal === '200/150/400/300', numsVal);
// Seret persegi sentuh: (0.125,0.166)->(0.375,0.416) dari 800x600 = 100,100,200,150.
await evalJs(`(() => { const v=document.querySelector('.pix .view'); const r=v.getBoundingClientRect();
  const at=(fx,fy)=>({bubbles:true,pointerId:9,pointerType:'touch',clientX:r.left+fx*r.width,clientY:r.top+fy*r.height});
  v.dispatchEvent(new PointerEvent('pointerdown',at(.125,100/600)));
  v.dispatchEvent(new PointerEvent('pointermove',at(.375,250/600)));
  v.dispatchEvent(new PointerEvent('pointerup',at(.375,250/600))); })()`);
await sleep(200);
numsVal = await evalJs(`[...document.querySelectorAll('.pix .num')].map(e=>e.value).join('/')`);
check('pixelate: seret persegi menyinkronkan numerik', numsVal === '100/100/200/150', numsVal);
await evalJs(`document.querySelector('.pix .apply-rect').click()`);
await sleep(300);
const rectPx = await pxAt(204, 164);
undoEnabled = await evalJs(`!document.querySelector('.pix .undo').disabled`);
check('pixelate: Terapkan persegi mengubah area + undo aktif', rectPx !== origPx && undoEnabled, `${origPx} -> ${rectPx}`);
await evalJs(`document.querySelector('.pix .undo').click()`);
await sleep(200);
check('pixelate: undo persegi memulihkan piksel', (await pxAt(204, 164)) === origPx);
await checkAudit('pixelate-tool', '.pix', '.pix .export');
await shots('pixelate-tool', '.pix');

console.log(`\n${results.filter(Boolean).length}/${results.length} lolos`);
ws.close(); proc.kill(); server.close();
