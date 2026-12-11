// Smoke CDP RETRO-11 arsip/CSV/scanner B (390px terisi + screenshot desktop/mobile).
// Scanner memakai perangkat palsu Chrome; counter getUserMedia dipasang
// sebelum halaman dimuat. Pakai sesudah build: node tests/file-retro11-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import qrcode from 'qrcode-generator';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || '/tmp/retro11-shots';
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
const port = 9900 + Math.floor(Math.random() * 200);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, '--window-size=1280,900',
  '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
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
  if (res.result?.exceptionDetails) throw new Error('eval: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 600));
  return res.result?.result?.value;
}
async function waitFor(expr, timeout = 60000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if (await evalJs(`Boolean(${expr})`)) return true; await sleep(250); }
  throw new Error('timeout: ' + label + ' :: ' + await evalJs(`document.body.innerText.slice(0,500)`).catch(() => '?'));
}
await send('Page.enable'); await send('Runtime.enable');
// Counter getUserMedia sebelum script halaman mana pun jalan.
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__gumCalls = 0;
  if (navigator.mediaDevices?.getUserMedia) {
    const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = (...a) => { window.__gumCalls++; return orig(...a); };
  }` });
async function setViewport(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: w < 600 ? 2 : 1, mobile: w < 600 }); await sleep(450); }
await setViewport(390, 844);
const results = [];
function check(name, ok, detail = '') { results.push(ok); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`); if (!ok) process.exitCode = 1; }
async function goto(slug) { await send('Page.navigate', { url: `${BASE}/tools/${slug}/` }); await waitFor(`document.readyState==='complete'`, 20000, slug); await sleep(800); }
const TOUCH = `(() => { const root=document.querySelector('[data-file-tool]'); const bad=[];
  root.querySelectorAll('button,select,input[type=text],input[type=number],input[type=range]').forEach(el=>{
    if(el.type==='hidden'||el.type==='file')return; const r=el.getBoundingClientRect();
    if(!r.width&&!r.height)return; if(r.height<43.5)bad.push((el.id||el.className||el.tagName)+' '+Math.round(r.width)+'x'+Math.round(r.height));});
  const prim=[...root.querySelectorAll('.btn-primary')].filter(e=>e.getBoundingClientRect().height>0);
  return {bad, overflow:document.documentElement.scrollWidth-390,
    primaryH: prim.length?Math.min(...prim.map(e=>Math.round(e.getBoundingClientRect().height))):0}; })()`;
