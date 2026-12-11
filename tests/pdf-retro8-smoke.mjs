// Smoke CDP RETRO-8: eliminasi C PDF (compress, page-numbers,
// extract-images, protect) + sisa B PDF (watermark, metadata,
// extract-text) di 390px terisi + screenshot desktop/mobile per tool.
// Pakai sesudah build: node tests/pdf-retro8-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = '/tmp/retro8-shots';
mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');

async function makePdf() {
  const doc = await PDFDocument.create();
  doc.setTitle('Laporan Uji RETRO-8');
  doc.setAuthor('Tim Uji');
  doc.setSubject('Fixture smoke');
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const body = await doc.embedFont(StandardFonts.Helvetica);
  const png = await doc.embedPng(readFileSync(join(ROOT, 'public/icons/icon-512.png')));
  for (let i = 1; i <= 3; i++) {
    const page = doc.addPage([595, 842]);
    page.drawRectangle({ x: 0, y: 742, width: 595, height: 100, color: rgb(0.15, 0.35, 0.85) });
    page.drawText(`Dokumen Uji halaman ${i}`, { x: 48, y: 780, size: 30, font, color: rgb(1, 1, 1) });
    page.drawText('Halo dunia, ini teks lapisan PDF yang bisa dicari.', { x: 48, y: 680, size: 15, font: body, color: rgb(0.1, 0.1, 0.2) });
    page.drawText(`Baris kedua halaman ${i}: halo lagi dari fixture.`, { x: 48, y: 650, size: 15, font: body, color: rgb(0.1, 0.1, 0.2) });
    page.drawImage(png, { x: 48, y: 380, width: 220, height: 220 });
    page.drawImage(png, { x: 320, y: 380, width: 140, height: 140 });
  }
  return Buffer.from(await doc.save());
}
const FIXTURES = { '/fixture/uji.pdf': await makePdf() };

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

const port = 9900 + Math.floor(Math.random() * 200);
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
  if (res.result?.exceptionDetails) throw new Error('eval: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 600));
  return res.result?.result?.value;
}
async function waitFor(expr, timeout = 45000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await evalJs(`Boolean(${expr})`)) return true;
    await sleep(250);
  }
  const dbg = await evalJs(`document.querySelector('.status')?.textContent + ' || stageHidden=' + document.querySelector('[data-stage]')?.hidden + ' queue=' + document.querySelector('.queue')?.textContent`).catch(() => '?');
  throw new Error('timeout menunggu: ' + label + ' :: ' + dbg);
}
await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
const origOnMsg = ws.onmessage;
ws.onmessage = (ev) => { const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.consoleAPICalled') console.log('[console]', m.params.type, (m.params.args||[]).map(a=>a.value||a.description||'').join(' ').slice(0,300));
  if (m.method === 'Runtime.exceptionThrown') console.log('[exception]', JSON.stringify(m.params.exceptionDetails).slice(0,400));
  origOnMsg(ev); };
