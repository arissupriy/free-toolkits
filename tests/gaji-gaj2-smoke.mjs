// Smoke CDP Sprint GAJ-2: gaji-bersih contoh berlabel -> rekalkulasi
// hidup (ketik gaji, chip PTKP, saklar perusahaan, slider Desember,
// tarif kustom, gaji di bawah ambang, input tidak masuk akal),
// jumlah segmen batang = bruto persis, sentuh >=44/primer >=52,
// overflow 390px, screenshot desktop + mobile keadaan terisi ke
// ~/workspace/design-screenshots/gaji-2/. Sesudah build:
// node tests/gaji-gaj2-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/gaji-2');
mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.mjs': 'text/javascript' };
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
const port = 10800 + Math.floor(Math.random() * 200);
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
const results = [];
function check(name, ok, detail = '') { results.push(ok); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`); if (!ok) process.exitCode = 1; }
const ROOT_SEL = '[data-file-tool="gaji-bersih"]';
async function goto(path, rootSel) {
  await send('Page.navigate', { url: `${BASE}${path}` });
  await waitFor(`document.readyState==='complete' && document.querySelector('${rootSel}')`, 30000, path);
  await sleep(800);
}
async function shots(name, rootSel) {
  await setViewport(390, 844);
  await evalJs(`window.scrollTo(0,0)`); await sleep(500);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`window.scrollTo(0,0)`); await sleep(500);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}

// ===== gaji-bersih: contoh berlabel =====
await setViewport(1280, 900);
await goto('/tools/gaji-bersih/', ROOT_SEL);
const awal = await evalJs(`(() => { const r=document.querySelector('${ROOT_SEL}');
  const bar=r.querySelector('[data-gj-bar="pekerja"]');
  return {
    title: document.title, h1: document.querySelector('h1').textContent,
    faq: document.querySelectorAll('.faq-item').length,
    contoh: !r.querySelector('[data-gj-contoh]').hidden,
    bersih: r.querySelector('[data-gj-stat="bersih"]').textContent,
    badge: r.querySelector('[data-gj-badge-ter]').textContent,
    total: bar.dataset.total, jumlah: bar.dataset.jumlahSegmen,
    segmen: bar.children.length,
    provenans: r.querySelector('[data-gj-provenans]').textContent,
    basiHidden: r.querySelector('[data-gj-basi]').hidden,
    sticky: r.querySelector('[data-gj-sticky-teks]').textContent,
    primer: r.querySelector('[data-gj-primer]').textContent,
  }; })()`);
check('contoh Rp10jt TK/0: bersih Rp9.400.000, TER A 2%, segmen=bruto, provenans, FAQ 5',
  awal.title.startsWith('Kalkulator Gaji Bersih — PPh 21 TER + BPJS')
  && awal.h1 === 'Kalkulator Gaji Bersih (PPh 21 TER + BPJS)'
  && awal.faq === 5 && awal.contoh && awal.bersih.includes('9.400.000')
  && awal.badge.includes('TER kategori A') && awal.total === '10000000'
  && awal.jumlah === awal.total && awal.segmen === 5
  && awal.provenans.includes('snapshot') && awal.basiHidden
  && awal.sticky.includes('9.400.000')
  && awal.primer === 'Buat slip gaji dari angka ini', JSON.stringify(awal));

// ===== rekalkulasi hidup: ketik gaji 15jt =====
await evalJs(`(() => { const i=document.querySelector('[data-gj-input="gajiPokok"]');
  i.value='15000000'; i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(700);
const hidup = await evalJs(`(() => { const r=document.querySelector('${ROOT_SEL}');
  const bar=r.querySelector('[data-gj-bar="pekerja"]');
  return { bersih: r.querySelector('[data-gj-stat="bersih"]').textContent,
    contohHidden: r.querySelector('[data-gj-contoh]').hidden,
    total: bar.dataset.total, jumlah: bar.dataset.jumlahSegmen }; })()`);
check('ketik gaji 15jt: hasil bergerak, chip contoh hilang, segmen tetap menutup bruto',
  !hidup.bersih.includes('9.400.000') && hidup.contohHidden
  && hidup.total === '15000000' && hidup.jumlah === hidup.total, JSON.stringify(hidup));

// ===== chip PTKP K/3 -> TER C =====
await evalJs(`document.querySelector('[data-gj-status="K/3"]').click()`);
await sleep(700);
const k3 = await evalJs(`(() => { const r=document.querySelector('${ROOT_SEL}');
  return { badge: r.querySelector('[data-gj-badge-ter]').textContent,
    bersih: r.querySelector('[data-gj-stat="bersih"]').textContent }; })()`);
check('chip K/3: badge TER kategori C', k3.badge.includes('TER kategori C'), JSON.stringify(k3));
await evalJs(`document.querySelector('[data-gj-status="TK/0"]').click()`);
await sleep(400);

// ===== saklar perusahaan + Desember =====
await evalJs(`document.querySelector('[data-gj-saklar-perusahaan]').click()`);
await sleep(700);
const per = await evalJs(`(() => { const r=document.querySelector('${ROOT_SEL}');
  const bar=r.querySelector('[data-gj-bar="perusahaan"]');
  return { panelHidden: r.querySelector('[data-gj-panel-perusahaan]').hidden,
    biaya: r.querySelector('[data-gj-stat="biayaPerusahaan"]').textContent,
    total: bar.dataset.total, jumlah: bar.dataset.jumlahSegmen,
    des: r.querySelector('[data-gj-des="pphDesember"]').textContent,
    bulanNote: r.querySelector('[data-gj-bulan-note]').textContent,
    kolom: r.querySelectorAll('.gj-bulan-bar').length }; })()`);
check('saklar perusahaan: batang pembanding menutup biaya total; Desember terisi',
  !per.panelHidden && per.total === per.jumlah && Number(per.total) > 15000000
  && per.des.length > 2 && per.bulanNote.includes('Desember') && per.kolom === 12,
  JSON.stringify(per));
await shots('gaji-bersih-terisi', ROOT_SEL);
// Screenshot bagian hasil + Desember (keadaan terisi, perusahaan menyala).
for (const [name, sel] of [['gaji-bersih-hasil', '[aria-label="Hasil gaji bersih"]'], ['gaji-bersih-desember', '[aria-label="Rekalkulasi Desember"]']]) {
  await setViewport(390, 844);
  await evalJs(`document.querySelector('${sel}').scrollIntoView()`); await sleep(600);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('${sel}').scrollIntoView()`); await sleep(600);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
}
await setViewport(390, 844);

// ===== tarif kustom berlabel =====
await evalJs(`(() => { const d=[...document.querySelectorAll('details')].find(x=>x.textContent.includes('tarif kustom')); if(d) d.open=true;
  const i=document.querySelector('[data-gj-kustom="kesehatanPekerjaPersen"]');
  i.value='2'; i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(700);
const kustom = await evalJs(`(() => { const r=document.querySelector('${ROOT_SEL}');
  return { badge: !r.querySelector('[data-gj-badge-kustom]').hidden,
    note: r.querySelector('[data-gj-stat-note="bersih"]').textContent }; })()`);
check('tarif kustom: badge tampil + hasil terlabel', kustom.badge && kustom.note.includes('tarif kustom'), JSON.stringify(kustom));
await evalJs(`document.querySelector('[data-gj-reset-tarif]').click()`);
await sleep(500);

// ===== di bawah ambang + input tidak masuk akal =====
await evalJs(`(() => { const i=document.querySelector('[data-gj-input="gajiPokok"]');
  i.value='5000000'; i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(700);
const nol = await evalJs(`(() => { const r=document.querySelector('${ROOT_SEL}');
  return { note: r.querySelector('[data-gj-pph-note]').textContent,
    bersih: r.querySelector('[data-gj-stat="bersih"]').textContent }; })()`);
check('gaji 5jt di bawah ambang TER A: PPh Rp0 berpenjelasan',
  nol.note.includes('PPh 21 Rp0') && nol.note.includes('5.400.000') && nol.bersih.includes('4.800.000'),
  JSON.stringify(nol));
await evalJs(`(() => { const i=document.querySelector('[data-gj-input="gajiPokok"]');
  i.value='-1000'; i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(500);
const err = await evalJs(`document.querySelector('[data-gj-err]').textContent`);
check('gaji negatif: pesan spesifik, bukan NaN', err.includes('di atas Rp0'), err);
await evalJs(`(() => { const i=document.querySelector('[data-gj-input="gajiPokok"]');
  i.value='10000000'; i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(700);

// ===== sentuh + overflow mobile keadaan terisi =====
await setViewport(390, 844);
await sleep(500);
const audit = await evalJs(`(() => { const root=document.querySelector('${ROOT_SEL}'); const bad=[];
  root.querySelectorAll('button,select,input,a[download]').forEach(el=>{
    if(el.type==='hidden'||el.type==='file'||el.type==='checkbox')return;
    const r=el.getBoundingClientRect(); if(!r.width&&!r.height)return;
    if(getComputedStyle(el).visibility==='hidden')return;
    if(el.closest('[hidden]')||el.closest('details:not([open])'))return;
    if(r.height<43.5)bad.push((el.className||el.tagName)+'['+el.textContent.trim().slice(0,18)+'] '+Math.round(r.width)+'x'+Math.round(r.height));});
  const primer=root.querySelector('[data-gj-primer]');
  return {bad, overflow:document.documentElement.scrollWidth-390,
    primerH: Math.round(primer.getBoundingClientRect().height)}; })()`);
check('mobile 390: sentuh>=44 primer>=52 overflow 0', audit.bad.length === 0 && audit.overflow <= 0 && audit.primerH >= 52, JSON.stringify(audit));
await shots('gaji-bersih-contoh', ROOT_SEL);

// ===== halaman kategori =====
await goto('/kategori/kalkulator-gaji-pajak-umkm/', 'main');
const kat = await evalJs(`(() => ({ title: document.title, h1: document.querySelector('h1').textContent,
  kartu: document.body.innerHTML.includes('/tools/gaji-bersih'),
  overflow: document.documentElement.scrollWidth - innerWidth }))()`);
check('kategori: title spec, H1 nama, kartu gaji-bersih',
  kat.title.includes('Kalkulator Gaji, Pajak & UMKM Indonesia — Gratis, Tanpa Upload')
  && kat.h1 === 'Kalkulator Gaji, Pajak & UMKM' && kat.kartu, JSON.stringify(kat));
await shots('kategori-gaji', 'main');

console.log(`\nSmoke GAJ-2: ${results.filter(Boolean).length}/${results.length} lolos; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
