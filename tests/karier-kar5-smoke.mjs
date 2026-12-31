// Smoke CDP Sprint KAR-5: gabung-berkas-lamaran + checklist-dokumen-seleksi
// keadaan kosong+terisi+hasil, meja susun contoh acak -> urutan saran,
// daftar isi nomor halaman hidup, kartu error berkas rusak, unduh PDF,
// chip seleksi + cincin progres + tenggat + ekspor, sentuh >=44/primer
// >=52, overflow 390px, screenshot desktop + mobile ke
// ~/workspace/design-screenshots/ekspansi-fase1-kar5/. Sesudah build:
// node tests/karier-kar5-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase1-kar5');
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

// ===== generator-surat-resmi desktop: contoh izin kerja =====

// ===== gabung-berkas-lamaran: kosong -> contoh acak -> urutan saran =====
await setViewport(1280, 900);
await goto('gabung-berkas-lamaran', '[data-gb]');
const kosongGb = await evalJs(`(() => ({
  slots: document.querySelectorAll('.gb-slots li').length,
  meter: document.querySelector('[data-meter]').textContent,
  dlDisabled: document.querySelector('[data-download]').disabled,
  title: document.title, h1: document.querySelector('h1').textContent,
  faq: document.querySelectorAll('.faq-item').length,
}))()`);
check('gabung kosong: slot urutan saran + unduh nonaktif + title/H1/FAQ spec',
  kosongGb.slots === 7 && kosongGb.dlDisabled && kosongGb.title.startsWith('Gabung Berkas Lamaran Jadi Satu PDF')
  && kosongGb.h1 === 'Gabung Berkas Lamaran' && kosongGb.faq === 5, JSON.stringify(kosongGb));
await shots('gabung-kosong', '[data-gb]');