async function setViewport(width, height) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: width < 600 ? 2 : 1, mobile: width < 600 });
  await sleep(450);
}
await setViewport(390, 844);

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
const SET_PDF = `(async () => {
  const buf = await (await fetch('/fixture/uji.pdf')).arrayBuffer();
  const input = document.querySelector('.pdftool input[type=file]');
  const dt = new DataTransfer();
  dt.items.add(new File([buf], 'uji.pdf', { type: 'application/pdf' }));
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  return 1;
})()`;
const TOUCH = `(() => {
  const root = document.querySelector('.pdftool');
  const bad = [];
  root.querySelectorAll('button, select, input, a.gal-dl, .outputs figcaption a').forEach((el) => {
    if (['hidden','file','checkbox','radio'].includes(el.type)) return;
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return;
    if (r.height < 43.5) bad.push((el.className || el.tagName) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
  });
  const primary = root.querySelector('.pdf-bar .run:not([hidden])');
  return { bad, overflow: document.documentElement.scrollWidth - innerWidth,
    primaryH: primary ? Math.round(primary.getBoundingClientRect().height) : 0 };
})()`;
async function auditTouch(slug) {
  const a = await evalJs(TOUCH);
  check(`${slug}: sentuh ≥44, primer ≥52, overflow 0`, a.bad.length === 0 && a.overflow <= 0 && a.primaryH >= 52, JSON.stringify(a));
}
async function shots(slug) {
  await evalJs(`document.querySelector('.pdftool').scrollIntoView()`);
  await sleep(350);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('.pdftool').scrollIntoView()`);
  await sleep(500);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}
async function runWait(label) {
  await evalJs(`document.querySelector('.pdf-bar .run:not(.meta-save)').click()`);
  await waitFor(`document.querySelector('.pdftool .outputs > figure figcaption a[download]')`, 90000, label);
  return evalJs(`(async () => {
    const a = document.querySelector('.pdftool .outputs > figure figcaption a[download]');
    const buf = await (await fetch(a.href)).arrayBuffer();
    return { name: a.download, size: buf.byteLength, head: String.fromCharCode(...new Uint8Array(buf.slice(0, 4))) };
  })()`);
}
const chip = (preset, value) => `document.querySelector('[data-preset="${preset}"] [data-chip][value="${value}"]').click()`;
const setRange = (name, value) => `(() => { const el = document.querySelector('input[name="${name}"]'); el.value = '${value}'; el.dispatchEvent(new Event('input', { bubbles: true })); return el.value; })()`;

// ---------- 1. compress-pdf ----------
await goto('/tools/compress-pdf/');
await evalJs(SET_PDF);
await waitFor(`!document.querySelector('[data-stage]').hidden && document.querySelector('[data-stage-canvas]').width > 100`, 30000, 'compress stage');
let info = await evalJs(`document.querySelector('[data-stage-title]').textContent + ' :: ' + document.querySelector('[data-stage-stats]').textContent`);
check('compress: pratinjau hal-1 sebelum Proses (Standar)', info.includes('vektor'), info);
await evalJs(chip('compress-mode', 'kuat'));
await waitFor(`document.querySelector('[data-stage-title]').textContent.includes('144 DPI')`, 30000, 'kuat 144');
const w144 = await evalJs(`document.querySelector('[data-stage-canvas]').width`);
await evalJs(setRange('compress-dpi', 72));
await waitFor(`document.querySelector('[data-stage-title]').textContent.includes('72 DPI')`, 30000, 'kuat 72');
const w72 = await evalJs(`document.querySelector('[data-stage-canvas]').width`);
info = await evalJs(`document.querySelector('[data-stage-stats]').textContent`);
check('compress: slider DPI mengubah render+estimasi sebelum komitmen', w72 < w144 && info.includes('perkiraan'), `w144=${w144} w72=${w72} ${info}`);
await evalJs(setRange('compress-dpi', 144));
await waitFor(`document.querySelector('[data-stage-title]').textContent.includes('144 DPI')`, 30000, 'kuat balik 144');
await auditTouch('compress-pdf');
await shots('compress-pdf');
const compOut = await runWait('compress kuat');
check('compress: unduhan PDF Kuat valid', compOut.head === '%PDF' && compOut.size > 1000, JSON.stringify(compOut));

// ---------- 2. pdf-page-numbers ----------
await goto('/tools/pdf-page-numbers/');
await evalJs(SET_PDF);
await waitFor(`!document.querySelector('[data-stage]').hidden && document.querySelector('[data-pn-stamp]').textContent.includes('/ 3')`, 30000, 'pn stage');
const stampBc = await evalJs(`(() => { const s = document.querySelector('[data-pn-stamp]'); const r = s.getBoundingClientRect(); const p = s.parentElement.getBoundingClientRect(); return { x: Math.round(r.left - p.left), y: Math.round(r.top - p.top), text: s.textContent }; })()`);
await evalJs(`document.querySelector('.pn-cell[data-value="tr"]').click()`);
await sleep(600);
const stampTr = await evalJs(`(() => { const s = document.querySelector('[data-pn-stamp]'); const r = s.getBoundingClientRect(); const p = s.parentElement.getBoundingClientRect(); return { x: Math.round(r.left - p.left), y: Math.round(r.top - p.top), pressed: document.querySelector('.pn-cell[data-value="tr"]').getAttribute('aria-pressed') }; })()`);
check('page-numbers: cap meluncur mengikuti grid 6 sel', stampTr.x > stampBc.x && stampTr.y < stampBc.y && stampTr.pressed === 'true', JSON.stringify({ stampBc, stampTr }));
await evalJs(chip('pn-format', 'halaman'));
await sleep(300);
info = await evalJs(`document.querySelector('[data-pn-stamp]').textContent`);
check('page-numbers: format cap hidup', info === 'Halaman 1 dari 3', info);
await auditTouch('pdf-page-numbers');
await shots('pdf-page-numbers');
const pnOut = await runWait('page numbers');
check('page-numbers: unduhan PDF valid', pnOut.head === '%PDF', JSON.stringify(pnOut));

// ---------- 3. pdf-extract-images ----------
await goto('/tools/pdf-extract-images/');
await evalJs(SET_PDF);
await sleep(400);
const exOut = await runWait('extract images');
await waitFor(`document.querySelectorAll('.gal-card').length >= 1`, 30000, 'galeri');
info = await evalJs(`(async () => {
  const cards = document.querySelectorAll('.gal-card');
  const dl = document.querySelector('.gal-dl');
  const buf = await (await fetch(dl.href)).arrayBuffer();
  const img = document.querySelector('.gal-card img');
  return { cards: cards.length, dlName: dl.download, dlSize: buf.byteLength, imgOk: !!img && img.naturalWidth > 0,
    delta: document.querySelector('.delta').textContent };
})()`);
check('extract-images: galeri + unduh per gambar + ZIP', info.cards >= 1 && info.dlSize > 100 && info.imgOk && exOut.name.endsWith('.zip'), JSON.stringify({ info, exOut }));
await auditTouch('pdf-extract-images');
await shots('pdf-extract-images');

// ---------- 4. protect-pdf ----------
await goto('/tools/protect-pdf/');
await evalJs(SET_PDF);
await sleep(400);
await evalJs(`(() => { const u = document.querySelector('input[name=enc-user]'); u.value = 'abc'; u.dispatchEvent(new Event('input', { bubbles: true })); })()`);
let meter1 = await evalJs(`document.querySelector('[data-pw-meter-label]').textContent + ' :: ' + document.querySelector('[data-match-note]').textContent`);
await evalJs(`(() => { const u = document.querySelector('input[name=enc-user]'); u.value = 'Kucing!Terbang#2026-Laut'; u.dispatchEvent(new Event('input', { bubbles: true }));
  const o = document.querySelector('input[name=enc-owner]'); o.value = 'Pemilik#Berbeda99'; o.dispatchEvent(new Event('input', { bubbles: true })); })()`);
let meter2 = await evalJs(`document.querySelector('[data-pw-meter-label]').textContent + ' :: ' + document.querySelector('[data-match-note]').textContent + ' :: ' + document.querySelector('[data-lock-state]').textContent`);
check('protect: meter + kecocokan hidup', meter1.includes('Lemah') && meter1.includes('disamakan') && meter2.includes('Sangat kuat') && meter2.includes('berbeda') && meter2.includes('AES-256'), meter1 + ' || ' + meter2);
await evalJs(`document.querySelector('input[name=enc-user]').parentElement.querySelector('[data-pw-toggle]').click()`);
info = await evalJs(`document.querySelector('input[name=enc-user]').type`);
check('protect: toggle tampil sandi', info === 'text', info);
await evalJs(`document.querySelector('input[name=enc-user]').parentElement.querySelector('[data-pw-toggle]').click()`);
await evalJs(chip('enc-preset', 'hanya-baca'));
info = await evalJs(`['enc-print','enc-copy','enc-modify'].map(n => document.querySelector('input[name='+n+']').checked).join(',')`);
check('protect: preset izin menyinkronkan checkbox', info === 'false,false,false', info);
await evalJs(chip('enc-preset', 'standar'));
const storage = await evalJs(`({ ls: Object.keys(localStorage).filter(k => /enc|pass|sandi/i.test(k)).length,
  ss: Object.keys(sessionStorage).length })`);
check('protect: tanpa storage sandi di browser', storage.ls === 0, JSON.stringify(storage));
await auditTouch('protect-pdf');
await shots('protect-pdf');
const protOut = await runWait('protect');
check('protect: unduhan PDF terenkripsi valid', protOut.head === '%PDF' && protOut.size > 1000, JSON.stringify(protOut));

// ---------- 5. pdf-watermark ----------
await goto('/tools/pdf-watermark/');
await evalJs(SET_PDF);
await waitFor(`!document.querySelector('[data-stage]').hidden && document.querySelector('[data-wm-overlay-text]').textContent === 'RAHASIA'`, 30000, 'wm stage');
const wm1 = await evalJs(`(() => { const o = document.querySelector('[data-wm-overlay-text]'); return { op: o.style.opacity, tr: o.style.transform, fs: o.style.fontSize }; })()`);
await evalJs(setRange('wm-opacity', 0.8));
await evalJs(setRange('wm-angle', 0));
await evalJs(`(() => { const t = document.querySelector('input[name=wm-text]'); t.value = 'DRAFT'; t.dispatchEvent(new Event('input', { bubbles: true })); })()`);
await sleep(400);
const wm2 = await evalJs(`(() => { const o = document.querySelector('[data-wm-overlay-text]'); return { op: o.style.opacity, tr: o.style.transform, text: o.textContent }; })()`);
check('watermark: pratinjau hidup (teks/opasitas/sudut)', wm1.op === '0.35' && wm2.op === '0.8' && wm2.text === 'DRAFT' && wm2.tr.includes('rotate(0deg)'), JSON.stringify({ wm1, wm2 }));
await evalJs(setRange('wm-angle', -45));
await auditTouch('pdf-watermark');
await shots('pdf-watermark');
const wmOut = await runWait('watermark');
check('watermark: unduhan PDF valid', wmOut.head === '%PDF', JSON.stringify(wmOut));

// ---------- 6. pdf-metadata ----------
await goto('/tools/pdf-metadata/');
await evalJs(SET_PDF);
await waitFor(`!document.querySelector('.meta-fields').hidden && document.querySelector('input[name=meta-title]').value.includes('RETRO-8')`, 30000, 'meta auto-read');
info = await evalJs(`(() => { const save = document.querySelector('.pdf-bar .meta-save');
  return { cards: document.querySelectorAll('.meta-card').length, cardText: document.querySelector('[data-meta-cards]').textContent.replace(/\\s+/g,' '),
    saveVisible: !save.hidden, saveH: Math.round(save.getBoundingClientRect().height),
    stageVisible: !document.querySelector('[data-stage]').hidden,
    prosesHidden: document.querySelector('.pdf-bar .run:not(.meta-save)').hidden }; })()`);
check('metadata: thumbnail + kartu ID + simpan lengket di bar', info.cards === 4 && info.saveVisible && info.saveH >= 52 && info.stageVisible && info.prosesHidden, JSON.stringify(info));
await evalJs(`(() => { const t = document.querySelector('input[name=meta-title]'); t.value = 'Judul Baru Uji'; })()`);
await auditTouch('pdf-metadata');
await shots('pdf-metadata');
await evalJs(`document.querySelector('.pdf-bar .meta-save').click()`);
await waitFor(`document.querySelector('.pdftool .outputs > figure figcaption a[download]')`, 30000, 'meta save output');
info = await evalJs(`document.querySelector('.pdftool .outputs > figure figcaption a[download]').download`);
check('metadata: simpan menghasilkan unduhan', info.includes('metadata'), info);

// ---------- 7. pdf-extract-text ----------
await goto('/tools/pdf-extract-text/');
await evalJs(SET_PDF);
await sleep(400);
await evalJs(`document.querySelector('.pdf-bar .run:not(.meta-save)').click()`);
await waitFor(`document.querySelectorAll('.tp-pane').length === 3`, 45000, 'tp panes');
info = await evalJs(`({ chips: document.querySelectorAll('.tp-chip').length,
  pane1: document.querySelector('.tp-pane pre').textContent.slice(0, 60) })`);
check('extract-text: pane per halaman + chip', info.chips === 3 && info.pane1.includes('Dokumen Uji'), JSON.stringify(info));
await evalJs(`(() => { const q = document.querySelector('input[name=tp-query]'); q.value = 'halo'; q.dispatchEvent(new Event('input', { bubbles: true })); })()`);
await waitFor(`document.querySelectorAll('.tp-pane mark').length >= 6`, 10000, 'mark');
info = await evalJs(`({ marks: document.querySelectorAll('.tp-pane mark').length, count: document.querySelector('[data-tp-hitcount]').textContent })`);
check('extract-text: sorot cari + hitungan', info.marks >= 6 && info.count.includes('kecocokan'), JSON.stringify(info));
await evalJs(`document.querySelectorAll('.tp-chip')[2].click()`);
await sleep(600);
info = await evalJs(`document.querySelectorAll('.tp-pane')[2].classList.contains('active')`);
check('extract-text: chip halaman mengaktifkan pane', info === true, String(info));
await auditTouch('pdf-extract-text');
await shots('pdf-extract-text');

const failed = results.filter((r) => !r.ok);
console.log(`\nRETRO-8 smoke: ${results.length - failed.length}/${results.length} lolos. Screenshot di ${SHOTS}`);
ws.close();
proc.kill();
server.close();
