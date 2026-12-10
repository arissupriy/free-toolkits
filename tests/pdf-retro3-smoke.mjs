// Smoke CDP RETRO-3 (R-10): 7 tool PdfTool/PdfPageGrid di 390px terisi.
// PDF uji dibuat pdf-lib di Node; PDF terenkripsi dibuat lewat tool
// protect-pdf sendiri lalu dibuka unlock-pdf (sandi salah + benar).
// Pakai sesudah build: node tests/pdf-retro3-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');

async function makePdf(label, pages) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (let i = 1; i <= pages; i++) {
    const page = doc.addPage([420, 595]);
    page.drawRectangle({ x: 0, y: 495, width: 420, height: 100, color: rgb(0.15, 0.35, 0.85) });
    page.drawText(`${label} halaman ${i}`, { x: 40, y: 300, size: 34, font, color: rgb(0.1, 0.1, 0.2) });
  }
  return Buffer.from(await doc.save());
}
const FIXTURES = { '/fixture/a.pdf': await makePdf('A', 5), '/fixture/b.pdf': await makePdf('B', 2) };

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.pdf': 'application/pdf', '.mjs': 'text/javascript' };
const server = createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (FIXTURES[pathname]) { res.writeHead(200, { 'Content-Type': 'application/pdf' }); return res.end(FIXTURES[pathname]); }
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

const port = 9600 + Math.floor(Math.random() * 300);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, '--window-size=1280,900', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('devtools timeout')), 20000);
  proc.stderr.on('data', (d) => { if (String(d).includes('DevTools listening')) { clearTimeout(to); res(); } });
});
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0; const pending = new Map();
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
};
const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function evalJs(expr) {
  const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) throw new Error('eval: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 500));
  return res.result?.result?.value;
}
async function waitFor(expr, timeout = 40000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await evalJs(`Boolean(${expr})`)) return true;
    await sleep(250);
  }
  throw new Error('timeout menunggu: ' + label);
}
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) process.exitCode = 1;
}
async function goto(path) {
  await send('Page.navigate', { url: BASE + path });
  await waitFor(`document.readyState === 'complete'`, 20000, 'load ' + path);
  await sleep(700);
}
const SET_PDF = (names) => `(async () => {
  const files = [];
  for (const n of ${JSON.stringify(names)}) {
    const buf = await (await fetch('/fixture/' + n)).arrayBuffer();
    files.push(new File([buf], n, { type: 'application/pdf' }));
  }
  const input = document.querySelector('.pdftool input[type=file]');
  const dt = new DataTransfer(); files.forEach((f) => dt.items.add(f));
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  return files.length;
})()`;
const TOUCH_OVERFLOW = `(() => {
  const root = document.querySelector('.pdftool');
  const bad = [];
  root.querySelectorAll('button, select, input, .pg-cell[role=button]').forEach((el) => {
    if (el.type === 'hidden' || el.type === 'file') return;
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return;
    if (r.height < 43.5) bad.push((el.className || el.tagName) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
    if ((el.classList.contains('pg-move') || el.classList.contains('pg-grip') || el.classList.contains('pg-rot')) && r.width < 43.5) bad.push('pg-btn-sempit ' + Math.round(r.width));
  });
  return { bad, overflow: document.documentElement.scrollWidth - 390 };
})()`;
async function auditTouch(slug) {
  const a = await evalJs(TOUCH_OVERFLOW);
  check(`${slug}: sentuh ≥44 + overflow 0`, a.bad.length === 0 && a.overflow <= 0, JSON.stringify(a));
}
async function runAndWaitDownload(label) {
  await evalJs(`document.querySelector('.pdftool .run').click()`);
  await waitFor(`document.querySelector('.pdftool .outputs a[download]')`, 60000, label + ' output');
  return evalJs(`(async () => {
    const a = document.querySelector('.pdftool .outputs a[download]');
    const buf = await (await fetch(a.href)).arrayBuffer();
    return { name: a.download, size: buf.byteLength, head: String.fromCharCode(...new Uint8Array(buf.slice(0, 4))) };
  })()`);
}

// ---------- merge-pdf ----------
await goto('/tools/merge-pdf/');
await evalJs(SET_PDF(['a.pdf', 'b.pdf']));
await waitFor(`document.querySelectorAll('.queue .qthumb[src^="blob:"]').length === 2`, 30000, 'merge thumbs');
const mergeMeta = await evalJs(`[...document.querySelectorAll('.queue .qmeta')].map(e => e.textContent).join(' | ') + ' :: ' + document.querySelector('[data-bar-summary]').textContent`);
check('merge: thumbnail hal-1 + jumlah halaman per baris', mergeMeta.includes('5 halaman') && mergeMeta.includes('2 halaman') && mergeMeta.includes('total 7 halaman'), mergeMeta);
await auditTouch('merge-pdf');
const mergeOut = await runAndWaitDownload('merge');
check('merge: unduhan PDF valid', mergeOut.head === '%PDF' && mergeOut.size > 1000, JSON.stringify(mergeOut));

