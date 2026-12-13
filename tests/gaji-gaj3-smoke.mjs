// Smoke CDP Sprint GAJ-3: slip-gaji contoh CONTOH hidup -> edit nama/
// gaji (pratinjau bergerak, watermark hilang), saklar manual + baris
// tambah/naik/hapus, kertas A4, batch CSV (valid + galat per baris +
// duplikat, ketuk pratinjau), handoff parameter gaji-bersih, primer
// cetak memicu iframe print, sentuh >=44/primer >=52, overflow 390px,
// screenshot desktop + mobile keadaan terisi ke
// ~/workspace/design-screenshots/gaji-3/. Sesudah build:
// node tests/gaji-gaj3-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/gaji-3');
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
const ROOT_SEL = '[data-file-tool="slip-gaji"]';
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

// ===== slip-gaji: contoh CONTOH hidup =====
await setViewport(1280, 900);
await goto('/tools/slip-gaji/', ROOT_SEL);
const awal = await evalJs(`(() => { const r=document.querySelector('${ROOT_SEL}');
  const pv=r.querySelector('[data-sg-preview]');
  return {
    title: document.title, h1: document.querySelector('h1').textContent,
    faq: document.querySelectorAll('.faq-item').length,
    contoh: !r.querySelector('[data-sg-contoh]').hidden,
    watermark: pv.textContent.includes('CONTOH'),
    bersih: pv.dataset.bersih, totalP: pv.dataset.totalPenghasilan, totalPot: pv.dataset.totalPotongan,
    kaki: pv.textContent.includes('bukan slip resmi perusahaan'),
    peringatan: r.textContent.includes('pemalsuan dokumen adalah tindak pidana'),
    sticky: r.querySelector('[data-gj-sticky-teks]').textContent,
    primer: r.querySelector('[data-gj-primer]').textContent,
    provenans: r.querySelector('[data-gj-provenans]').textContent,
  }; })()`);
check('contoh CONTOH: bersih 9.400.000 = mesin, watermark+kaki anti-pemalsuan, FAQ 5',
  awal.title.startsWith('Generator Slip Gaji Online') && awal.h1 === 'Generator Slip Gaji'
  && awal.faq === 5 && awal.contoh && awal.watermark
  && awal.bersih === '9400000' && awal.totalP === '10000000' && awal.totalPot === '600000'
  && awal.kaki && awal.peringatan && awal.sticky.includes('9.400.000')
  && awal.primer === 'Cetak / Simpan PDF' && awal.provenans.includes('snapshot'),
  JSON.stringify(awal));
await shots('slip-contoh', ROOT_SEL);

