// Smoke CDP Sprint KAR-5: gabung-berkas-lamaran + checklist-dokumen-seleksi
// keadaan kosong+terisi+hasil, meja susun contoh acak -> urutan saran,
// daftar isi nomor halaman hidup, kartu error berkas rusak, unduh PDF,
// chip seleksi + cincin progres + tenggat + ekspor, sentuh >=44/primer
// >=52, overflow 390px, screenshot desktop + mobile ke
// ~/workspace/design-screenshots/ekspansi-fase1-kar6/. Sesudah build:
// node tests/karier-kar6-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase1-kar6');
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


// ===== pembaca-nik: kosong -> contoh rekaan -> janggal =====
await setViewport(1280, 900);
await goto('pembaca-nik', '[data-nk]');
const kosong = await evalJs(`(() => ({
  cells: document.querySelectorAll('.nk-cell').length,
  segs: document.querySelectorAll('.nk-seg').length,
  copyDisabled: document.querySelector('[data-copy]').disabled,
  title: document.title, h1: document.querySelector('h1').textContent,
  faq: document.querySelectorAll('.faq-item').length,
  privacy: document.querySelector('.nk-privacy').textContent.includes('bukan cek Dukcapil'),
}))()`);
check('nik kosong: 16 sel + 7 segmen + salin nonaktif + title/H1/FAQ/label jujur',
  kosong.cells === 16 && kosong.segs === 7 && kosong.copyDisabled
  && kosong.title.startsWith('Pembaca Struktur NIK') && kosong.h1 === 'Pembaca Struktur NIK'
  && kosong.faq === 5 && kosong.privacy, JSON.stringify(kosong));
await shots('nik-kosong', '[data-nk]');

await setViewport(1280, 900);
await evalJs(`document.querySelector('[data-example]').click()`);
await sleep(600);
const terisi = await evalJs(`(() => ({
  summary: document.querySelector('[data-summary]').textContent,
  cards: [...document.querySelectorAll('.nk-card strong')].map(e => e.textContent),
  compare: document.querySelector('[data-compare]').textContent,
  filled: document.querySelectorAll('.nk-filled').length,
  stored: Object.keys(localStorage).filter(k => /nik|npwp|kk/i.test(k)),
}))()`);
check('nik contoh rekaan: Gambir + perempuan 17 + banding sama + nol simpan',
  /Format konsisten/.test(terisi.summary) && terisi.cards.includes('Gambir')
  && terisi.cards.some(t => /perempuan/.test(t)) && /sama persis/.test(terisi.compare)
  && terisi.filled === 16 && terisi.stored.length === 0, JSON.stringify(terisi));
await shots('nik-terisi', '[data-nk]');

await setViewport(1280, 900);
await evalJs(`(() => { const i=document.querySelector('[data-input]');
  i.value='9999993213450000'; i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(500);
const janggal = await evalJs(`(() => ({
  bad: document.querySelectorAll('.nk-card.nk-bad').length,
  summary: document.querySelector('[data-summary]').textContent,
}))()`);
check('nik janggal: kartu merah per segmen (wilayah+tanggal+bulan+urut)',
  janggal.bad >= 4 && /janggal/.test(janggal.summary), JSON.stringify(janggal));
await shots('nik-janggal', '[data-nk]');

await setViewport(390, 844);
await goto('pembaca-nik', '[data-nk]');
await evalJs(`document.querySelector('[data-example]').click()`);
await sleep(600);
await audit('[data-nk]', '[data-copy]', 'nik mobile terisi');
await shots('nik-mobile-terisi', '[data-nk]');

// ===== format-npwp-kk: tab NPWP 15->16, KK uraian =====
await setViewport(1280, 900);
await goto('format-npwp-kk', '[data-fk]');
const fkKosong = await evalJs(`(() => ({
  tabs: document.querySelectorAll('[data-fk] [data-tab]').length,
  title: document.title, h1: document.querySelector('h1').textContent,
  faq: document.querySelectorAll('.faq-item').length,
  privacy: document.querySelector('.fk-privacy').textContent.includes('bukan cek DJP'),
}))()`);
check('npwp-kk kosong: 2 tab + title/H1/FAQ/label jujur',
  fkKosong.tabs === 2 && fkKosong.title.startsWith('Format NPWP')
  && fkKosong.h1 === 'Pemformat NPWP & Nomor KK' && fkKosong.faq === 5 && fkKosong.privacy,
  JSON.stringify(fkKosong));
await shots('npwp-kosong', '[data-fk]');

await setViewport(1280, 900);
await evalJs(`document.querySelector('[data-example]').click()`);
await sleep(600);
const npwp16 = await evalJs(`(() => ({
  display: document.querySelector('[data-npwp-display]').textContent,
  note: document.querySelector('[data-npwp-note]').textContent,
  copies: [...document.querySelectorAll('[data-npwp-copies] .fk-copy strong')].map(e => e.textContent),
}))()`);
check('npwp contoh 16 diawali 0: kelompok 4-4-4-4 + kartu salin dua arah',
  npwp16.display === '0123 4567 8901 2345' && /bantuan baca/.test(npwp16.note)
  && npwp16.copies.includes('12.345.678.9-012.345'), JSON.stringify(npwp16));
await shots('npwp-terisi', '[data-fk]');

await evalJs(`(() => { const i=document.querySelector('[data-npwp]');
  i.value='123456789012345'; i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(500);
const npwp15 = await evalJs(`document.querySelector('[data-npwp-display]').textContent`);
check('npwp 15 digit memformat dirinya bertanda pisah', npwp15 === '12.345.678.9-012.345', npwp15);

await evalJs(`document.querySelector('[data-tab="kk"]').click()`);
await sleep(500);
const kk = await evalJs(`(() => ({
  display: document.querySelector('[data-kk-display]').textContent,
  cards: [...document.querySelectorAll('.fk-card strong')].map(e => e.textContent),
  copies: document.querySelectorAll('[data-kk-copies] .fk-copy').length,
}))()`);
check('kk contoh: 4-4-4-4 + uraian Gambir/tanggal terbit + kartu salin',
  kk.display === '3171 0117 0845 0001' && kk.cards.includes('Gambir') && kk.copies === 2,
  JSON.stringify(kk));
await shots('kk-terisi', '[data-fk]');

await setViewport(390, 844);
await goto('format-npwp-kk', '[data-fk]');
await evalJs(`document.querySelector('[data-example]').click()`);
await sleep(600);
await audit('[data-fk]', '[data-npwp-copies] .fk-copy-primary', 'npwp mobile terisi');
await evalJs(`document.querySelector('[data-tab="kk"]').click()`);
await sleep(500);
await audit('[data-fk]', '[data-kk-copies] .fk-copy-primary', 'kk mobile terisi');
await shots('kk-mobile-terisi', '[data-fk]');

console.log(`\n${results.filter(Boolean).length}/${results.length} cek lolos; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