// ---------- rotate-reorder-pdf ----------
await goto('/tools/rotate-reorder-pdf/');
await evalJs(SET_PDF(['a.pdf']));
await waitFor(`document.querySelectorAll('.pg-cell').length === 5`, 30000, 'reorder grid');
await evalJs(`document.querySelector('.pg-cell[data-page="1"] [data-pg-move="1"]').click()`);
let order = await evalJs(`document.querySelector('[data-bar-summary]').textContent`);
check('reorder: tombol ▶ memindah halaman', order.includes('2, 1, 3, 4, 5'), order);
await evalJs(`[...document.querySelectorAll('.pg-cell[data-page="3"] .pg-rot')][1].click()`);
await waitFor(`document.querySelector('.pg-cell[data-page="3"] .pg-badge').textContent === '90°'`, 10000, 'rotate badge');
check('reorder: putar ⟳ badge 90°', true);
// Seret sentuh sungguhan via CDP touch: pegangan hal.5 -> sel hal.4 (bersebelahan, terlihat).
await evalJs(`document.querySelector('.pg-cell[data-page="5"]').scrollIntoView({ block: 'center' })`);
await sleep(400);
const pts = await evalJs(`(() => {
  const g = document.querySelector('.pg-cell[data-page="5"] .pg-grip').getBoundingClientRect();
  const t = document.querySelector('.pg-cell[data-page="4"] .pg-thumb').getBoundingClientRect();
  return { gx: g.x + g.width / 2, gy: g.y + g.height / 2, tx: t.x + t.width / 2, ty: t.y + t.height / 2 };
})()`);
await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pts.gx, y: pts.gy, id: 1 }] });
for (let i = 1; i <= 8; i++) {
  await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: pts.gx + (pts.tx - pts.gx) * i / 8, y: pts.gy + (pts.ty - pts.gy) * i / 8, id: 1 }] });
  await sleep(60);
}
await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await sleep(500);
order = await evalJs(`document.querySelector('[data-bar-summary]').textContent`);
check('reorder: seret sentuh memindah halaman 5', order.includes('3, 5, 4'), order);
await auditTouch('rotate-reorder-pdf');
const rrOut = await runAndWaitDownload('reorder');
check('reorder: unduhan PDF valid', rrOut.head === '%PDF', JSON.stringify(rrOut));

// ---------- delete-pdf-pages ----------
await goto('/tools/delete-pdf-pages/');
await evalJs(SET_PDF(['a.pdf']));
await waitFor(`document.querySelectorAll('.pg-cell').length === 5`, 30000, 'delete grid');
await evalJs(`document.querySelector('.pg-cell[data-page="2"]').click(); document.querySelector('.pg-cell[data-page="4"]').click()`);
const delBar = await evalJs(`document.querySelector('[data-bar-summary]').textContent`);
check('delete: bar X ditandai/Y tersisa', delBar === '2 ditandai · 3 tersisa', delBar);
await auditTouch('delete-pdf-pages');
const delOut = await runAndWaitDownload('delete');
const delDelta = await evalJs(`document.querySelector('.pdftool .delta').textContent`);
check('delete: hasil tersisa 3 halaman', delOut.head === '%PDF' && delDelta.includes('tersisa 3'), delDelta);

// Restore R-20: navigasi SPA pergi-pulang, grid + catatan pulih tampil.
await evalJs(`(() => { const a = document.createElement('a'); a.href = '/tools/split-pdf/'; a.textContent = 'pergi'; document.body.append(a); a.click(); })()`);
await waitFor(`location.pathname === '/tools/split-pdf/' && document.querySelector('.pdftool')`, 20000, 'spa pergi');
await sleep(800);
await evalJs(`(() => { const a = document.createElement('a'); a.href = '/tools/delete-pdf-pages/'; a.textContent = 'pulang'; document.body.append(a); a.click(); })()`);
await waitFor(`location.pathname === '/tools/delete-pdf-pages/'`, 20000, 'spa pulang');
await waitFor(`document.querySelectorAll('.pg-cell').length === 5 && !document.querySelector('[data-restore-note]').hidden`, 30000, 'restore grid');
check('restore R-20: grid pulih + catatan berkas pulih', true, await evalJs(`document.querySelector('[data-restore-note]').textContent.slice(0, 60)`));

