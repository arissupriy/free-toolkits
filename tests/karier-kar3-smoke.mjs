// Smoke CDP Sprint KAR-3: cv-ats keadaan terisi (contoh), ketik->pratinjau,
// tempel lowongan->highlight, unduh+ekstrak PDF teks, tab surat anchor,
// mobile tab [Isi|Pratinjau|Cek], sentuh >=44/primer >=52, overflow 390px,
// screenshot desktop + mobile ke ~/workspace/design-screenshots/ekspansi-fase1-kar3/.
// Pakai sesudah build: node tests/karier-kar3-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase1-kar3');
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
  await evalJs(`document.querySelector('${rootSel}').scrollIntoView()`); await sleep(600);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('${rootSel}').scrollIntoView()`); await sleep(600);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}

// ===== cv-ats desktop: contoh terisi =====
await setViewport(1280, 900);
await goto('cv-ats', '[data-cv]');
await waitFor(`document.querySelector('.cv-sheet')?.textContent.includes('Sari Contoh Wulandari')`, 30000, 'pratinjau contoh');
await sleep(1400); // label ukuran PDF (debounce)
const awal = await evalJs(`(() => ({
  chip: document.querySelector('[data-pagechip]').textContent,
  dl: document.querySelector('[data-download="cv"]').textContent,
  sheets: document.querySelectorAll('.cv-sheet').length,
  checks: [...document.querySelectorAll('.cv-checklist li')].map(li => li.dataset.state),
  faq: document.querySelectorAll('.faq-item').length,
  title: document.title, h1: document.querySelector('h1').textContent,
  banner: document.querySelector('[data-banner-text]').textContent,
}))()`);
console.log('cv-ats awal:', JSON.stringify(awal));
check('contoh 1 halaman + label unduh berukuran KB', awal.sheets === 1 && /1 halaman/.test(awal.chip) && /PDF, \d+ KB/.test(awal.dl), awal.chip + ' | ' + awal.dl);
check('cek format contoh semua ok + FAQ 5 + title/H1 spec', awal.checks.every(s => s === 'ok') && awal.faq === 5 && awal.title.startsWith('Buat CV ATS') && awal.h1 === 'Pembuat CV ATS & Surat Lamaran', awal.title);
check('banner data contoh jelas', /data contoh/i.test(awal.banner), awal.banner.slice(0, 60));

// Ketik nama -> pratinjau berubah hidup.
await evalJs(`(() => { const i=document.querySelector('[data-field="name"]'); i.focus(); i.value='Budi Uji Coba'; i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await waitFor(`document.querySelector('.cv-sheet').textContent.includes('Budi Uji Coba')`, 10000, 'ketik->pratinjau');
check('ketik nama -> lembar A4 berubah', true);

// Tempel lowongan -> chip kata kunci + highlight di pratinjau.
await evalJs(`(() => { const t=document.querySelector('[data-job]'); t.value='Dibutuhkan staf administrasi mahir Microsoft Excel, pengarsipan, dan layanan pelanggan. Diutamakan bisa SAP dan bahasa Mandarin.'; t.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(500);
const kw = await evalJs(`(() => ({
  hit: [...document.querySelectorAll('.cv-kwchip[data-state="hit"]')].map(c => c.textContent.trim()),
  miss: [...document.querySelectorAll('.cv-kwchip[data-state="miss"]')].map(c => c.textContent.trim()),
  marks: document.querySelectorAll('.cv-sheet mark').length,
  sum: document.querySelector('.cv-kw-sum')?.textContent || '',
}))()`);
console.log('kata kunci:', JSON.stringify(kw));
check('kata kunci hadir/hilang + highlight pratinjau', kw.hit.some(h => /excel/i.test(h)) && kw.miss.some(m => /sap|mandarin/i.test(m)) && kw.marks > 0, kw.sum);

// Template visual -> cek format memperingatkan bukan ATS.
await evalJs(`document.querySelector('[data-template="visual"]').click()`);
await sleep(500);
const vis = await evalJs(`document.querySelectorAll('.cv-checklist li')[1].textContent`);
check('template visual dilabeli bukan ATS di cek', /bukan untuk ATS/i.test(vis), vis.slice(0, 80));
await evalJs(`document.querySelector('[data-template="klasik"]').click()`);
await sleep(400);
await shots('cv-ats-terisi', '[data-cv]');

// Unduh PDF teks + uji ekstrak.
await setViewport(1280, 900);
await evalJs(`document.querySelector('[data-download="cv"]').click()`);
await waitFor(`/terunduh/.test(document.querySelector('[data-msg]').textContent)`, 30000, 'unduh CV');
const dlMsg = await evalJs(`document.querySelector('[data-msg]').textContent`);
check('unduh CV PDF teks asli', /teks asli/.test(dlMsg), dlMsg);
await evalJs(`document.querySelector('[data-extract]').click()`);
await waitFor(`document.querySelector('[data-extract-text]').textContent.includes('Budi Uji Coba')`, 60000, 'uji ekstrak');
const ex = await evalJs(`document.querySelector('[data-extract-note]').textContent`);
check('uji ekstrak teks memuat nama fixture', /karakter teks asli/.test(ex), ex.slice(0, 90));

// Tab surat lamaran: susun dari profil -> pratinjau perihal.
await evalJs(`document.querySelector('[data-tab="surat"]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-draft-letter]').click()`);
await sleep(600);
const surat = await evalJs(`(() => ({
  sheet: document.querySelector('.cv-sheet').textContent,
  chip: document.querySelector('[data-pagechip]').textContent,
  hash: location.hash,
}))()`);
check('surat dari profil: perihal + nama + 1 halaman + anchor', /Perihal: Lamaran Pekerjaan/.test(surat.sheet) && /Budi Uji Coba/.test(surat.sheet) && /1 halaman/.test(surat.chip) && surat.hash === '#surat-lamaran', surat.chip);
await shots('cv-ats-surat', '[data-cv]');

// Anchor langsung membuka tab surat.
await send('Page.navigate', { url: `${BASE}/tools/cv-ats/#surat-lamaran` });
await waitFor(`document.querySelector('[data-cv]') && !document.querySelector('[data-form-surat]').hidden`, 30000, 'anchor surat');
check('anchor #surat-lamaran membuka tab surat', true);

// Draf lokal: nama hasil ketikan pulih sesudah muat ulang.
await send('Page.navigate', { url: `${BASE}/tools/cv-ats/` });
await waitFor(`document.querySelector('[data-field="name"]')?.value === 'Budi Uji Coba'`, 30000, 'draf pulih');
const draft = await evalJs(`({ wipeHidden: document.querySelector('[data-wipe]').hidden, banner: document.querySelector('[data-banner-text]').textContent })`);
check('draf lokal pulih + tombol hapus draf tampil', !draft.wipeHidden && /free\.cv-ats\.v1/.test(draft.banner), draft.banner.slice(0, 70));

// ===== mobile 390: tab Isi|Pratinjau|Cek =====
await setViewport(390, 844);
await goto('cv-ats', '[data-cv]');
await sleep(800);
const mob = await evalJs(`(() => {
  const bar = document.querySelector('.cv-mobilebar');
  const tabs = [...document.querySelectorAll('[data-mtab-btn]')].map(b => Math.round(b.getBoundingClientRect().height));
  return { barVisible: getComputedStyle(bar).display !== 'none', tabs,
    isiVisible: document.querySelector('[data-panel="isi"]').offsetParent !== null,
    overflow: document.documentElement.scrollWidth - 390 };
})()`);
check('mobile: bar unduh+tab tampil, tab >=48px, overflow 0', mob.barVisible && mob.tabs.every(h => h >= 48) && mob.overflow <= 0, JSON.stringify(mob));
await audit('[data-cv]', '[data-download-mobile]', 'cv-ats mobile isi');
await shots('cv-ats-mobile-isi', '[data-cv]');
await setViewport(390, 844);
await evalJs(`document.querySelector('[data-mtab-btn="pratinjau"]').click()`);
await sleep(600);
const prev = await evalJs(`(() => ({
  sheetVisible: document.querySelector('[data-panel="pratinjau"]').offsetParent !== null,
  formHidden: document.querySelector('[data-panel="isi"]').offsetParent === null,
  overflow: document.documentElement.scrollWidth - 390,
}))()`);
check('mobile tab Pratinjau: lembar tampil, form sembunyi, overflow 0', prev.sheetVisible && prev.formHidden && prev.overflow <= 0, JSON.stringify(prev));
await audit('[data-cv]', '[data-download-mobile]', 'cv-ats mobile pratinjau');
await evalJs(`document.querySelector('[data-panel="pratinjau"]').scrollIntoView()`);
await sleep(500);
let cap = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(join(SHOTS, 'cv-ats-mobile-pratinjau.png'), Buffer.from(cap.result.data, 'base64'));
await evalJs(`document.querySelector('[data-mtab-btn="cek"]').click()`);
await sleep(500);
const cekMob = await evalJs(`(() => ({
  cekVisible: document.querySelector('[data-panel="cek"]').offsetParent !== null,
  overflow: document.documentElement.scrollWidth - 390,
}))()`);
check('mobile tab Cek tampil, overflow 0', cekMob.cekVisible && cekMob.overflow <= 0, JSON.stringify(cekMob));
await evalJs(`document.querySelector('[data-panel="cek"]').scrollIntoView()`);
await sleep(500);
cap = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(join(SHOTS, 'cv-ats-mobile-cek.png'), Buffer.from(cap.result.data, 'base64'));

// Keadaan kosong (hapus draf -> contoh -> kosongkan) desktop+mobile.
await evalJs(`localStorage.removeItem('free.cv-ats.v1')`);
await goto('cv-ats', '[data-cv]');
await waitFor(`document.querySelector('.cv-sheet')?.textContent.includes('Sari Contoh')`, 30000, 'contoh lagi');
await evalJs(`document.querySelector('[data-clear]').click()`);
await sleep(600);
const empty = await evalJs(`(() => ({
  sheet: document.querySelector('.cv-sheet').textContent,
  kontak: document.querySelectorAll('.cv-checklist li')[0].dataset.state,
}))()`);
check('keadaan kosong: placeholder nama + cek kontak memperingatkan', /Nama Kamu/.test(empty.sheet) && empty.kontak === 'warn', empty.sheet.slice(0, 40));
await shots('cv-ats-kosong', '[data-cv]');

console.log(`\n${results.filter(Boolean).length}/${results.length} cek lolos; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