async function audit(slug) { const a = await evalJs(TOUCH); check(`${slug}: sentuh≥44 primer≥52 overflow0`, a.bad.length === 0 && a.overflow <= 0 && (a.primaryH===0||a.primaryH>=52), JSON.stringify(a)); }
async function shots(slug, focusSel) {
  await evalJs(`(document.querySelector('${focusSel}')||document.querySelector('[data-file-tool]')).scrollIntoView({block:'center'})`); await sleep(500);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('[data-file-tool]').scrollIntoView()`); await sleep(600);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}
const inject = (inputSel, filesExpr) => `(async () => {
  const input = document.querySelector('${inputSel}');
  const dt = new DataTransfer();
  for (const f of (${filesExpr})) dt.items.add(f);
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  return dt.files.length;
})()`;

// ---------- gzip: contoh + slider level + bandingkan sampel ----------
await goto('gzip-brotli-zstd-compressor');
await evalJs(`document.querySelector('[data-comp-example]').click()`);
await waitFor(`!document.querySelector('[data-comp-stage]').hidden && document.querySelectorAll('[data-comp-bars] .r11-bar-row').length===1`, 10000, 'gzip stage');
let info = await evalJs(`document.querySelector('[data-comp-bars]').innerText.replace(/\\n/g,' | ')`);
check('gzip: batang asli dari byte nyata contoh', /Asli/.test(info), info);
await evalJs(`(() => { const r=document.querySelector('[data-comp-level-wrap] [data-range]'); r.value='9'; r.dispatchEvent(new Event('input',{bubbles:true})); })()`);
info = await evalJs(`document.querySelector('[data-comp-level-note]').textContent`);
check('gzip: ThumbSlider level snap ke 9', /9 — terkecil/.test(info), info);
await evalJs(`document.querySelector('[data-comp-compare-btn]').click()`);
await waitFor(`document.querySelectorAll('[data-comp-compare] .r11-compare-row').length===5`, 90000, 'gzip compare 5');
info = await evalJs(`document.querySelector('[data-comp-compare]').innerText.replace(/\\n/g,' | ')`);
check('gzip: bandingkan-semua 5 format + terkecil di sampel', /terkecil di sampel/.test(info) && /Brotli/.test(info) && /Zstd/.test(info), info.slice(0, 220));
info = await evalJs(`document.querySelector('[data-comp-status]').textContent`);
check('gzip: status sampel jujur', /sampel/.test(info), info);
await audit('gzip-brotli-zstd-compressor'); await shots('gzip-brotli-zstd-compressor', '[data-comp-stage]');

// ---------- csv extractor: auto-refresh ----------
await goto('csv-column-extractor');
await evalJs(`document.querySelector('#csv92-example').click()`);
await waitFor(`!document.querySelector('#csv92-preview-wrap').hidden && document.querySelector('#csv92-preview-wrap').innerText.includes('nama')`, 30000, 'csv92 auto preview');
check('csv-extractor: pratinjau muncul otomatis tanpa klik Pratinjau', true,
  await evalJs(`document.querySelector('[data-csv92-status]').textContent`));
// Matikan kolom kota -> grid menyegarkan sendiri
await evalJs(`(() => { const li=[...document.querySelectorAll('#csv92-cols > li')].find(l=>l.querySelector('.c-name').textContent==='kota');
  const cb=li.querySelector('[data-c-out]'); cb.checked=false; cb.dispatchEvent(new Event('change',{bubbles:true})); })()`);
await waitFor(`!document.querySelector('#csv92-preview-wrap').innerText.includes('kota') && document.querySelector('#csv92-bar-note').textContent.includes('3 dari 4')`, 30000, 'csv92 refresh kota hilang');
check('csv-extractor: ubah kolom -> grid + bar lengket menyegarkan', true,
  await evalJs(`document.querySelector('#csv92-bar-note').textContent`));
await audit('csv-column-extractor'); await shots('csv-column-extractor', '#csv92-preview-wrap');

// ---------- csv merger: auto grid + matriks + reorder ----------
await goto('csv-merger');
await evalJs(inject('#csv93q-input input[type=file], [data-file-queue="csv93q"] input[type=file]',
  `[new File(['id,nama,skor\\n1,Ani,9\\n2,Budi,7\\n'],'a.csv',{type:'text/csv'}),
    new File(['id; Nama ;kota\\n3;Citra;Bandung\\n4;Dedi;Bogor\\n'],'b.csv',{type:'text/csv'})]`));
await waitFor(`!document.querySelector('#csv93-preview-wrap').hidden && document.querySelector('#csv93-preview-wrap').innerText.includes('Ani')`, 30000, 'csv93 auto grid');
check('csv-merger: grid auto-refresh sesudah file masuk', true);
info = await evalJs(`({matrix:document.querySelector('#csv93-matrix').innerText.replace(/\\n/g,' | '),
  renamed:document.querySelectorAll('#csv93-matrix .r11-cell-renamed').length,
  sticky:getComputedStyle(document.querySelector('#csv93-matrix td')).position,
  moves:document.querySelectorAll('.fq-move').length})`);
check('csv-merger: matriks kolom-pertama lengket + tombol ↑/↓',
  info.sticky === 'sticky' && info.moves === 4, JSON.stringify(info));
// Normalisasi trim+case menyatukan " Nama " -> nama: sel ter-highlight
await evalJs(`(() => { const sel=document.querySelector('#csv93-norm'); sel.value='trimcase'; sel.dispatchEvent(new Event('change',{bubbles:true})); })()`);
await waitFor(`document.querySelectorAll('#csv93-matrix .r11-cell-renamed').length>=1`, 15000, 'csv93 renamed highlight');
check('csv-merger: sorot kolom terganti nama saat normalisasi menyatukan', true,
  await evalJs(`document.querySelector('#csv93-matrix .r11-cell-renamed').textContent`));
await evalJs(`(() => { const sel=document.querySelector('#csv93-norm'); sel.value='none'; sel.dispatchEvent(new Event('change',{bubbles:true})); })()`);
await sleep(900);
// Intersection -> kolom terbuang tercoret + grid refresh
await evalJs(`document.querySelector('#csv93-mode-inter').click()`);
await waitFor(`document.querySelectorAll('#csv93-matrix .r11-row-dropped').length>=1`, 15000, 'csv93 dropped rows');
check('csv-merger: Intersection menampilkan kolom terbuang tercoret', true,
  await evalJs(`document.querySelector('#csv93-matrix').innerText.replace(/\\n/g,' | ')`));
await evalJs(`document.querySelector('#csv93-mode-union').click()`);
await sleep(1200);
// Reorder: pindahkan b.csv ke atas -> baris Citra mendahului Ani di grid
await evalJs(`document.querySelectorAll('.fq-item')[1].querySelectorAll('.fq-move')[0].click()`);
await waitFor(`(() => { const t=document.querySelector('#csv93-preview-wrap').innerText; return t.indexOf('Citra')>=0 && t.indexOf('Citra')<t.indexOf('Ani'); })()`, 30000, 'csv93 reorder grid');
check('csv-merger: ↑ urutan file mengubah urutan baris pratinjau', true);
await audit('csv-merger'); await shots('csv-merger', '#csv93-preview-wrap');

// ---------- scanner: counter, lazy zxing, kamera palsu, unsafe QR ----------
await goto('qr-barcode-scanner');
info = await evalJs(`({gum:window.__gumCalls,
  zxing:performance.getEntriesByType('resource').filter(r=>/zxing|scanner-worker/.test(r.name)).length,
  engine:document.querySelector('#scan-engine').textContent})`);
check('scanner: getUserMedia=0 saat muat + zxing belum termuat', info.gum === 0 && info.zxing === 0, JSON.stringify(info));
// QR javascript: -> tidak pernah jadi tautan + detail sheet
const qr = qrcode(0, 'M'); qr.addData('javascript:alert(1)'); qr.make();
const modules = [];
for (let r = 0; r < qr.getModuleCount(); r++) { let row = ''; for (let c = 0; c < qr.getModuleCount(); c++) row += qr.isDark(r, c) ? '1' : '0'; modules.push(row); }
await evalJs(`(async () => {
  const rows = ${JSON.stringify(modules)}; const n = rows.length, scale = 10, quiet = 4;
  const cv = document.createElement('canvas'); cv.width = cv.height = (n + quiet*2) * scale;
  const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0,0,cv.width,cv.height); ctx.fillStyle = '#000';
  rows.forEach((row,y)=>[...row].forEach((v,x)=>{ if(v==='1') ctx.fillRect((x+quiet)*scale,(y+quiet)*scale,scale,scale); }));
  const blob = await new Promise(r=>cv.toBlob(r,'image/png'));
  const input = document.querySelector('[data-dropzone] input[type=file], #scan-pane-file input[type=file]');
  const dt = new DataTransfer(); dt.items.add(new File([blob],'jahat.png',{type:'image/png'}));
  input.files = dt.files; input.dispatchEvent(new Event('change',{bubbles:true}));
})()`);
await waitFor(`document.querySelectorAll('#scan-results .arc5-result-card').length>=1`, 60000, 'scanner decode QR');
info = await evalJs(`({text:document.querySelector('#scan-results').innerText.replace(/\\n/g,' | '),
  links:[...document.querySelectorAll('#scan-results a')].map(a=>a.getAttribute('href'))})`);
check('scanner: javascript: tampil teks + peringatan, nol tautan', /javascript:alert/.test(info.text) && info.links.length === 0, JSON.stringify(info).slice(0, 300));
await evalJs(`document.querySelector('#scan-results .arc5-result-card').click()`);
await sleep(400);
info = await evalJs(`({sheetHidden:document.querySelector('#scan-detail').hidden,
  sheetLinks:[...document.querySelectorAll('#scan-detail a')].length,
  sheetText:document.querySelector('#scan-detail').innerText.replace(/\\n/g,' | ')})`);
check('scanner: ketuk kartu membuka detail BottomSheet tanpa tautan unsafe', !info.sheetHidden && info.sheetLinks === 0, JSON.stringify(info).slice(0, 260));
await evalJs(`document.querySelector('.r11-sheet-close').click()`);
// Kamera palsu: gestur eksplisit
await evalJs(`document.querySelector('#scan-tab-camera').click()`);
await sleep(300);
info = await evalJs(`window.__gumCalls`);
check('scanner: ganti tab saja tidak menyalakan kamera', info === 0, String(info));
await evalJs(`document.querySelector('#scan-cam-start').click()`);
await waitFor(`!document.querySelector('#scan-viewfinder').hidden`, 30000, 'viewfinder');
await sleep(1500);
info = await evalJs(`({gum:window.__gumCalls,
  scanline:!!document.querySelector('[data-scanline]'),
  corners:document.querySelectorAll('.r11-corner').length,
  torchHidden:document.querySelector('#scan-torch').hidden,
  switchHidden:document.querySelector('#scan-switch').hidden,
  note:document.querySelector('#scan-cam-note').textContent,
  videoW:document.querySelector('#scan-video').videoWidth})`);
check('scanner: kamera palsu menyala via gestur, scanline+sudut guide, kontrol sesuai kapabilitas',
  info.gum >= 1 && info.scanline && info.corners === 4 && info.videoW > 0, JSON.stringify(info));
await shots('qr-barcode-scanner', '#scan-viewfinder');
await evalJs(`document.querySelector('#scan-cam-stop').click()`);
await sleep(400);
info = await evalJs(`document.querySelector('#scan-viewfinder').hidden`);
check('scanner: Berhenti mematikan viewfinder', info === true);
await audit('qr-barcode-scanner');

// ---------- splitter: peta + preset + slider ----------
await goto('file-splitter-joiner');
await evalJs(inject('#sj-split-pane input[type=file]',
  `[new File([new Uint8Array(3*1024*1024)],'besar.bin')]`));
await waitFor(`document.querySelectorAll('#sj-partmap .r11-partseg').length>=1`, 15000, 'split map');
await evalJs(`document.querySelector('[data-chips] [data-chip][value="1474560"]').click()`);
await sleep(500);
info = await evalJs(`({segs:document.querySelectorAll('#sj-partmap .r11-partseg').length,
  plan:document.querySelector('#sj-split-plan').textContent,
  legend:document.querySelector('#sj-map-first').textContent+' … '+document.querySelector('#sj-map-last').textContent})`);
check('splitter: preset floppy 1,44MB -> peta 3 segmen proporsional', info.segs === 3, JSON.stringify(info));
await evalJs(`(() => { const r=document.querySelector('[data-sj-slider-wrap] [data-range]'); r.value='1'; r.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(500);
info = await evalJs(`document.querySelectorAll('#sj-partmap .r11-partseg').length`);
check('splitter: ThumbSlider 1 MiB -> peta hidup 3 part', info === 3, String(info));
await audit('file-splitter-joiner'); await shots('file-splitter-joiner', '[data-sj-stage]');

// ---------- base64: auto + ekspansi + thumb gambar ----------
await goto('file-to-base64');
await evalJs(`(async () => {
  const cv=document.createElement('canvas'); cv.width=120; cv.height=80;
  const ctx=cv.getContext('2d'); const g=ctx.createLinearGradient(0,0,120,80);
  g.addColorStop(0,'#2563eb'); g.addColorStop(1,'#34d399'); ctx.fillStyle=g; ctx.fillRect(0,0,120,80);
  const blob=await new Promise(r=>cv.toBlob(r,'image/png'));
  const input=document.querySelector('#b64-enc-pane input[type=file]');
  const dt=new DataTransfer(); dt.items.add(new File([blob],'gradien.png',{type:'image/png'}));
  input.files=dt.files; input.dispatchEvent(new Event('change',{bubbles:true}));
})()`);
await waitFor(`!document.querySelector('#b64-enc-result').hidden && document.querySelector('#b64-enc-output').value.length>100`, 30000, 'b64 auto');
info = await evalJs(`({note:document.querySelector('#b64-expand-note').textContent,
  thumb:!document.querySelector('#b64-thumb').hidden,
  summary:document.querySelector('[data-summary="b64sum"]').innerText.replace(/\\n/g,' | '),
  outStart:document.querySelector('#b64-enc-output').value.slice(0,12)})`);
check('base64: auto-konversi + batang ekspansi + thumb + ResultSummary',
  info.thumb && /overhead \+33%/.test(info.note) && /Overhead/.test(info.summary), JSON.stringify(info).slice(0, 320));
await evalJs(`document.querySelector('#b64-fmt-uri').click()`);
await waitFor(`document.querySelector('#b64-enc-output').value.startsWith('data:image/png;base64,')`, 30000, 'b64 uri auto');
check('base64: ganti format Data URI auto-konversi ulang', true);
await audit('file-to-base64'); await shots('file-to-base64', '[data-b64-stage]');

// ---------- detector: chip + hex strip + link ----------
await goto('file-type-detector');
await evalJs(inject('[data-file-tool="file-type-detector"] input[type=file]',
  `[new File([new Uint8Array([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,...new Array(200).fill(7)])],'foto.png',{type:'image/png'}),
    new File([new Uint8Array([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,...new Array(50).fill(3)])],'menyamar.pdf',{type:'application/pdf'}),
    new File(['{"halo":true}'],'data.json',{type:'application/json'})]`));
await waitFor(`document.querySelectorAll('#ftd-results [data-verdict]').length===3`, 30000, 'ftd cards');
info = await evalJs(`({verdicts:[...document.querySelectorAll('#ftd-results [data-verdict]')].map(c=>c.dataset.verdict),
  chips:[...document.querySelectorAll('#ftd-chips .r11-chip')].map(c=>c.textContent),
  matched:document.querySelectorAll('.r11-hex-matched').length,
  hexLink:document.querySelector('.r11-linkbtn')?.getAttribute('href')})`);
check('detector: vonis cocok/tidak-cocok/heuristik + chip + magic ter-highlight + tautan hex-viewer',
  info.verdicts.includes('tidak-cocok') && info.matched >= 8 && info.hexLink === '/tools/hex-viewer/', JSON.stringify(info));
await evalJs(`document.querySelector('#ftd-chips [data-filter="tidak-cocok"]').click()`);
await sleep(400);
info = await evalJs(`[...document.querySelectorAll('#ftd-results [data-verdict]')].filter(c=>!c.hidden).length`);
check('detector: chip filter menyisakan 1 kartu tidak-cocok', info === 1, String(info));
await evalJs(`document.querySelector('#ftd-chips [data-filter="semua"]').click()`);
await sleep(300);
await evalJs(`[...document.querySelectorAll('#ftd-results button')].find(b=>/Tampilkan 2/.test(b.textContent))?.click()`);
await sleep(400);
info = await evalJs(`document.querySelectorAll('#ftd-results [data-verdict]')[0].querySelectorAll('.r11-hexcell').length`);
check('detector: strip hex dapat-luas ke >32 byte', info > 32, String(info));
await audit('file-type-detector'); await shots('file-type-detector', '#ftd-results');

console.log(`\nRETRO-11 smoke: ${results.filter(Boolean).length}/${results.length} lolos · shots ${SHOTS}`);
ws.close(); proc.kill(); server.close();
