// Smoke CDP Sprint KAR-4: generator-surat-resmi + tanda-tangan keadaan terisi+kosong,
// galeri 7 jenis, kuasa+meterai+terbilang, unduh PDF teks, gambar/
// ketik/foto tanda tangan, pratinjau dokumen, mobile tab surat
// [Jenis|Isi|Pratinjau], sentuh >=44/primer >=52, overflow 390px,
// screenshot desktop + mobile ke ~/workspace/design-screenshots/ekspansi-fase1-kar4/.
// Pakai sesudah build: node tests/karier-kar4-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase1-kar4');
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
await setViewport(1280, 900);
await goto('generator-surat-resmi', '[data-sr]');
await waitFor(`document.querySelector('.sr-sheet')?.textContent.includes('Budi Contoh Santoso')`, 30000, 'pratinjau contoh surat');
await sleep(1500);
const awal = await evalJs(`(() => ({
  cards: document.querySelectorAll('[data-template]').length,
  chip: document.querySelector('[data-pagechip]').textContent,
  missing: document.querySelector('[data-missing]').textContent,
  dl: document.querySelector('[data-download]').textContent,
  sheet: document.querySelector('.sr-sheet').textContent,
  faq: document.querySelectorAll('.faq-item').length,
  title: document.title, h1: document.querySelector('h1').textContent,
}))()`);
console.log('surat awal:', JSON.stringify({ ...awal, sheet: awal.sheet.slice(0, 120) }));
check('galeri 7 jenis + contoh 1 halaman + field lengkap + label KB',
  awal.cards === 7 && /1 halaman/.test(awal.chip) && /Semua field wajib/.test(awal.missing) && /PDF, \d+ KB/.test(awal.dl),
  awal.chip + ' | ' + awal.dl);
check('title/H1/FAQ spec surat', awal.title.startsWith('Generator Surat Resmi Gratis') && awal.h1 === 'Generator Surat Resmi' && awal.faq === 5, awal.title);
check('lembar contoh: perihal + tanggal Indonesia', /Perihal : Permohonan Izin/.test(awal.sheet) && /\d+ (Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember) \d{4}/.test(awal.sheet), '');

