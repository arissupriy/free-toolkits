// Smoke CDP Sprint ISL-2: arah-kiblat (dial manual slider,
// selaras ±2°, chip/cari kota, ?kota=, aktivasi sensor tanpa
// data -> fallback manual, event orientasi mock, geolocation
// mock) + imsakiyah-cetak (pratinjau A4 contoh, kota, 29/30,
// orientasi/tema/skala, kepala sunting dua arah, mode sebulan,
// logo mock diperkecil, print state @page), 0 console error,
// 0 request eksternal, sentuh >=44/primer >=52, overflow
// 390px, screenshot desktop + mobile terisi ke
// ~/workspace/design-screenshots/ekspansi-fase3-isl2/.
// Sensor perangkat nyata UNVERIFIED headless (mock saja).
// Sesudah build: node tests/islami-isl2-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase3-isl2');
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

await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
const consoleErrors = [];
const externalReqs = [];
const origOnMessage = ws.onmessage;
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrors.push(JSON.stringify(m.params.args).slice(0, 200));
  if (m.method === 'Runtime.exceptionThrown') consoleErrors.push('exception: ' + JSON.stringify(m.params.exceptionDetails).slice(0, 200));
  if (m.method === 'Network.requestWillBeSent') {
    const url = m.params.request.url;
    if (!url.startsWith(BASE) && !url.startsWith('data:') && !url.startsWith('blob:')) externalReqs.push(url);
  }
  origOnMessage(ev);
};
async function setViewport(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: w < 600 ? 2 : 1, mobile: w < 600 }); await sleep(450); }
const results = [];
function check(name, ok, detail = '') { results.push(ok); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`); if (!ok) process.exitCode = 1; }
async function goto(path, rootSel) {
  await send('Page.navigate', { url: `${BASE}${path}` });
  await waitFor(`document.readyState==='complete' && document.querySelector('${rootSel}')`, 30000, path);
  await sleep(900);
}
async function shots(name) {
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
async function sectionShots(pairs) {
  for (const [name, sel] of pairs) {
    await setViewport(390, 844);
    await evalJs(`document.querySelector('${sel}').scrollIntoView()`); await sleep(600);
    let cap = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
    await setViewport(1280, 900);
    await evalJs(`document.querySelector('${sel}').scrollIntoView()`); await sleep(600);
    cap = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  }
}

const AK = '[data-file-tool="arah-kiblat"]';
const IM = '[data-file-tool="imsakiyah-cetak"]';

// ---------- arah-kiblat ----------
await setViewport(1280, 900);
await goto('/tools/arah-kiblat/', AK);
const awal = await evalJs(`(() => { const r=document.querySelector('${AK}');
  return { kota: r.querySelector('[data-ak-kota]').textContent,
    bearing: r.querySelector('[data-ak-bearing]').textContent,
    jarak: r.querySelector('[data-ak-jarak]').textContent,
    status: r.querySelector('[data-ak-status]').textContent,
    faq: document.querySelectorAll('.faq-item').length,
    chipKota: r.querySelectorAll('a[href*="?kota="]').length,
    ticks: r.querySelectorAll('.ak-tick').length }; })()`);
check('kiblat awal Jakarta: bearing 295,2 jarak 7.920 FAQ 4 chip 72 dial 72 tick',
  awal.kota === 'Jakarta' && awal.bearing === '295,2' && awal.jarak === '7.920'
  && awal.faq === 4 && awal.chipKota === 72 && awal.ticks === 72, JSON.stringify(awal));

// Slider manual ke bearing -> selaras menyala
await evalJs(`(() => { const s=document.querySelector('${AK} [data-ak-slider]');
  s.value='295'; s.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(500);
const selaras = await evalJs(`(() => { const r=document.querySelector('${AK}');
  return { kelas: r.querySelector('[data-ak-dial]').classList.contains('is-selaras'),
    status: r.querySelector('[data-ak-status]').textContent,
    selisih: r.querySelector('[data-ak-selisih]').textContent,
    angka: r.querySelector('[data-ak-angka]').value }; })()`);
check('slider manual 295°: dial selaras + status menghadap kiblat + angka sinkron',
  selaras.kelas && selaras.status.includes('Menghadap kiblat') && selaras.angka === '295',
  JSON.stringify(selaras));
await shots('kiblat-selaras');

// Angka manual 180 -> tidak selaras, selisih kanan
await evalJs(`(() => { const a=document.querySelector('${AK} [data-ak-angka]');
  a.value='180'; a.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(400);
const tidak = await evalJs(`(() => { const r=document.querySelector('${AK}');
  return { kelas: r.querySelector('[data-ak-dial]').classList.contains('is-selaras'),
    selisih: r.querySelector('[data-ak-selisih]').textContent }; })()`);
check('angka manual 180°: tidak selaras, selisih ke kanan',
  !tidak.kelas && tidak.selisih.includes('kanan'), JSON.stringify(tidak));

// Chip Makassar + cari Jayapura
await evalJs(`document.querySelector('${AK} [data-ak-chip="makassar"]').click()`);
await sleep(500);
const mks = await evalJs(`(() => { const r=document.querySelector('${AK}');
  return { kota: r.querySelector('[data-ak-kota]').textContent,
    bearing: r.querySelector('[data-ak-bearing]').textContent,
    jarak: r.querySelector('[data-ak-jarak]').textContent,
    pref: localStorage.getItem('free.arah-kiblat.v1') }; })()`);
check('chip Makassar: bearing 292,5 jarak 9.148 pref slug saja',
  mks.kota === 'Makassar' && mks.bearing === '292,5' && mks.jarak === '9.148'
  && mks.pref.includes('makassar') && !/lat|lng/i.test(mks.pref), JSON.stringify(mks));
await evalJs(`(() => { const cari=document.querySelector('${AK} [data-ak-cari]');
  cari.value='jayapura'; cari.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(400);
await evalJs(`document.querySelector('${AK} .ak-hasil-btn').click()`);
await sleep(500);
const jay = await evalJs(`document.querySelector('${AK} [data-ak-kota]').textContent`);
check('cari kota kiblat: Jayapura terpilih', jay === 'Jayapura', jay);

// Aktivasi sensor: headless tanpa data -> fallback manual sesudah timeout
await evalJs(`document.querySelector('${AK} [data-ak-aktifkan]').click()`);
await sleep(3600);
const fallback = await evalJs(`(() => { const r=document.querySelector('${AK}');
  return { banner: r.querySelector('[data-ak-banner]').textContent,
    kalibrasi: !r.querySelector('[data-ak-kalibrasi]').hidden,
    status: r.querySelector('[data-ak-status]').textContent }; })()`);
check('sensor absen: fallback manual + kalibrasi gambar-8 tampil',
  fallback.banner.includes('mode manual') && fallback.kalibrasi, JSON.stringify(fallback));

// Event orientasi mock: stub izin granted, aktifkan ulang, kirim event
await evalJs(`window.DeviceOrientationEvent.requestPermission = async () => 'granted'`);
await evalJs(`document.querySelector('${AK} [data-ak-aktifkan]').click()`);
await sleep(600);
await evalJs(`(() => { for (let i=0;i<14;i++) {
  const e=new Event('deviceorientationabsolute');
  e.alpha=360-291; e.absolute=true; e.beta=0; e.gamma=0;
  window.dispatchEvent(e); } })()`);
await sleep(700);
const mock = await evalJs(`(() => { const r=document.querySelector('${AK}');
  return { heading: r.querySelector('[data-ak-heading]').textContent,
    status: r.querySelector('[data-ak-status]').textContent,
    kelas: r.querySelector('[data-ak-dial]').classList.contains('is-selaras') }; })()`);
check('orientasi mock 291° di Jayapura (bearing 291,3): selaras + status hidup',
  mock.kelas && mock.heading.startsWith('291'), JSON.stringify(mock));

// Geolocation mock
await evalJs(`Object.defineProperty(navigator,'geolocation',{value:{
  getCurrentPosition:(ok)=>ok({coords:{latitude:-6.21462,longitude:106.84513}})},configurable:true})`);
await evalJs(`document.querySelector('${AK} [data-ak-lokasi]').click()`);
await sleep(600);
const geo = await evalJs(`(() => { const r=document.querySelector('${AK}');
  return { kota: r.querySelector('[data-ak-kota]').textContent,
    bearing: r.querySelector('[data-ak-bearing]').textContent,
    banner: r.querySelector('[data-ak-banner]').textContent }; })()`);
check('geolocation mock Jakarta: Lokasiku bearing 295,2 tidak disimpan/dikirim',
  geo.kota === 'Lokasiku' && geo.bearing === '295,2' && geo.banner.includes('tidak disimpan'),
  JSON.stringify(geo));

await sectionShots([
  ['kiblat-manual', '[aria-label="Mode manual dan kalibrasi"]'],
  ['kiblat-kota', '[aria-label="Pilih kota"]'],
]);
await setViewport(390, 844);
const auditAk = await evalJs(`(() => { const root=document.querySelector('${AK}'); const bad=[];
  root.querySelectorAll('button,input,a.ak-chip').forEach(el=>{
    if(el.type==='hidden')return;
    const r=el.getBoundingClientRect(); if(!r.width&&!r.height)return;
    if(getComputedStyle(el).visibility==='hidden')return;
    if(el.closest('[hidden]'))return;
    if(r.height<43.5)bad.push((el.className||el.tagName)+'['+el.textContent.trim().slice(0,18)+'] '+Math.round(r.width)+'x'+Math.round(r.height));});
  return {bad, overflow:document.documentElement.scrollWidth-390,
    primerH: Math.round(root.querySelector('[data-ak-aktifkan]').getBoundingClientRect().height),
    lokasiH: Math.round(root.querySelector('[data-ak-lokasi]').getBoundingClientRect().height)}; })()`);
check('kiblat mobile 390: sentuh>=44 primer>=52 overflow 0',
  auditAk.bad.length === 0 && auditAk.overflow <= 0 && auditAk.primerH >= 52 && auditAk.lokasiH >= 52,
  JSON.stringify(auditAk));

await goto('/tools/arah-kiblat/?kota=surabaya', AK);
const sby = await evalJs(`document.querySelector('${AK} [data-ak-kota]').textContent`);
check('kiblat ?kota=surabaya membuka Surabaya', sby === 'Surabaya', sby);

// ---------- imsakiyah-cetak ----------
await evalJs(`localStorage.removeItem('free.imsakiyah-cetak.v1')`);
await setViewport(1280, 900);
await goto('/tools/imsakiyah-cetak/', IM);
const im0 = await evalJs(`(() => { const r=document.querySelector('${IM}');
  const sheet=r.querySelector('[data-im-sheet]');
  const rect=sheet.getBoundingClientRect();
  return { contoh: !r.querySelector('[data-im-contoh]').hidden,
    judul: r.querySelector('[data-im-judul]').textContent,
    sub: r.querySelector('[data-im-sub]').textContent,
    rows: r.querySelectorAll('[data-im-table] tbody tr').length,
    rasio: Math.round((rect.height/rect.width)*1000)/1000,
    faq: document.querySelectorAll('.faq-item').length,
    jumat: r.querySelectorAll('[data-im-table] tr.is-jumat').length,
    imsakBold: getComputedStyle(r.querySelector('[data-im-table] td[data-kolom="imsak"]')).fontWeight }; })()`);
check('imsakiyah awal: contoh berlabel, Ramadan 30 baris, rasio A4 potret 1,414, FAQ 4, Jumat sorot',
  im0.contoh && im0.rows === 30 && Math.abs(im0.rasio - 1.414) < 0.01 && im0.faq === 4
  && im0.jumat >= 4 && Number(im0.imsakBold) >= 700, JSON.stringify(im0));

// Pilih kota chip -> contoh hilang, sub berubah
await evalJs(`document.querySelector('${IM} [data-im-chip="makassar"]').click()`);
await sleep(600);
const im1 = await evalJs(`(() => { const r=document.querySelector('${IM}');
  return { contoh: !r.querySelector('[data-im-contoh]').hidden,
    sub: r.querySelector('[data-im-sub]').textContent,
    pref: localStorage.getItem('free.imsakiyah-cetak.v1') }; })()`);
check('imsakiyah chip Makassar: contoh hilang, sub Makassar WITA, pref tanpa logo/nama',
  !im1.contoh && im1.sub.includes('Makassar') && im1.sub.includes('WITA')
  && !/logo|nama|catatan/i.test(im1.pref), JSON.stringify(im1));

// 29 hari + tahun stepper
await evalJs(`document.querySelector('${IM} [data-im-hari="29"]').click()`);
await sleep(500);
const rows29 = await evalJs(`document.querySelectorAll('${IM} [data-im-table] tbody tr').length`);
check('imsakiyah 29 hari (isbat): 29 baris', rows29 === 29, String(rows29));
await evalJs(`document.querySelector('${IM} [data-im-hari="30"]').click()`);
await evalJs(`document.querySelector('${IM} [data-im-tahun-next]').click()`);
await sleep(500);
const tahunNext = await evalJs(`(() => { const r=document.querySelector('${IM}');
  return { sub: r.querySelector('[data-im-sub]').textContent,
    tahun: r.querySelector('[data-im-tahun]').value }; })()`);
check('stepper tahun Hijriah maju', tahunNext.sub.includes(tahunNext.tahun + ' H'), JSON.stringify(tahunNext));
await evalJs(`document.querySelector('${IM} [data-im-tahun-prev]').click()`);
await sleep(400);

// Kepala sunting dua arah: field -> pratinjau, pratinjau -> field
await evalJs(`(() => { const i=document.querySelector('${IM} [data-im-nama]');
  i.value='Masjid Agung Al-Markaz'; i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(400);
const judul1 = await evalJs(`document.querySelector('${IM} [data-im-judul]').textContent`);
await evalJs(`(() => { const h=document.querySelector('${IM} [data-im-judul]');
  h.textContent='Masjid Raya Makassar'; h.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(400);
const namaField = await evalJs(`document.querySelector('${IM} [data-im-nama]').value`);
check('kepala lembar sunting dua arah field<->pratinjau',
  judul1 === 'Masjid Agung Al-Markaz' && namaField === 'Masjid Raya Makassar',
  `${judul1} / ${namaField}`);

// Orientasi lanskap + tema emas + skala 110
await evalJs(`document.querySelector('${IM} [data-im-orientasi="landscape"]').click()`);
await evalJs(`document.querySelector('${IM} [data-im-tema="emas"]').click()`);
await evalJs(`(() => { const s=document.querySelector('${IM} [data-im-skala]');
  s.value='110'; s.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(700);
const im2 = await evalJs(`(() => { const r=document.querySelector('${IM}');
  const sheet=r.querySelector('[data-im-sheet]'); const rect=sheet.getBoundingClientRect();
  return { orientasi: sheet.dataset.orientasi, tema: sheet.dataset.tema,
    rasio: Math.round((rect.width/rect.height)*1000)/1000,
    skalaAngka: r.querySelector('[data-im-skala-angka]').value }; })()`);
check('lanskap rasio 1,414 + tema emas + skala 110 sinkron',
  im2.orientasi === 'landscape' && im2.tema === 'emas' && Math.abs(im2.rasio - 1.414) < 0.01
  && im2.skalaAngka === '110', JSON.stringify(im2));
await shots('imsakiyah-lanskap-emas');
await evalJs(`document.querySelector('${IM} [data-im-orientasi="portrait"]').click()`);
await evalJs(`document.querySelector('${IM} [data-im-tema="hijau"]').click()`);
await evalJs(`(() => { const s=document.querySelector('${IM} [data-im-skala]');
  s.value='100'; s.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(600);

// Mode sebulan
await evalJs(`document.querySelector('${IM} [data-im-mode="sebulan"]').click()`);
await sleep(600);
const sebulan = await evalJs(`(() => { const r=document.querySelector('${IM}');
  return { rows: r.querySelectorAll('[data-im-table] tbody tr').length,
    sub: r.querySelector('[data-im-sub]').textContent,
    kontrol: !r.querySelector('[data-im-sebulan-controls]').hidden }; })()`);
check('mode sebulan: baris sebulan penuh + sub jadwal sholat',
  sebulan.rows >= 28 && sebulan.rows <= 31 && sebulan.sub.includes('Jadwal Sholat') && sebulan.kontrol,
  JSON.stringify(sebulan));
await evalJs(`document.querySelector('${IM} [data-im-mode="ramadan"]').click()`);
await sleep(500);

// Logo mock besar -> diperkecil, tidak disimpan
await evalJs(`(async () => { const c=document.createElement('canvas'); c.width=1600; c.height=1600;
  const x=c.getContext('2d'); x.fillStyle='#047857'; x.fillRect(0,0,1600,1600);
  const blob=await new Promise(r=>c.toBlob(r,'image/png'));
  const dt=new DataTransfer(); dt.items.add(new File([blob],'logo.png',{type:'image/png'}));
  const input=document.querySelector('${IM} [data-im-logo]');
  input.files=dt.files; input.dispatchEvent(new Event('change',{bubbles:true})); })()`);
await sleep(1200);
const logo = await evalJs(`(() => { const r=document.querySelector('${IM}');
  const img=r.querySelector('[data-im-logo-img]');
  return { tampil: !img.hidden, note: r.querySelector('[data-im-logo-note]').textContent,
    pref: localStorage.getItem('free.imsakiyah-cetak.v1') }; })()`);
check('logo besar diperkecil berpesan, tidak diunggah/disimpan',
  logo.tampil && logo.note.includes('diperkecil') && !/logo|data:image/i.test(logo.pref || ''),
  JSON.stringify(logo));

// Print state: stub window.print, periksa @page + body class
await evalJs(`window.__printDipanggil=false; window.print=()=>{window.__printDipanggil=true;}`);
await evalJs(`document.querySelector('${IM} [data-im-cetak]').click()`);
await sleep(500);
const printState = await evalJs(`(() => ({ dipanggil: window.__printDipanggil,
  page: document.getElementById('im-print-page')?.textContent || '' }))()`);
check('cetak: window.print terpanggil + @page A4 portrait margin 10mm',
  printState.dipanggil && printState.page.includes('size: A4 portrait') && printState.page.includes('margin: 10mm'),
  JSON.stringify(printState));

// Salin CSV (clipboard mock)
await evalJs(`Object.defineProperty(navigator,'clipboard',{value:{writeText:async(t)=>{window.__salin=t;}},configurable:true})`);
await evalJs(`document.querySelector('${IM} [data-im-salin-csv]').click()`);
await sleep(500);
const csv = await evalJs(`window.__salin || ''`);
check('salin CSV: header + 30 baris Ramadan',
  csv.startsWith('Tanggal,Hijriah,Imsak') && csv.split('\n').length === 31,
  csv.split('\n')[0] + ' rows=' + csv.split('\n').length);

await sectionShots([
  ['imsakiyah-panel', '[aria-label="Panel pengaturan lembar"]'],
  ['imsakiyah-lembar', '[data-im-sheet]'],
]);
await setViewport(390, 844);
const auditIm = await evalJs(`(() => { const root=document.querySelector('${IM}'); const bad=[];
  root.querySelectorAll('button,input,textarea,label.im-logo-label').forEach(el=>{
    if(el.type==='hidden'||el.type==='file')return;
    const r=el.getBoundingClientRect(); if(!r.width&&!r.height)return;
    if(getComputedStyle(el).visibility==='hidden')return;
    if(el.closest('[hidden]'))return;
    if(r.height<43.5)bad.push((el.className||el.tagName)+'['+el.textContent.trim().slice(0,18)+'] '+Math.round(r.width)+'x'+Math.round(r.height));});
  return {bad, overflow:document.documentElement.scrollWidth-390,
    primerH: Math.round(root.querySelector('[data-im-cetak]').getBoundingClientRect().height)}; })()`);
check('imsakiyah mobile 390: sentuh>=44 primer terbesar>=52 overflow 0',
  auditIm.bad.length === 0 && auditIm.overflow <= 0 && auditIm.primerH >= 52,
  JSON.stringify(auditIm));
await shots('imsakiyah-terisi');

await goto('/kategori/islami-budaya/', 'body');
const kat = await evalJs(`(() => ({ jadwal: document.querySelectorAll('a[href="/tools/jadwal-sholat/"]').length,
  kiblat: document.querySelectorAll('a[href="/tools/arah-kiblat/"]').length,
  imsak: document.querySelectorAll('a[href="/tools/imsakiyah-cetak/"]').length }))()`);
check('kategori memuat 3 kartu Islami', kat.jadwal >= 1 && kat.kiblat >= 1 && kat.imsak >= 1, JSON.stringify(kat));

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));

console.log(`\nSmoke ISL-2: ${results.filter(Boolean).length}/${results.length} lolos; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