// ---------- split-pdf ----------
await goto('/tools/split-pdf/');
await evalJs(SET_PDF(['a.pdf']));
await waitFor(`document.querySelectorAll('.pg-cell').length === 5`, 30000, 'split grid');
await evalJs(`document.querySelector('.pg-cell[data-page="2"]').click(); document.querySelector('.pg-cell[data-page="4"]').click()`);
await sleep(300);
const splitInfo = await evalJs(`({
  parts: [...document.querySelectorAll('.split-part')].map(e => e.textContent).join(' | '),
  bands: [...document.querySelectorAll('.pg-cell')].map(e => e.dataset.part).join(','),
  cutmarks: [...document.querySelectorAll('.pg-cutmark')].filter(e => !e.hidden).length,
  bar: document.querySelector('[data-bar-summary]').textContent,
})`);
check('split: ketuk-memotong pita + daftar bagian hidup', splitInfo.parts.includes('Bagian 1 · hal. 1–2') && splitInfo.parts.includes('Bagian 3 · hal. 5') && splitInfo.bands === '0,0,1,1,2' && splitInfo.cutmarks === 2, JSON.stringify(splitInfo));
await auditTouch('split-pdf');
const splitOut = await runAndWaitDownload('split');
check('split: unduhan ZIP 3 bagian', splitOut.head.startsWith('PK') && splitOut.name.endsWith('.zip'), JSON.stringify(splitOut));
// Field lanjutan tervalidasi hidup.
await evalJs(`(() => { const m = document.querySelector('select[name=split-mode]'); m.value = 'ranges'; m.dispatchEvent(new Event('change', { bubbles: true }));
  const r = document.querySelector('input[name=split-ranges]'); r.value = '9-99'; r.dispatchEvent(new Event('input', { bubbles: true })); })()`);
await sleep(300);
const rangeErr = await evalJs(`({ hidden: document.querySelector('[data-ranges-error]').hidden, text: document.querySelector('[data-ranges-error]').textContent })`);
check('split: rentang invalid -> error hidup spesifik', !rangeErr.hidden && rangeErr.text.includes('hanya 5 halaman'), JSON.stringify(rangeErr));
await evalJs(`(() => { const r = document.querySelector('input[name=split-ranges]'); r.value = '1-2,4'; r.dispatchEvent(new Event('input', { bubbles: true })); })()`);
await sleep(300);
const rangeOk = await evalJs(`({ errHidden: document.querySelector('[data-ranges-error]').hidden, parts: [...document.querySelectorAll('.split-part')].map(e => e.textContent).join(' | ') })`);
check('split: rentang valid -> bagian diperbarui', rangeOk.errHidden && rangeOk.parts.includes('Bagian 2 · hal. 4'), JSON.stringify(rangeOk));

// ---------- pdf-to-images ----------
await goto('/tools/pdf-to-images/');
await evalJs(SET_PDF(['a.pdf']));
await waitFor(`document.querySelectorAll('.pg-cell').length === 5`, 30000, 'p2i grid');
const noCheckbox = await evalJs(`document.querySelectorAll('.pg-cells input[type=checkbox]').length`);
await evalJs(`document.querySelector('.pg-cell[data-page="2"]').click(); document.querySelector('.pg-cell[data-page="5"]').click()`);
await evalJs(`document.querySelector('[data-pdf-chips="img-format"] [data-value="jpg"]').click(); document.querySelector('[data-pdf-chips="img-dpi"] [data-value="72"]').click()`);
await sleep(300);
const p2i = await evalJs(`({ bar: document.querySelector('[data-bar-summary]').textContent, fmt: document.querySelector('[data-pdf-chips="img-format"] [aria-pressed="true"]').dataset.value, dpi: document.querySelector('[data-pdf-chips="img-dpi"] [aria-pressed="true"]').dataset.value })`);
check('pdf-to-images: ketuk-toggle tanpa checkbox + chip format/DPI + hitungan', noCheckbox === 0 && p2i.bar === '3 halaman dipilih' && p2i.fmt === 'jpg' && p2i.dpi === '72', JSON.stringify(p2i));
await auditTouch('pdf-to-images');
const p2iOut = await runAndWaitDownload('pdf-to-images');
check('pdf-to-images: unduhan ZIP gambar', p2iOut.head.startsWith('PK'), JSON.stringify(p2iOut));

