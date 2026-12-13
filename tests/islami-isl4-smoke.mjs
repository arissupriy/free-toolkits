// Smoke CDP Sprint ISL-4: konverter-hijriah spec §2.4 +
// kalender-puasa spec §2.5 — tiga kartu saling menganimasikan,
// stepper/slider/geser, error tanggal tidak sah, mode weton
// #weton + salin, grid/filter/swipe-stepper/bottom sheet/.ics
// per hari + setahun/cetak state, hitung mundur, 0 console
// error, 0 request eksternal, sentuh >=44/primer >=52,
// overflow 360/390/768, screenshot desktop + mobile terisi ke
// ~/workspace/design-screenshots/ekspansi-fase3-isl4/.
// Intl umalqura browser nyata + isbat UNVERIFIED headless.
// Sesudah build: node tests/islami-isl4-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase3-isl4');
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
const port = 11000 + Math.floor(Math.random() * 200);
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

const KH = '[data-file-tool="konverter-hijriah"]';
const KP = '[data-file-tool="kalender-puasa"]';
const teks = (root, sel) => evalJs(`document.querySelector('${root} ${sel}')?.textContent ?? ''`);

await setViewport(390, 844);
await goto('/tools/konverter-hijriah/', KH);
const awal = await evalJs(`(() => { const r=document.querySelector('${KH}');
  return { masehi: r.querySelector('[data-kh-besar-masehi]').textContent,
    hijriah: r.querySelector('[data-kh-besar-hijriah]').textContent,
    pasaran: r.querySelector('[data-kh-pasaran]').textContent,
    weton: r.querySelector('[data-kh-weton]').textContent,
    hisab: r.textContent.includes('±1 hari dari keputusan isbat'),
    varian: r.textContent.includes('tabular civil'),
    uma: !r.querySelector('[data-kh-uma]').hidden
      ? r.querySelector('[data-kh-uma]').textContent : '(probe tidak tersedia)',
    overflow: document.documentElement.scrollWidth - innerWidth };
})()`);
check('konverter awal: tiga kartu + label hisab/varian', awal.hisab && awal.varian
  && awal.masehi.length > 5 && /H$/.test(awal.hijriah.trim()) && awal.pasaran.length > 2,
  JSON.stringify(awal));
check('overflow awal 390 = 0', awal.overflow <= 0, String(awal.overflow));

// Stub clipboard untuk menangkap salinan.
await evalJs(`window.__salin=''; Object.defineProperty(navigator,'clipboard',
  {value:{writeText:async(t)=>{window.__salin=t;}},configurable:true});`);

// Ubah kartu Masehi ke 17 Agu 1945 -> Jawa/weton ikut.
await evalJs(`(() => { const r=document.querySelector('${KH}');
  const set=(k,f,v)=>{const el=r.querySelector('[data-kh-input="'+k+':'+f+'"]'); el.value=v;};
  set('masehi','tanggal',17); set('masehi','bulan',8); set('masehi','tahun',1945);
  r.querySelector('[data-kh-input="masehi:tahun"]').dispatchEvent(new Event('change',{bubbles:true}));
})()`);
await sleep(300);
const proklamasi = await evalJs(`(() => { const r=document.querySelector('${KH}');
  return { jawa: r.querySelector('[data-kh-besar-jawa]').textContent,
    weton: r.querySelector('[data-kh-weton]').textContent,
    neptu: r.querySelector('[data-kh-neptu]').textContent,
    hijriah: r.querySelector('[data-kh-besar-hijriah]').textContent };
})()`);
check('input Masehi 17-8-1945 -> 9 Pasa 1876 Ehe, Jumat Legi neptu 11',
  proklamasi.jawa === '9 Pasa 1876 Ehe' && proklamasi.weton === 'Jumat Legi'
  && proklamasi.neptu === 'neptu 11', JSON.stringify(proklamasi));

// Stepper Hijriah +1 hari menganimasikan kartu lain.
await evalJs(`document.querySelector('${KH} [data-kh-step="hijriah:tanggal:1"]').click()`);
await sleep(300);
check('stepper Hijriah +1 -> Masehi 18 Agustus 1945',
  (await teks(KH, '[data-kh-besar-masehi]')).includes('18 Agustus 1945'),
  await teks(KH, '[data-kh-besar-masehi]'));