await setViewport(1280, 900);
await evalJs(`document.querySelector('[data-example]').click()`);
await waitFor(`document.querySelectorAll('.gb-card').length === 5`, 60000, 'contoh gabung terisi');
await sleep(800);
const acak = await evalJs(`(() => ({
  kinds: [...document.querySelectorAll('[data-kind]')].map(s => s.value),
  meter: document.querySelector('[data-meter]').textContent,
  toc: document.querySelector('[data-toclist]').textContent.replace(/\\s+/g,' '),
  dl: document.querySelector('[data-download]').textContent,
}))()`);
check('contoh acak: 5 kartu berlabel jenis + meter + daftar isi hidup',
  acak.kinds[0] === 'ktp' && /5 dokumen/.test(acak.meter) && /hlm\. 2/.test(acak.toc) && /PDF Gabungan \(6 halaman/.test(acak.dl),
  JSON.stringify(acak));
await shots('gabung-acak-terisi', '[data-gb]');

await setViewport(1280, 900);
await evalJs(`document.querySelector('[data-suggest]').click()`);
await sleep(600);
const urut = await evalJs(`(() => ({
  kinds: [...document.querySelectorAll('[data-kind]')].map(s => s.value),
  toc: document.querySelector('[data-toclist]').textContent.replace(/\\s+/g,' '),
}))()`);
check('urutan saran satu ketuk + nomor isi dihitung ulang',
  JSON.stringify(urut.kinds) === JSON.stringify(['surat-lamaran','cv','ijazah','ktp','pas-foto'])
  && /Surat Lamaran.*hlm\. 2/.test(urut.toc) && /Pas Foto.*hlm\. 6/.test(urut.toc), JSON.stringify(urut));

// Naik/turun + rotasi mengubah urutan/meter.
await evalJs(`document.querySelectorAll('.gb-card')[4].querySelector('[data-act="up"]').click()`);
await sleep(400);
const geser = await evalJs(`[...document.querySelectorAll('[data-kind]')].map(s => s.value)`);
check('tombol naik menggeser kartu', geser[3] === 'pas-foto' && geser[4] === 'ktp', geser.join(','));
await evalJs(`document.querySelectorAll('.gb-card')[4].querySelector('[data-act="rotate"]').click()`);
await sleep(400);
const rot = await evalJs(`document.querySelectorAll('.gb-card')[4].textContent`);
check('rotasi per kartu 90 derajat', /diputar 90°/.test(rot), rot.replace(/\s+/g,' ').slice(0,90));

// Berkas rusak -> kartu error, yang lain tetap.
await evalJs(`(() => {
  const input = document.querySelector('[data-file]');
  const dt = new DataTransfer();
  dt.items.add(new File(['bukan pdf sama sekali'], 'rusak.pdf', { type: 'application/pdf' }));
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await waitFor(`document.querySelector('.gb-card-error')`, 30000, 'kartu error');
const err = await evalJs(`(() => ({
  text: document.querySelector('.gb-card-error').textContent.replace(/\\s+/g,' '),
  meter: document.querySelector('[data-meter]').textContent,
}))()`);
check('kartu error berkas rusak + meter jujur', /rusak atau bukan PDF/.test(err.text) && /1 berkas error/.test(err.meter), err.meter);
await evalJs(`document.querySelector('.gb-card-error [data-act="del"]').click()`);
await sleep(400);

// Kompres target MB: peringatan hasil gambar tampil.
await evalJs(`document.querySelector('[data-compress]').click()`);
await sleep(400);
const kompres = await evalJs(`(() => ({
  warn: document.querySelector('.gb-warn').textContent,
  meter: document.querySelector('[data-meter]').textContent,
}))()`);
check('kompres target MB berlabel hasil gambar', /teks asli hilang/.test(kompres.warn) && /target maks 5 MB/.test(kompres.meter), kompres.meter);
await shots('gabung-terisi-kompres', '[data-gb]');

// Unduh PDF gabungan.
await setViewport(1280, 900);
await evalJs(`document.querySelector('[data-download]').click()`);
await waitFor(`/terunduh/.test(document.querySelector('[data-msg]').textContent)`, 60000, 'unduh gabung');
const dlGb = await evalJs(`document.querySelector('[data-msg]').textContent`);
check('unduh PDF gabungan 6 halaman', /6 halaman/.test(dlGb), dlGb);

// Mobile gabung terisi: audit sentuh + overflow.
await setViewport(390, 844);
await goto('gabung-berkas-lamaran', '[data-gb]');
await evalJs(`document.querySelector('[data-example]').click()`);
await waitFor(`document.querySelectorAll('.gb-card').length === 5`, 60000, 'contoh gabung mobile');
await sleep(800);
await audit('[data-gb]', '[data-download]', 'gabung mobile terisi');
await shots('gabung-mobile-terisi', '[data-gb]');

// ===== checklist-dokumen-seleksi =====
await setViewport(1280, 900);
await goto('checklist-dokumen-seleksi', '[data-cl]');
await evalJs(`localStorage.removeItem('free.checklist-dokumen-seleksi.v1')`);
await goto('checklist-dokumen-seleksi', '[data-cl]');
await sleep(600);
const awalCl = await evalJs(`(() => ({
  chips: [...document.querySelectorAll('[data-sel]')].map(b => b.textContent),
  ribbon: document.querySelector('[data-ribbon]').textContent.replace(/\\s+/g,' '),
  items: document.querySelectorAll('.cl-item').length,
  pct: document.querySelector('[data-pct]').textContent,
  title: document.title, h1: document.querySelector('h1').textContent,
  faq: document.querySelectorAll('.faq-item').length,
}))()`);
check('checklist CPNS: 6 chip, pita sumber resmi, title/H1/FAQ spec',
  awalCl.chips.length === 6 && /Dibekukan dari sumber resmi/.test(awalCl.ribbon)
  && /KemenPANRB/.test(awalCl.ribbon) && awalCl.items === 6 && awalCl.pct === '0%'
  && awalCl.title.startsWith('Checklist Dokumen CPNS') && awalCl.h1 === 'Checklist Dokumen Seleksi' && awalCl.faq === 5,
  JSON.stringify(awalCl).slice(0, 220));
await shots('checklist-cpns-kosong', '[data-cl]');

// Centang 3 butir -> cincin progres hidup.
await setViewport(1280, 900);
for (const i of [0, 1, 2]) {
  await evalJs(`document.querySelectorAll('.cl-item')[${i}].click()`);
  await sleep(350);
}
const prog = await evalJs(`(() => ({
  pct: document.querySelector('[data-pct]').textContent,
  count: document.querySelector('[data-count]').textContent,
  remaining: document.querySelector('[data-remaining]').textContent,
  done: document.querySelectorAll('.cl-done').length,
}))()`);
check('centang 3/6 -> cincin 50% + sisa terlihat',
  prog.pct === '50%' && prog.count === '3/6 siap' && prog.done === 3 && /Sisa 3 dokumen/.test(prog.remaining),
  JSON.stringify(prog));

// Tenggat + hitung mundur.
await evalJs(`(() => { const d = new Date(Date.now() + 8*86400000);
  const iso = d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const i = document.querySelector('[data-deadline]'); i.value = iso;
  i.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await sleep(400);
const cd = await evalJs(`document.querySelector('[data-countdown]').textContent`);
check('tenggat hitung mundur 8 hari', /8 hari lagi/.test(cd), cd);
await shots('checklist-cpns-terisi', '[data-cl]');

// Ekspor .ics + PDF.
await setViewport(1280, 900);
await evalJs(`document.querySelector('[data-export-ics]').click()`);
await sleep(500);
const icsMsg = await evalJs(`document.querySelector('[data-msg]').textContent`);
check('ekspor pengingat .ics', /\.ics terunduh/.test(icsMsg), icsMsg);
await evalJs(`document.querySelector('[data-export-pdf]').click()`);
await waitFor(`/terunduh sebagai PDF/.test(document.querySelector('[data-msg]').textContent)`, 30000, 'ekspor pdf checklist');
check('ekspor checklist PDF teks', true, await evalJs(`document.querySelector('[data-msg]').textContent`));

// Tambah + sunting + hapus butir.
await evalJs(`(() => { const i = document.querySelector('[data-addtitle]');
  i.value = 'Sertifikat TOEFL contoh'; document.querySelector('[data-addform]').requestSubmit(); })()`);
await sleep(400);
const tambah = await evalJs(`document.querySelectorAll('.cl-item').length`);
check('tambah butir sendiri', tambah === 7, String(tambah));
await evalJs(`document.querySelectorAll('.cl-item')[6].querySelector('[data-act="del"]').click()`);
await sleep(400);
check('hapus butir', (await evalJs(`document.querySelectorAll('.cl-item').length`)) === 6);

// Chip PPPK: pita generik belum dataset resmi.
await evalJs(`document.querySelector('[data-sel="pppk"]').click()`);
await sleep(500);
const pppk = await evalJs(`document.querySelector('[data-ribbon]').textContent.replace(/\\s+/g,' ')`);
check('PPPK pita daftar awal generik', /belum dataset resmi/.test(pppk), pppk.slice(0, 110));

// Chip SNPMB: sumber resmi (jadwal + ketentuan 2027 tayang, biaya berlabel 2026 opsi A, validUntil 6 Apr 2027).
await evalJs(`document.querySelector('[data-sel="snpmb"]').click()`);
await sleep(500);
const snpmb = await evalJs(`(() => ({
  ribbon: document.querySelector('[data-ribbon]').textContent.replace(/\\s+/g,' '),
  items: document.querySelectorAll('.cl-item').length,
}))()`);
check('SNPMB dari snpmb.id resmi', /SNPMB/.test(snpmb.ribbon) && snpmb.items === 7, snpmb.ribbon.slice(0, 130));
await shots('checklist-snpmb', '[data-cl]');

// Centang CPNS pulih sesudah muat ulang (lokal per seleksi).
await goto('checklist-dokumen-seleksi', '[data-cl]');
await sleep(600);
const pulih = await evalJs(`document.querySelector('[data-count]').textContent`);
check('centang lokal CPNS pulih', pulih === '3/6 siap', pulih);

// Selesaikan semua -> keadaan lengkap + CTA gabung berkas.
await setViewport(1280, 900);
for (const i of [3, 4, 5]) {
  await evalJs(`document.querySelectorAll('.cl-item')[${i}].click()`);
  await sleep(300);
}
const lengkap = await evalJs(`(() => ({
  pct: document.querySelector('[data-pct]').textContent,
  completeHidden: document.querySelector('[data-complete]').hidden,
  cta: document.querySelector('.cl-cta')?.getAttribute('href'),
}))()`);
check('lengkap 100% + ajakan gabung berkas',
  lengkap.pct === '100%' && !lengkap.completeHidden && lengkap.cta === '/tools/gabung-berkas-lamaran/',
  JSON.stringify(lengkap));
await shots('checklist-lengkap', '[data-cl]');

// Mobile checklist terisi.
await setViewport(390, 844);
await goto('checklist-dokumen-seleksi', '[data-cl]');
await sleep(700);
await audit('[data-cl]', '[data-export-pdf]', 'checklist mobile terisi');
await shots('checklist-mobile-terisi', '[data-cl]');

console.log(`\n${results.filter(Boolean).length}/${results.length} cek lolos; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