// ===== edit hidup: nama + gaji 15jt, watermark hilang =====
await evalJs(`(() => { const n=document.querySelector('[data-sg-field="karyawan"]');
  n.value='Sari Dewi'; n.dispatchEvent(new Event('input',{bubbles:true}));
  const g=document.querySelector('[data-sg-angka="gajiPokok"]');
  g.value='15000000'; g.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(600);
const hidup = await evalJs(`(() => { const r=document.querySelector('${ROOT_SEL}');
  const pv=r.querySelector('[data-sg-preview]');
  return { contohHidden: r.querySelector('[data-sg-contoh]').hidden,
    watermark: pv.querySelector('.slip-contoh') !== null,
    nama: pv.textContent.includes('Sari Dewi'), bersih: pv.dataset.bersih,
    terbilang: pv.textContent.includes('rupiah #') }; })()`);
check('edit hidup: pratinjau bergerak, CONTOH hilang, terbilang tampil',
  hidup.contohHidden && !hidup.watermark && hidup.nama
  && Number(hidup.bersih) > 9400000 && hidup.terbilang, JSON.stringify(hidup));

// ===== kertas A4 =====
await evalJs(`document.querySelector('[data-sg-kertas="A4"]').click()`);
await sleep(600);
const a4 = await evalJs(`document.querySelector('[data-sg-preview]').className`);
check('kertas A4: kelas pratinjau berpindah', a4.includes('kertas-a4'), a4);
await evalJs(`document.querySelector('[data-sg-kertas="A5"]').click()`);
await sleep(400);

// ===== manual: saklar, tambah baris, naik, hapus =====
await evalJs(`document.querySelector('[data-sg-otomatis]').click()`);
await sleep(500);
await evalJs(`document.querySelector('[data-sg-tambah="potongan"]').click()`);
await sleep(400);
const manual = await evalJs(`(() => { const r=document.querySelector('${ROOT_SEL}');
  return { panelManual: !r.querySelector('[data-sg-panel-manual]').hidden,
    barisPot: r.querySelectorAll('[data-sg-baris="potongan"] .gj-baris-row').length,
    barisPeng: r.querySelectorAll('[data-sg-baris="penghasilan"] .gj-baris-row').length }; })()`);
check('manual: panel baris tampil, potongan turunan + 1 baris baru',
  manual.panelManual && manual.barisPot === 5 && manual.barisPeng === 1, JSON.stringify(manual));
await evalJs(`(() => { const rows=document.querySelectorAll('[data-sg-baris="potongan"] .gj-baris-row');
  const last=rows[rows.length-1];
  const label=last.querySelector('.gj-baris-label'); label.value='Kasbon';
  label.dispatchEvent(new Event('input',{bubbles:true}));
  const jumlah=last.querySelector('.gj-baris-jumlah'); jumlah.value='100000';
  jumlah.dispatchEvent(new Event('input',{bubbles:true}));
  last.querySelectorAll('.gj-baris-btn')[0].click(); })()`);
await sleep(500);
const kasbon = await evalJs(`(() => { const pv=document.querySelector('[data-sg-preview]');
  const rows=[...document.querySelectorAll('[data-sg-baris="potongan"] .gj-baris-label')].map(x=>x.value);
  return { diSlip: pv.textContent.includes('Kasbon'), urutan: rows }; })()`);
check('baris manual Kasbon naik urutan + tampil di slip',
  kasbon.diSlip && kasbon.urutan[3] === 'Kasbon', JSON.stringify(kasbon));
await shots('slip-manual', ROOT_SEL);
await evalJs(`document.querySelector('[data-sg-otomatis]').click()`);
await sleep(500);

// ===== batch CSV: valid + galat + duplikat, ketuk pratinjau =====
await evalJs(`(() => { const t=document.querySelector('[data-sg-csv]');
  t.value=['nama,jabatan,nik,status_ptkp,gaji_pokok,tunjangan_tetap,potongan_lain',
    'Budi Santoso,Staff,001,TK/0,10.000.000,500.000,0',
    'Sari Dewi,Manager,002,K/3,15.000.000,0,25.000',
    ',,003,TK/0,9000000,0,0',
    'Budi Santoso,Staff,001,TK/0,11.000.000,0,0'].join('\\n');
  t.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(900);
const batch = await evalJs(`(() => { const r=document.querySelector('${ROOT_SEL}');
  return { ringkas: r.querySelector('[data-sg-batch-ringkas]')?.textContent ?? '',
    galat: [...r.querySelectorAll('[data-sg-galat] li')].map(x=>x.textContent),
    baris: r.querySelectorAll('[data-sg-batch-row]').length,
    cetakBatch: r.querySelector('[data-sg-cetak-batch]').textContent,
    cetakHidden: r.querySelector('[data-sg-cetak-batch]').hidden }; })()`);
check('batch CSV: 2 valid, galat baris 4+5 dilaporkan, tombol cetak batch',
  batch.baris === 2 && batch.galat.length === 2
  && batch.galat[0].includes('Baris 4') && batch.galat[1].includes('duplikat')
  && !batch.cetakHidden && batch.cetakBatch.includes('2 slip'), JSON.stringify(batch));
await evalJs(`document.querySelector('[data-sg-batch-row="1"]').click()`);
await sleep(600);
const batchPv = await evalJs(`(() => { const pv=document.querySelector('[data-sg-preview]');
  return { nama: pv.textContent.includes('Sari Dewi'), bersih: pv.dataset.bersih }; })()`);
check('ketuk karyawan batch: pratinjau slipnya tampil',
  batchPv.nama && Number(batchPv.bersih) > 13000000, JSON.stringify(batchPv));
await shots('slip-batch', ROOT_SEL);
for (const [name, sel] of [
  ['slip-pratinjau', '[aria-label="Pratinjau slip gaji"]'],
  ['slip-batch-panel', '[aria-label="Batch CSV banyak karyawan"]'],
  ['slip-komponen', '[aria-label="Komponen gaji"]'],
]) {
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

// ===== primer cetak memicu iframe print =====
await evalJs(`document.querySelector('[data-gj-primer]').click()`);
await sleep(1200);
const cetak = await evalJs(`(() => ({ frame: document.querySelector('[data-sg-print-frame]') !== null,
  note: document.querySelector('[data-sg-primer-note]').textContent }))()`);
check('primer cetak: iframe print terpasang + catatan dialog',
  cetak.frame && cetak.note.includes('Dialog cetak'), JSON.stringify(cetak));

// ===== profil opt-in: simpan lalu hapus =====
await evalJs(`document.querySelector('[data-sg-profil]').click()`);
await sleep(400);
const profil1 = await evalJs(`localStorage.getItem('free.slip-gaji-profil.v1')`);
await evalJs(`document.querySelector('[data-sg-profil]').click()`);
await sleep(400);
const profil2 = await evalJs(`localStorage.getItem('free.slip-gaji-profil.v1')`);
check('profil opt-in: tersimpan hanya perusahaan, mati = terhapus',
  profil1 !== null && profil1.includes('perusahaan') && !profil1.includes('Budi')
  && profil2 === null, JSON.stringify({ profil1, profil2 }));

// ===== sentuh + overflow mobile keadaan terisi =====
await setViewport(390, 844);
await sleep(500);
const audit = await evalJs(`(() => { const root=document.querySelector('${ROOT_SEL}'); const bad=[];
  root.querySelectorAll('button,select,input,textarea,label.gj-unggah').forEach(el=>{
    if(el.type==='hidden'||el.type==='file'||el.type==='checkbox')return;
    const r=el.getBoundingClientRect(); if(!r.width&&!r.height)return;
    if(getComputedStyle(el).visibility==='hidden')return;
    if(el.closest('[hidden]'))return;
    if(r.height<43.5)bad.push((el.className||el.tagName)+'['+el.textContent.trim().slice(0,18)+'] '+Math.round(r.width)+'x'+Math.round(r.height));});
  const primer=root.querySelector('[data-gj-primer]');
  return {bad, overflow:document.documentElement.scrollWidth-390,
    primerH: Math.round(primer.getBoundingClientRect().height)}; })()`);
check('mobile 390: sentuh>=44 primer>=52 overflow 0', audit.bad.length === 0 && audit.overflow <= 0 && audit.primerH >= 52, JSON.stringify(audit));
await evalJs(`window.scrollTo(0,0)`); await sleep(400);
await shots('slip-terisi', ROOT_SEL);

// ===== handoff gaji-bersih -> slip-gaji =====
await goto('/tools/gaji-bersih/', '[data-file-tool="gaji-bersih"]');
await evalJs(`(() => { const i=document.querySelector('[data-gj-input="gajiPokok"]');
  i.value='12000000'; i.dispatchEvent(new Event('input',{bubbles:true}));
  document.querySelector('[data-gj-status="K/1"]').click(); })()`);
await sleep(600);
await evalJs(`document.querySelector('[data-gj-primer]').click()`);
await waitFor(`location.pathname.includes('/tools/slip-gaji') && document.querySelector('${ROOT_SEL} [data-sg-preview]')`, 30000, 'handoff');
await sleep(900);
const handoff = await evalJs(`(() => { const r=document.querySelector('${ROOT_SEL}');
  return { url: location.search, note: !r.querySelector('[data-sg-handoff]').hidden,
    gaji: r.querySelector('[data-sg-angka="gajiPokok"]').value,
    status: r.querySelector('[data-sg-status="K/1"]').getAttribute('aria-pressed'),
    contohHidden: r.querySelector('[data-sg-contoh]').hidden,
    bersih: r.querySelector('[data-sg-preview]').dataset.bersih }; })()`);
check('handoff: parameter lokal terbaca, status K/1, bukan contoh',
  handoff.url.includes('gajiPokok=12000000') && handoff.note
  && handoff.gaji === '12.000.000' && handoff.status === 'true'
  && handoff.contohHidden && Number(handoff.bersih) > 10000000, JSON.stringify(handoff));
await shots('slip-handoff', ROOT_SEL);

console.log(`\nSmoke GAJ-3: ${results.filter(Boolean).length}/${results.length} lolos; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