// Slider garis waktu +30 lalu lepas (re-anchor).
await evalJs(`(() => { const s=document.querySelector('${KH} [data-kh-slider]');
  s.value='30'; s.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(300);
const sesudahSlider = await teks(KH, '[data-kh-besar-masehi]');
await evalJs(`document.querySelector('${KH} [data-kh-slider]')
  .dispatchEvent(new Event('change',{bubbles:true}))`);
check('slider +30 hari -> 17 September 1945', sesudahSlider.includes('17 September 1945'), sesudahSlider);

// Tombol geser setara +1 hari.
await evalJs(`document.querySelector('${KH} [data-kh-geser="1"]').click()`);
await sleep(250);
check('geser +1 hari -> 18 September 1945',
  (await teks(KH, '[data-kh-besar-masehi]')).includes('18 September 1945'));

// Error tanggal tidak sah berpesan, tanggal tidak berubah diam-diam.
await evalJs(`(() => { const r=document.querySelector('${KH}');
  r.querySelector('[data-kh-input="masehi:tanggal"]').value=30;
  r.querySelector('[data-kh-input="masehi:bulan"]').value=2;
  r.querySelector('[data-kh-input="masehi:bulan"]').dispatchEvent(new Event('change',{bubbles:true}));
})()`);
await sleep(300);
const err = await evalJs(`(() => { const e=document.querySelector('${KH} [data-kh-error]');
  return { tampil: !e.hidden, teks: e.textContent,
    masehi: document.querySelector('${KH} [data-kh-besar-masehi]').textContent }; })()`);
check('error 30 Februari berpesan + tanggal utuh', err.tampil && /tidak ada/.test(err.teks)
  && err.masehi.includes('18 September 1945'), JSON.stringify(err));

// Hari ini + salin lengkap.
await evalJs(`document.querySelector('${KH} [data-kh-hari-ini]').click()`);
await sleep(300);
await evalJs(`document.querySelector('${KH} [data-kh-salin]').click()`);
await sleep(300);
const salinan = await evalJs(`window.__salin`);
check('salin lengkap: Masehi+Hijriah+Jawa+weton+label',
  /Hijriah:/.test(salinan) && /Jawa:/.test(salinan) && /Weton:/.test(salinan)
  && /bukan ramalan/.test(salinan), salinan.replace(/\n/g, ' | '));

// Mode weton: default pertama Jumat Legi, ubah kedua, jumlah + salin.
const wetonAwal = await evalJs(`(() => { const r=document.querySelector('${KH}');
  return { nama0: r.querySelector('[data-kh-weton-nama="0"]').textContent,
    budaya: r.querySelector('[data-kh-weton-mode]').textContent
      .includes('bukan ramalan, bukan penentu jodoh') }; })()`);
check('mode weton default Jumat Legi + framing budaya',
  wetonAwal.nama0 === 'Jumat Legi' && wetonAwal.budaya, JSON.stringify(wetonAwal));
await evalJs(`(() => { const el=document.querySelector('${KH} [data-kh-weton-input="1"]');
  el.value='1945-08-17'; el.dispatchEvent(new Event('change',{bubbles:true})); })()`);
await sleep(300);
check('jumlah neptu dua Jumat Legi = 22',
  (await teks(KH, '[data-kh-jumlah-neptu]')) === '22',
  await teks(KH, '[data-kh-jumlah-neptu]'));
await evalJs(`document.querySelector('${KH} [data-kh-salin-weton]').click()`);
await sleep(300);
const salinWeton = await evalJs(`window.__salin`);
check('salin kartu weton berlabel tradisi bukan ramalan',
  /tradisi budaya/.test(salinWeton) && /Jumlah neptu: 22/.test(salinWeton),
  salinWeton.replace(/\n/g, ' | '));

// Sentuh konverter.
const sentuhKh = await evalJs(`(() => { const r=document.querySelector('${KH}');
  const ukur=(sel)=>{const b=r.querySelector(sel).getBoundingClientRect();
    return [Math.round(b.width),Math.round(b.height)];};
  return { step: ukur('[data-kh-step="masehi:tanggal:1"]'),
    geser: ukur('[data-kh-geser="1"]'), salin: ukur('[data-kh-salin]'),
    hariIni: ukur('[data-kh-hari-ini]'), slider: ukur('[data-kh-slider]') }; })()`);
check('sentuh konverter: stepper/geser >=44, primer >=52',
  sentuhKh.step[0] >= 44 && sentuhKh.step[1] >= 44 && sentuhKh.geser[1] >= 44
  && sentuhKh.salin[1] >= 52 && sentuhKh.hariIni[1] >= 52, JSON.stringify(sentuhKh));

// Keadaan terisi screenshot konverter: tanggal proklamasi.
await evalJs(`(() => { const r=document.querySelector('${KH}');
  const set=(k,f,v)=>{r.querySelector('[data-kh-input="'+k+':'+f+'"]').value=v;};
  set('masehi','tanggal',17); set('masehi','bulan',8); set('masehi','tahun',1945);
  r.querySelector('[data-kh-input="masehi:tahun"]').dispatchEvent(new Event('change',{bubbles:true}));
  window.scrollTo(0,0); })()`);
await sleep(600);
await shots('konverter-hijriah');
await evalJs(`document.querySelector('${KH} .kh-kartu-grid').scrollIntoView()`);
await sleep(600);
writeFileSync(join(SHOTS, 'konverter-kartu-mobile.png'),
  Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
await evalJs(`document.querySelector('${KH} [data-kh-weton-mode]').scrollIntoView()`);
await sleep(600);
writeFileSync(join(SHOTS, 'konverter-weton-mobile.png'),
  Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));

// Deep-link #weton.
await goto('/tools/konverter-hijriah/#weton', KH);
await sleep(600);
const deep = await evalJs(`(() => { const m=document.querySelector('${KH} [data-kh-weton-mode]');
  const r=m.getBoundingClientRect();
  return { sorot: m.classList.contains('is-sorot'), atas: Math.round(r.top) }; })()`);
check('deep-link #weton menyorot + menggulir mode weton', deep.sorot && deep.atas < 400,
  JSON.stringify(deep));

// ---------- Kalender puasa ----------
await goto('/tools/kalender-puasa/', KP);
const kpAwal = await evalJs(`(() => { const r=document.querySelector('${KP}');
  return { sel: r.querySelectorAll('[data-kp-sel]').length,
    hariIni: r.querySelectorAll('.is-hari-ini').length,
    judul: r.querySelector('[data-kp-judul-bulan]').textContent,
    mundur: [...r.querySelectorAll('[data-kp-mundur]')].map((k)=>k.textContent.replace(/\\s+/g,' ').trim()),
    hisab: r.textContent.includes('±1 hari dari keputusan isbat'),
    overflow: document.documentElement.scrollWidth - innerWidth }; })()`);
check('kalender awal: grid sebulan + hari ini + hitung mundur hisab',
  kpAwal.sel >= 28 && kpAwal.hariIni === 1 && kpAwal.mundur.length === 3 && kpAwal.hisab,
  JSON.stringify(kpAwal));
check('overflow kalender 390 = 0', kpAwal.overflow <= 0, String(kpAwal.overflow));

// Filter sunnah menyorot/redup.
await evalJs(`document.querySelector('${KP} [data-kp-filter="sunnah"]').click()`);
await sleep(450);
const filterHasil = await evalJs(`(() => { const r=document.querySelector('${KP}');
  return { sorot: r.querySelectorAll('.is-sorot').length,
    redup: r.querySelectorAll('.is-redup').length,
    pressed: r.querySelector('[data-kp-filter="sunnah"]').getAttribute('aria-pressed') }; })()`);
check('chip filter sunnah menyorot + meredupkan',
  filterHasil.sorot > 0 && filterHasil.redup > 0 && filterHasil.pressed === 'true',
  JSON.stringify(filterHasil));
await evalJs(`document.querySelector('${KP} [data-kp-filter="semua"]').click()`);
await sleep(350);

// Navigasi bulan stepper + pemilih.
const judulAwal = await teks(KP, '[data-kp-judul-bulan]');
await evalJs(`document.querySelector('${KP} [data-kp-bulan="1"]').click()`);
await sleep(350);
const judulBerikut = await teks(KP, '[data-kp-judul-bulan]');
check('stepper bulan berikutnya mengubah grid', judulBerikut !== judulAwal,
  `${judulAwal} -> ${judulBerikut}`);
await evalJs(`(() => { const r=document.querySelector('${KP}');
  r.querySelector('[data-kp-pilih-bulan]').value='2';
  r.querySelector('[data-kp-pilih-bulan]').dispatchEvent(new Event('change',{bubbles:true}));
  r.querySelector('[data-kp-pilih-tahun]').value='2027';
  r.querySelector('[data-kp-pilih-tahun]').dispatchEvent(new Event('change',{bubbles:true})); })()`);
await sleep(400);
check('pemilih bulan/tahun -> Februari 2027 (Ramadan)',
  (await teks(KP, '[data-kp-judul-bulan]')) === 'Februari 2027'
  && await evalJs(`document.querySelectorAll('${KP} .is-ramadan').length`) > 15,
  await teks(KP, '[data-kp-judul-bulan]'));

// Ketuk sel 8 Feb 2027 (1 Ramadan hisab) -> bottom sheet.
await evalJs(`document.querySelector('${KP} [data-kp-sel="2027-02-08"]').click()`);
await sleep(500);
const sheet = await evalJs(`(() => { const s=document.querySelector('${KP} [data-kp-sheet]');
  return { tampil: !s.hidden, judul: s.querySelector('[data-kp-sheet-judul]').textContent,
    isi: s.textContent.replace(/\\s+/g,' ') }; })()`);
check('bottom sheet 1 Ramadan: detail + label hisab',
  sheet.tampil && /8 Februari 2027/.test(sheet.judul) && /Awal Ramadan/.test(sheet.isi)
  && /isbat/.test(sheet.isi), sheet.judul);
await evalJs(`document.querySelector('${KP} [data-kp-sheet]').scrollIntoView()`);
await sleep(400);
writeFileSync(join(SHOTS, 'kalender-sheet-mobile.png'),
  Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));

// .ics per hari + setahun ditangkap dari Blob.
await evalJs(`window.__ics=[]; const asli=URL.createObjectURL.bind(URL);
  URL.createObjectURL=(b)=>{ b.text().then((t)=>window.__ics.push(t)); return asli(b); };`);
await evalJs(`document.querySelector('${KP} [data-kp-sheet-ics]').click()`);
await sleep(600);
const icsHari = await evalJs(`window.__ics[window.__ics.length-1] || ''`);
check('.ics per hari: acara 20270208 + deskripsi label hisab',
  /DTSTART;VALUE=DATE:20270208/.test(icsHari) && /isbat/.test(icsHari.replace(/\r\n /g, '')),
  icsHari.slice(0, 120).replace(/\r\n/g, ' '));
await evalJs(`document.querySelector('${KP} [data-kp-sheet-tutup]').click()`);
await sleep(300);
check('sheet tertutup tombol tutup',
  await evalJs(`document.querySelector('${KP} [data-kp-sheet]').hidden`));
await evalJs(`document.querySelector('${KP} [data-kp-ics-tahun]').click()`);
await sleep(800);
const icsTahun = await evalJs(`window.__ics[window.__ics.length-1] || ''`);
const jumlahAcara = (icsTahun.match(/BEGIN:VEVENT/g) || []).length;
check('.ics setahun 2027: >140 acara berlabel hisab',
  jumlahAcara > 140 && /isbat/.test(icsTahun), `${jumlahAcara} acara`);

// Cetak: stub window.print, periksa state + lembar 12 bulan.
await evalJs(`window.__cetak=false; window.print=()=>{window.__cetak=true;};`);
await evalJs(`document.querySelector('${KP} [data-kp-cetak]').click()`);
await sleep(500);
const cetak = await evalJs(`(() => { const l=document.querySelector('${KP} [data-kp-cetak-lembar]');
  return { dipanggil: window.__cetak,
    judul: l.querySelector('h1')?.textContent ?? '',
    bulan: l.querySelectorAll('h2').length,
    hisab: l.textContent.includes('isbat') }; })()`);
check('cetak setahun: print dipanggil, lembar 12 bulan berlabel hisab',
  cetak.dipanggil && cetak.bulan === 12 && cetak.hisab, JSON.stringify(cetak));

// Sentuh kalender + overflow lebar lain.
const sentuhKp = await evalJs(`(() => { const r=document.querySelector('${KP}');
  const ukur=(sel)=>{const b=r.querySelector(sel).getBoundingClientRect();
    return [Math.round(b.width),Math.round(b.height)];};
  return { chip: ukur('[data-kp-filter="sunnah"]'), nav: ukur('[data-kp-bulan="1"]'),
    ics: ukur('[data-kp-ics-tahun]'), cetak: ukur('[data-kp-cetak]'),
    sel: ukur('[data-kp-sel]') }; })()`);
check('sentuh kalender: chip/nav >=44, primer >=52, sel >=44 tinggi',
  sentuhKp.chip[1] >= 44 && sentuhKp.nav[1] >= 44 && sentuhKp.ics[1] >= 52
  && sentuhKp.cetak[1] >= 52 && sentuhKp.sel[1] >= 44, JSON.stringify(sentuhKp));
for (const w of [360, 768]) {
  await setViewport(w, 900);
  const ov = await evalJs(`document.documentElement.scrollWidth - innerWidth`);
  check(`overflow kalender ${w}px = 0`, ov <= 0, `overflow ${ov}`);
}
await setViewport(390, 844);

// Screenshot kalender terisi: Februari 2027 Ramadan + filter sunnah.
await evalJs(`document.querySelector('${KP} [data-kp-filter="sunnah"]').click();
  window.scrollTo(0,0);`);
await sleep(600);
await shots('kalender-puasa');
await evalJs(`document.querySelector('${KP} .kp-kalender').scrollIntoView()`);
await sleep(600);
writeFileSync(join(SHOTS, 'kalender-grid-mobile.png'),
  Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
console.log(`\nISL-4 smoke: ${results.filter(Boolean).length}/${results.length} lulus`);
ws.close(); proc.kill(); server.close();