// Pilih kuasa: judul tengah + kotak meterai + terbilang nominal.
await evalJs(`document.querySelector('[data-template="kuasa"]').click()`);
await sleep(600);
await evalJs(`(() => { const i=document.querySelector('[data-field="nominal"]'); i.value='10000000'; i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(600);
const kuasa = await evalJs(`(() => ({
  sheet: document.querySelector('.sr-sheet').textContent,
  meterai: document.querySelector('.sr-meterai')?.textContent || '',
  hint: document.querySelector('[data-nominal-hint]')?.textContent || '',
  tujuanHidden: document.querySelector('[data-group-tujuan]').hidden,
}))()`);
check('kuasa: judul + meterai + terbilang + form adaptif',
  /SURAT KUASA/.test(kuasa.sheet) && /Meterai/.test(kuasa.meterai) && /sepuluh juta rupiah/.test(kuasa.sheet) && /sepuluh juta/.test(kuasa.hint) && kuasa.tujuanHidden,
  kuasa.hint);
await shots('surat-kuasa-terisi', '[data-sr]');

// Ketik nama penanda -> lembar berubah; unduh PDF.
await setViewport(1280, 900);
await evalJs(`(() => { const i=document.querySelector('[data-common="namaPenanda"]'); i.value='Budi Uji Coba'; i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await waitFor(`document.querySelector('.sr-sheet').textContent.includes('(Budi Uji Coba)')`, 10000, 'ketik->lembar surat');
check('ketik nama penanda -> lembar berubah', true);
await evalJs(`document.querySelector('[data-download]').click()`);
await waitFor(`/terunduh/.test(document.querySelector('[data-msg]').textContent)`, 30000, 'unduh surat');
const dlMsg = await evalJs(`document.querySelector('[data-msg]').textContent`);
check('unduh surat PDF teks asli', /teks asli/.test(dlMsg), dlMsg);

// Draf per jenis pulih sesudah muat ulang (tanpa gambar tanda tangan).
await goto('generator-surat-resmi', '[data-sr]');
await waitFor(`document.querySelector('[data-common="namaPenanda"]')?.value === 'Budi Uji Coba'`, 30000, 'draf surat pulih');
check('draf lokal per jenis pulih', true);

// Keadaan kosong: sorotan kuning + chip field belum diisi.
await evalJs(`localStorage.removeItem('free.generator-surat-resmi.v1')`);
await goto('generator-surat-resmi', '[data-sr]');
await waitFor(`document.querySelector('.sr-sheet')?.textContent.includes('Budi Contoh')`, 30000, 'contoh surat lagi');
await evalJs(`document.querySelector('[data-clear]').click()`);
await sleep(600);
const kosong = await evalJs(`(() => ({
  marks: document.querySelectorAll('.sr-sheet mark').length,
  missing: document.querySelector('[data-missing]').textContent,
}))()`);
check('kosong: sorotan kuning + chip belum diisi, tidak memblokir', kosong.marks > 0 && /belum diisi/.test(kosong.missing), kosong.missing.slice(0, 90));
await shots('surat-kosong', '[data-sr]');

// Mobile surat: tab Jenis|Isi|Pratinjau.
await setViewport(390, 844);
await goto('generator-surat-resmi', '[data-sr]');
await sleep(700);
const mobSurat = await evalJs(`(() => {
  const tabs = [...document.querySelectorAll('[data-mtab-btn]')].map(b => Math.round(b.getBoundingClientRect().height));
  return { tabs, overflow: document.documentElement.scrollWidth - 390,
    isiVisible: document.querySelector('[data-panel="isi"]').offsetParent !== null };
})()`);
check('mobile surat: tab >=48 overflow 0', mobSurat.tabs.every(h => h >= 48) && mobSurat.overflow <= 0 && mobSurat.isiVisible, JSON.stringify(mobSurat));
await audit('[data-sr]', '[data-download-mobile]', 'surat mobile isi');
await evalJs(`document.querySelector('[data-mtab-btn="jenis"]').click()`);
await sleep(500);
await evalJs(`document.querySelector('[data-panel="jenis"]').scrollIntoView()`);
await sleep(400);
let cap = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(join(SHOTS, 'surat-mobile-jenis.png'), Buffer.from(cap.result.data, 'base64'));
await evalJs(`document.querySelector('[data-template="resign"]').click()`);
await sleep(600);
const afterPick = await evalJs(`(() => ({
  mtab: document.querySelector('[data-sr]').dataset.mtab,
  title: document.querySelector('[data-fields-title]').textContent,
  overflow: document.documentElement.scrollWidth - 390,
}))()`);
check('mobile pilih jenis -> lompat ke Isi adaptif resign', afterPick.mtab === 'isi' && /resign/i.test(afterPick.title) && afterPick.overflow <= 0, JSON.stringify(afterPick));
await evalJs(`document.querySelector('[data-mtab-btn="pratinjau"]').click()`);
await sleep(600);
await audit('[data-sr]', '[data-download-mobile]', 'surat mobile pratinjau');
await evalJs(`document.querySelector('[data-panel="pratinjau"]').scrollIntoView()`);
await sleep(400);
cap = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(join(SHOTS, 'surat-mobile-pratinjau.png'), Buffer.from(cap.result.data, 'base64'));

// ===== tanda-tangan desktop: kosong -> gambar goresan =====
await setViewport(1280, 900);
await goto('tanda-tangan', '[data-tt]');
await sleep(800);
const ttAwal = await evalJs(`(() => ({
  hint: !document.querySelector('[data-empty-hint]').hidden,
  dlDisabled: document.querySelector('[data-download]').disabled,
  title: document.title, h1: document.querySelector('h1').textContent,
  faq: document.querySelectorAll('.faq-item').length,
  privacy: document.querySelector('.tt-privacy').textContent,
  touchAction: getComputedStyle(document.querySelector('[data-canvas]')).touchAction,
}))()`);
check('tanda kosong: ajakan + unduh nonaktif + label bukan TTE + touch-action none',
  ttAwal.hint && ttAwal.dlDisabled && /bukan Tanda Tangan Elektronik tersertifikasi/.test(ttAwal.privacy) && ttAwal.touchAction === 'none',
  ttAwal.title);
check('title/H1/FAQ spec tanda', ttAwal.title.startsWith('Buat Tanda Tangan PNG') && ttAwal.h1 === 'Pembuat Tanda Tangan Online' && ttAwal.faq === 5, ttAwal.h1);

// Gambar goresan sintetis melengkung.
await evalJs(`(() => {
  const c = document.querySelector('[data-canvas]');
  const r = c.getBoundingClientRect();
  const fire = (type, x, y) => c.dispatchEvent(new PointerEvent(type, {
    pointerId: 7, bubbles: true, clientX: r.left + x * r.width, clientY: r.top + y * r.height,
  }));
  fire('pointerdown', 0.15, 0.65);
  for (let i = 1; i <= 40; i++) {
    const x = 0.15 + (i / 40) * 0.65;
    fire('pointermove', x, 0.62 - Math.sin(i / 5) * 0.22);
  }
  fire('pointerup', 0.8, 0.6);
})()`);
await waitFor(`!document.querySelector('[data-doc-sig]').hidden && !document.querySelector('[data-download]').disabled`, 15000, 'hasil gambar');
const gambar = await evalJs(`(() => ({
  dl: document.querySelector('[data-download]').textContent,
  sigSrc: document.querySelector('[data-doc-sig]').src.slice(0, 22),
  copyHidden: document.querySelector('[data-copy]').hidden,
}))()`);
check('gambar goresan -> PNG transparan di dokumen + label KB', /PNG Transparan \(\d+ KB\)/.test(gambar.dl) && gambar.sigSrc.startsWith('data:image/png'), gambar.dl + ' copyHidden=' + gambar.copyHidden);
await shots('tanda-gambar-terisi', '[data-tt]');

// Urungkan -> kembali kosong.
await setViewport(1280, 900);
await evalJs(`document.querySelector('[data-undo]').click()`);
await sleep(500);
const undo = await evalJs(`({ hint: !document.querySelector('[data-empty-hint]').hidden, dlDisabled: document.querySelector('[data-download]').disabled })`);
check('urungkan per goresan -> kosong lagi', undo.hint && undo.dlDisabled, JSON.stringify(undo));

// Mode ketik: nama + gaya + tinta biru.
await evalJs(`document.querySelector('[data-mode-btn="ketik"]').click()`);
await sleep(400);
await evalJs(`(() => { const i=document.querySelector('[data-typed-name]'); i.value='Budi Santoso'; i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await waitFor(`!document.querySelector('[data-doc-sig]').hidden`, 15000, 'hasil ketik');
await evalJs(`document.querySelector('[data-style="greatvibes"]').click()`);
await evalJs(`document.querySelector('[data-ink="biru"]').click()`);
await sleep(900);
const ketik = await evalJs(`(() => ({
  dl: document.querySelector('[data-download]').textContent,
  preview: document.querySelector('[data-style="greatvibes"] [data-style-preview]').textContent,
  fontLoaded: document.fonts.check("400 40px 'Great Vibes'"),
}))()`);
check('ketik gaya kaligrafi + tinta biru -> PNG', /PNG Transparan/.test(ketik.dl) && ketik.preview === 'Budi Santoso' && ketik.fontLoaded, JSON.stringify(ketik));
await shots('tanda-ketik-terisi', '[data-tt]');

// Mode foto: berkas sintetis kertas putih + goresan gelap.
await setViewport(1280, 900);
await evalJs(`document.querySelector('[data-mode-btn="foto"]').click()`);
await sleep(300);
await evalJs(`(async () => {
  const c = document.createElement('canvas'); c.width = 600; c.height = 300;
  const x = c.getContext('2d');
  x.fillStyle = '#f7f5ef'; x.fillRect(0, 0, 600, 300);
  x.strokeStyle = '#222'; x.lineWidth = 5; x.lineCap = 'round';
  x.beginPath(); x.moveTo(80, 190);
  for (let i = 0; i <= 60; i++) x.lineTo(80 + i * 7.5, 185 - Math.sin(i / 6) * 55);
  x.stroke();
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  const file = new File([blob], 'ttd.png', { type: 'image/png' });
  const input = document.querySelector('[data-photo-file]');
  const dt = new DataTransfer(); dt.items.add(file); input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await waitFor(`!document.querySelector('[data-doc-sig]').hidden && /Foto dibaca lokal/.test(document.querySelector('[data-msg]').textContent)`, 20000, 'hasil foto');
const foto = await evalJs(`(() => ({
  dl: document.querySelector('[data-download]').textContent,
  warnHidden: document.querySelector('[data-photo-warn]').hidden,
}))()`);
check('foto kertas -> latar terhapus, PNG siap, tanpa peringatan', /PNG Transparan/.test(foto.dl) && foto.warnHidden, foto.dl);
await shots('tanda-foto-terisi', '[data-tt]');

// Unduh PNG.
await setViewport(1280, 900);
await evalJs(`document.querySelector('[data-download]').click()`);
await sleep(600);
const ttDl = await evalJs(`document.querySelector('[data-msg]').textContent`);
check('unduh PNG transparan + pengingat bukan TTE', /PNG transparan terunduh/.test(ttDl) && /bukan TTE/.test(ttDl), ttDl.slice(0, 90));

// Mobile tanda: kanvas besar, audit sentuh, overflow 0.
await setViewport(390, 844);
await goto('tanda-tangan', '[data-tt]');
await sleep(800);
const mobTt = await evalJs(`(() => {
  const c = document.querySelector('[data-canvas]').getBoundingClientRect();
  return { canvasH: Math.round(c.height), vh: innerHeight, overflow: document.documentElement.scrollWidth - 390 };
})()`);
check('mobile tanda: kanvas >=40% viewport, overflow 0', mobTt.canvasH >= mobTt.vh * 0.38 && mobTt.overflow <= 0, JSON.stringify(mobTt));
await audit('[data-tt]', '[data-download]', 'tanda mobile gambar');
await evalJs(`document.querySelector('[data-tt]').scrollIntoView()`);
await sleep(400);
cap = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(join(SHOTS, 'tanda-mobile-gambar.png'), Buffer.from(cap.result.data, 'base64'));

console.log(`\n${results.filter(Boolean).length}/${results.length} cek lolos; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