// ---------- images-to-pdf ----------
await goto('/tools/images-to-pdf/');
await evalJs(`(async () => {
  const mk = async (w, h, color, name) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, w, h);
    x.fillStyle = '#fff'; x.font = 'bold 60px sans-serif'; x.fillText(name, 30, 90);
    return new File([await new Promise((r) => c.toBlob(r, 'image/png'))], name + '.png', { type: 'image/png' });
  };
  const files = [await mk(800, 500, '#2563eb', 'satu'), await mk(500, 800, '#db2777', 'dua')];
  const input = document.querySelector('.pdftool input[type=file]');
  const dt = new DataTransfer(); files.forEach((f) => dt.items.add(f));
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await waitFor(`document.querySelectorAll('.img-frame').length === 2`, 15000, 'img strip');
await evalJs(`(() => { const s = document.querySelector('select[name=page-size]'); s.value = 'A4'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await sleep(600);
const frames = await evalJs(`[...document.querySelectorAll('.img-frame .frame')].map(f => { const r = f.getBoundingClientRect(); return +(r.width / r.height).toFixed(3); })`);
check('images-to-pdf: strip thumbnail + frame A4 (landscape/portrait)', Math.abs(frames[0] - 297 / 210) < 0.03 && Math.abs(frames[1] - 210 / 297) < 0.03, JSON.stringify(frames));
await auditTouch('images-to-pdf');
const imgOut = await runAndWaitDownload('images-to-pdf');
check('images-to-pdf: unduhan PDF valid', imgOut.head === '%PDF', JSON.stringify(imgOut));

// ---------- unlock-pdf (fixture dari protect-pdf) ----------
await goto('/tools/protect-pdf/');
await evalJs(SET_PDF(['b.pdf']));
await evalJs(`document.querySelector('input[name=enc-user]').value = 'sandi-uji-123'`);
const encOut = await runAndWaitDownload('protect');
const encB64 = await evalJs(`(async () => {
  const a = document.querySelector('.pdftool .outputs a[download]');
  const buf = new Uint8Array(await (await fetch(a.href)).arrayBuffer());
  let bin = ''; buf.forEach((b) => bin += String.fromCharCode(b));
  return btoa(bin);
})()`);
check('fixture terenkripsi dibuat protect-pdf', encOut.head === '%PDF' && encB64.length > 100, JSON.stringify(encOut));

const SET_ENC = `(async () => {
  const bin = atob(${JSON.stringify(encB64)});
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  const file = new File([buf], 'terkunci.pdf', { type: 'application/pdf' });
  const input = document.querySelector('.pdftool input[type=file]');
  const dt = new DataTransfer(); dt.items.add(file);
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`;

// R-23: PDF terenkripsi di tool grid -> pesan jujur + arahan unlock.
await goto('/tools/delete-pdf-pages/');
await evalJs(SET_ENC);
await waitFor(`!document.querySelector('[data-enc-note]').hidden`, 30000, 'enc note');
const encNote = await evalJs(`document.querySelector('[data-enc-note]').textContent + ' href=' + document.querySelector('[data-enc-note] a').getAttribute('href')`);
check('R-23: pesan terenkripsi jujur + arahan unlock-pdf', encNote.includes('Unlock PDF') && encNote.includes('/tools/unlock-pdf/'), encNote.slice(0, 90));

await goto('/tools/unlock-pdf/');
await evalJs(SET_ENC);
await sleep(500);
await evalJs(`document.querySelector('input[name=dec-password]').value = 'sandi-salah'`);
await evalJs(`document.querySelector('.pdftool .run').click()`);
await waitFor(`!document.querySelector('[data-dec-error]').hidden`, 60000, 'dec inline error');
const decErr = await evalJs(`document.querySelector('[data-dec-error]').textContent`);
check('unlock: sandi salah -> error inline menempel field', decErr.includes('Sandi salah'), decErr);
await evalJs(`document.querySelector('[data-pw-toggle]').click()`);
const pwType = await evalJs(`document.querySelector('input[name=dec-password]').type + '/' + document.querySelector('[data-pw-toggle]').getAttribute('aria-pressed')`);
check('unlock: toggle tampil sandi', pwType === 'text/true', pwType);
await evalJs(`(() => { const i = document.querySelector('input[name=dec-password]'); i.value = 'sandi-uji-123'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
await auditTouch('unlock-pdf');
const unlockOut = await runAndWaitDownload('unlock');
check('unlock: sandi benar -> PDF terbuka', unlockOut.head === '%PDF' && unlockOut.size > 500, JSON.stringify(unlockOut));

// Bar lengket: gulir ke tengah grid split, bar tetap di zona ibu jari.
await goto('/tools/split-pdf/');
await evalJs(SET_PDF(['a.pdf']));
await waitFor(`document.querySelectorAll('.pg-cell').length === 5`, 30000, 'split grid 2');
await evalJs(`window.scrollTo(0, 600)`);
await sleep(400);
const barRect = await evalJs(`(() => { const r = document.querySelector('.pdf-bar').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), pos: getComputedStyle(document.querySelector('.pdf-bar')).position }; })()`);
check('bar aksi lengket di bawah viewport', barRect.pos === 'sticky' && barRect.bottom <= 844 && barRect.top > 400, JSON.stringify(barRect));
const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('/tmp/retro3-split-390.png', Buffer.from(shot.result.data, 'base64'));

const failed = results.filter((r) => !r.ok);
console.log(`\nRETRO-3 smoke: ${results.length - failed.length}/${results.length} lolos`);
ws.close(); proc.kill(); server.close();
process.exit(failed.length ? 1 : 0);
