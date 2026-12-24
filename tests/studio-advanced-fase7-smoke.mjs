// Smoke CDP Studio 3D Advanced Fase 7: presentasi hotspot/poster/paket + varian katalog,
// metrik, temuan, rekomendasi), hotspot dibuat/diklik/diedit, varian beralih,
// paket terunduh + dibuka mandiri, poster,
// AR checklist, EN, mobile 390 overflow + sheet Render, homepage
// nol chunk berat.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/studio-advanced/fase7');
mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.mjs': 'text/javascript' };
const server = createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = normalize(join(DIST, pathname));
  if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self' blob: data:; font-src 'self' data:; frame-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'" });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const port = 12700 + Math.floor(Math.random() * 200);
const proc = spawn(CHROME, ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  `--remote-debugging-port=${port}`, '--window-size=1440,1000', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] });
await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('devtools timeout')), 20000);
  proc.stderr.on('data', (d) => {
    if (String(d).includes('DevTools listening')) { clearTimeout(to); res(); }
  });
});
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0; const pending = new Map(); const consoleErrors = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    consoleErrors.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
  }
  if (m.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(m.params.exceptionDetails?.exception?.description ?? 'exception');
  }
};
const send = (method, params = {}) => new Promise((resolve) => {
  const id = ++seq; pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params }));
});
const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 800));
  return r.result?.result?.value;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (nama) => {
  const dim = await evalJs(`({ w: innerWidth, h: innerHeight })`).catch(() => ({ w: 1280, h: 860 }));
  const r = await send('Page.captureScreenshot', { format: 'png',
    clip: { x: 0, y: 0, width: dim.w, height: dim.h, scale: 0.62 } });
  writeFileSync(join(SHOTS, nama), Buffer.from(r.result.data, 'base64'));
  console.log('shot', nama);
};
const cek = (nama, nilai) => console.log(nama, JSON.stringify(nilai));
const gagal = [];
const wajib = (nama, kondisi, detail = '') => {
  console.log(kondisi ? 'OK  ' : 'GAGAL', nama, detail);
  if (!kondisi) gagal.push(nama);
};

await send('Page.enable'); await send('Runtime.enable');
const status = () => evalJs(`document.querySelector('[data-status]').textContent`);
const onboardInfo = () => evalJs(`(() => {
  const card = document.querySelector('[data-onboard]');
  return {
    hidden: card.hidden,
    title: document.querySelector('[data-onboard-title]').textContent,
    count: document.querySelector('[data-onboard-count]').textContent,
    body: document.querySelector('[data-onboard-body]').textContent,
    tab: document.querySelector('[data-tab][aria-selected="true"]')?.dataset.tab,
    stored: localStorage.getItem('studio3d-onboarding-v1'),
  };
})()`);
const tungguStudio = async (pola) => {
  for (let i = 0; i < 24; i++) {
    await sleep(400);
    if (pola.test(await status().catch(() => ''))) break;
  }
};



const DL = join(process.env.HOME, 'workspace/design-screenshots/studio-advanced/fase7/unduhan');
mkdirSync(DL, { recursive: true });
for (const f of readdirSync(DL)) { try { unlinkSync(join(DL, f)); } catch { /* abaikan */ } }
await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DL });
await send('Emulation.setDeviceMetricsOverride',
  { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
await tungguStudio(/Warung Kopi/);
await evalJs(`document.querySelector('[data-onboard-skip]')?.click()`);
await sleep(400);

const klikKanvas = async (fx, fy) => {
  const r = await evalJs(`(() => { const c = document.querySelector('[data-canvas]')
    .getBoundingClientRect(); return { x: c.left + c.width * ${fx}, y: c.top + c.height * ${fy} }; })()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await sleep(90);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await sleep(450);
};
const jumlahHotspot = () => evalJs(`document.querySelectorAll('[data-hotspot-card]').length`);
const tungguBerkas = async (pola, maks = 30) => {
  for (let i = 0; i < maks; i++) {
    const f = readdirSync(DL).find((x) => pola.test(x) && !x.endsWith('.crdownload'));
    if (f) return f;
    await sleep(500);
  }
  return null;
};

// Tab Render: poster otomatis dari render kini.
await evalJs(`document.querySelector('[data-tab="render"]').click()`);
let posterInfo = null;
for (let i = 0; i < 24; i++) {
  await sleep(500);
  posterInfo = await evalJs(`(() => { const img = document.querySelector('[data-poster-img]');
    return { tampil: !document.querySelector('[data-poster-figure]').hidden,
      w: img.naturalWidth, h: img.naturalHeight,
      caption: document.querySelector('[data-poster-caption]').textContent }; })()`);
  if (posterInfo.tampil && posterInfo.w === 1080) break;
}
cek('poster-otomatis', posterInfo);
wajib('poster katalog otomatis 1080x1350 + caption ukuran',
  posterInfo.tampil && posterInfo.w === 1080 && posterInfo.h === 1350
    && /1080×1350/.test(posterInfo.caption) && /KB|MB/.test(posterInfo.caption),
  JSON.stringify(posterInfo));
await evalJs(`document.querySelector('[data-poster-figure]').scrollIntoView({ block: 'center' })`);
await sleep(400);
await shot('desktop-render-presentasi-poster.png');
await evalJs(`document.querySelector('[data-panel="render"]').scrollTop = 0`);

// Hotspot harga: mode ketuk permukaan.
await evalJs(`document.querySelector('[data-hotspot-mode]').click()`);
await sleep(350);
const modebar = await evalJs(`(() => ({
  bar: !document.querySelector('[data-hotspot-modebar]').hidden,
  teks: document.querySelector('[data-hotspot-modebar-text]').textContent,
  pressed: document.querySelector('[data-hotspot-mode]').getAttribute('aria-pressed'),
}))()`);
wajib('mode hotspot aktif + modebar instruksi di stage',
  modebar.bar && modebar.pressed === 'true' && /Ketuk permukaan/.test(modebar.teks),
  JSON.stringify(modebar));
for (const [fx, fy] of [[0.5, 0.45], [0.5, 0.58], [0.42, 0.5], [0.58, 0.5], [0.5, 0.36], [0.38, 0.62]]) {
  await klikKanvas(fx, fy);
  if (await jumlahHotspot() >= 1) break;
}
const hs1 = await evalJs(`(() => ({
  kartu: document.querySelectorAll('[data-hotspot-card]').length,
  titik: document.querySelectorAll('[data-hotspot-dot]').length,
  layer: !document.querySelector('[data-hotspot-layer]').hidden,
  pop: !document.querySelector('[data-hotspot-pop]').hidden,
  popJudul: document.querySelector('[data-hotspot-pop-title]').textContent,
  status: document.querySelector('[data-status]').textContent,
}))()`);
cek('hotspot-1', hs1);
wajib('hotspot harga dibuat dari ketuk permukaan: kartu + penanda + popover',
  hs1.kartu === 1 && hs1.titik === 1 && hs1.layer && hs1.pop
    && /Harga/.test(hs1.popJudul) && /ditambah/.test(hs1.status), JSON.stringify(hs1));
await shot('desktop-hotspot-pertama.png');

// Edit isi label harga, lalu klik penanda di stage.
await evalJs(`(() => { const el = document.querySelector('[data-hotspot-card] [data-hotspot-field="body"]');
  el.value = 'Rp15.000 per porsi';
  el.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await sleep(400);
await evalJs(`document.querySelector('[data-hotspot-pop-close]').click()`);
await sleep(250);
await evalJs(`document.querySelector('[data-hotspot-dot]').click()`);
await sleep(400);
const popHarga = await evalJs(`(() => ({
  pop: !document.querySelector('[data-hotspot-pop]').hidden,
  isi: document.querySelector('[data-hotspot-pop-body]').textContent,
  pressed: document.querySelector('[data-hotspot-dot]').getAttribute('aria-pressed'),
}))()`);
wajib('penanda hotspot diklik: popover menampilkan label harga teredit',
  popHarga.pop && /Rp15\.000/.test(popHarga.isi) && popHarga.pressed === 'true',
  JSON.stringify(popHarga));
await shot('desktop-hotspot-popover-harga.png');

// Hotspot dimensi: teks otomatis dari bounds.
await evalJs(`document.querySelector('[data-hotspot-kind="dimensi"]').click()`);
await sleep(300);
for (const [fx, fy] of [[0.46, 0.52], [0.54, 0.42], [0.5, 0.66], [0.36, 0.44], [0.62, 0.58]]) {
  await klikKanvas(fx, fy);
  if (await jumlahHotspot() >= 2) break;
}
const hs2 = await evalJs(`(() => {
  const kartu = [...document.querySelectorAll('[data-hotspot-card]')];
  return { kartu: kartu.length, titik: document.querySelectorAll('[data-hotspot-dot]').length,
    teksDimensi: kartu[1]?.textContent.replace(/\\s+/g, ' ').trim() ?? '',
    popIsi: document.querySelector('[data-hotspot-pop-body]').textContent };
})()`);
cek('hotspot-dimensi', hs2);
wajib('hotspot dimensi: angka otomatis dari bounds objek',
  hs2.kartu === 2 && hs2.titik === 2
    && /\d+,\d\d × \d+,\d\d × \d+,\d\d satuan scene/.test(hs2.teksDimensi + hs2.popIsi),
  JSON.stringify(hs2));
await evalJs(`document.querySelector('[data-hotspot-mode-off]').click()`);
await sleep(300);
await shot('desktop-hotspot-dua-penanda.png');

// Varian katalog: simpan A, ganti style, simpan B, beralih kembali ke A.
const bgAwal = await evalJs(`document.querySelector('[data-bg]').value`);
await evalJs(`(() => { document.querySelector('[data-variant-name]').value = 'Katalog A';
  document.querySelector('[data-variant-save]').click(); })()`);
await sleep(450);
await evalJs(`document.querySelector('[data-tab="cahaya"]').click()`);
await sleep(350);
await evalJs(`document.querySelector('[data-style-preset="produk-premium"]').click()`);
await sleep(900);
await evalJs(`document.querySelector('[data-tab="render"]').click()`);
await sleep(400);
const bgPremium = await evalJs(`document.querySelector('[data-bg]').value`);
await evalJs(`(() => { document.querySelector('[data-variant-name]').value = 'Premium B';
  document.querySelector('[data-variant-save]').click(); })()`);
await sleep(450);
const varianInfo = await evalJs(`(() => ({
  kartu: document.querySelectorAll('[data-variant-card]').length,
  aktif: document.querySelector('[data-variant-card][data-active="true"] strong')?.textContent ?? '',
  status: document.querySelector('[data-status]').textContent,
}))()`);
cek('varian-simpan', { bgAwal, bgPremium, ...varianInfo });
wajib('dua varian katalog tersimpan, Premium B aktif, latar berubah oleh style',
  varianInfo.kartu === 2 && varianInfo.aktif === 'Premium B' && bgPremium !== bgAwal,
  JSON.stringify(varianInfo));
await evalJs(`document.querySelector('[data-variant-list]').scrollIntoView({ block: 'center' })`);
await sleep(400);
await shot('desktop-varian-katalog.png');
await evalJs(`document.querySelectorAll('[data-variant-apply]')[0].click()`);
await sleep(1600);
const varianBalik = await evalJs(`(() => ({
  bg: document.querySelector('[data-bg]').value,
  aktif: document.querySelector('[data-variant-card][data-active="true"] strong')?.textContent ?? '',
  status: document.querySelector('[data-status]').textContent,
  hotspot: document.querySelectorAll('[data-hotspot-card]').length,
}))()`);
cek('varian-beralih', varianBalik);
wajib('beralih varian satu ketuk: latar kembali, Katalog A aktif, hotspot utuh',
  varianBalik.bg === bgAwal && varianBalik.aktif === 'Katalog A'
    && /aktif/.test(varianBalik.status) && varianBalik.hotspot === 2,
  JSON.stringify(varianBalik));
await shot('desktop-varian-beralih-a.png');

// Unduh poster JPEG + laporan.
await evalJs(`document.querySelector('[data-download-poster]').click()`);
const berkasPoster = await tungguBerkas(/-poster\.jpg$/);
await sleep(600);
const posterDl = berkasPoster ? readFileSync(join(DL, berkasPoster)) : Buffer.alloc(0);
const laporanPoster = await evalJs(`document.querySelector(
  '[data-panel="render"] [data-export-report-card="poster"]')?.textContent.replace(/\\s+/g, ' ').trim() ?? ''`);
cek('poster-unduh', { berkasPoster, bytes: posterDl.length, laporanPoster });
wajib('poster JPEG terunduh (magic FFD8) + laporan jujur',
  Boolean(berkasPoster) && posterDl[0] === 0xff && posterDl[1] === 0xd8
    && posterDl.length > 10000 && /Poster katalog diunduh/.test(laporanPoster)
    && /Tidak ada model 3D/.test(laporanPoster), laporanPoster);

// Label ukuran paket + unduh paket presentasi mandiri.
const labelUkuran = await evalJs(`document.querySelector('[data-package-size]').textContent`);
cek('label-ukuran-paket', labelUkuran);
wajib('label perkiraan ukuran paket tampil', /Perkiraan ukuran paket ±/.test(labelUkuran), labelUkuran);
await evalJs(`document.querySelector('[data-download-package]').click()`);
const berkasPaket = await tungguBerkas(/-presentasi\.html$/, 40);
await sleep(700);
const paketHtml = berkasPaket ? readFileSync(join(DL, berkasPaket), 'utf8') : '';
const glbB64 = paketHtml.match(/var GLB_B64="([^"]+)"/)?.[1] ?? '';
const glbHead = glbB64 ? Buffer.from(glbB64.slice(0, 16), 'base64').toString('latin1') : '';
const laporanPaket = await evalJs(`document.querySelector(
  '[data-panel="render"] [data-export-report-card="paket-presentasi"]')?.textContent.replace(/\\s+/g, ' ').trim() ?? ''`);
cek('paket-unduh', { berkasPaket, bytes: paketHtml.length, glbHead, laporanPaket });
wajib('paket HTML mandiri: poster+GLB tertanam, hotspot+varian, tanpa aset eksternal',
  Boolean(berkasPaket) && paketHtml.length > 50000
    && paketHtml.includes('data:image/jpeg;base64,')
    && glbHead.startsWith('glTF')
    && paketHtml.includes('Rp15.000')
    && paketHtml.includes('Katalog A') && paketHtml.includes('Premium B')
    && !/(src|href)\s*=\s*"https?:/i.test(paketHtml)
    && /Paket presentasi diunduh/.test(laporanPaket)
    && /varian aktif/.test(laporanPaket), laporanPaket);
await shot('desktop-paket-laporan.png');

// Paket dibuka mandiri dari berkas lokal: penanda + unduh GLB di dalamnya.
await send('Page.navigate', { url: `file://${join(DL, berkasPaket)}` });
await sleep(1200);
const paketBuka = await evalJs(`(() => ({
  judul: document.title,
  titik: document.querySelectorAll('.dot').length,
  detail: document.querySelector('#detail').textContent.replace(/\\s+/g, ' ').trim(),
  imgW: document.querySelector('.stage img').naturalWidth,
}))()`);
cek('paket-dibuka-lokal', paketBuka);
wajib('paket terbuka offline dari file lokal: poster + penanda + detail hotspot',
  paketBuka.titik === 2 && paketBuka.imgW === 1080 && /Rp15\.000/.test(paketBuka.detail),
  JSON.stringify(paketBuka));
await shot('desktop-paket-mandiri-dibuka.png');
await evalJs(`document.querySelectorAll('.dot')[1].click()`);
await sleep(400);
const paketDimensi = await evalJs(`document.querySelector('#detail').textContent.replace(/\\s+/g, ' ').trim()`);
wajib('penanda dimensi di paket menampilkan ukuran otomatis',
  /satuan scene/.test(paketDimensi), paketDimensi);
await evalJs(`document.querySelector('#unduh-glb').click()`);
const berkasGlbPaket = await tungguBerkas(/\.glb$/, 20);
const glbPaket = berkasGlbPaket ? readFileSync(join(DL, berkasGlbPaket)) : Buffer.alloc(0);
wajib('GLB di dalam paket bisa diunduh dan sah (magic glTF)',
  Boolean(berkasGlbPaket) && glbPaket.subarray(0, 4).toString('latin1') === 'glTF'
    && glbPaket.length > 10000, `${berkasGlbPaket} ${glbPaket.length}`);

// Checklist AR-ready di tab Periksa.
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
await tungguStudio(/Warung Kopi/);
await evalJs(`document.querySelector('[data-onboard-skip]')?.click()`);
await sleep(400);
await evalJs(`document.querySelector('[data-tab="periksa"]').click()`);
await sleep(900);
const arInfo = await evalJs(`(() => {
  const kartu = [...document.querySelectorAll('[data-ar-platform]')];
  const ios = document.querySelector('[data-ar-platform="ios-quick-look"]');
  return { platform: kartu.map((k) => k.dataset.arPlatform),
    iosBelum: ios?.querySelectorAll('[data-status="belum"]').length ?? 0,
    iosTeks: ios?.textContent.replace(/\\s+/g, ' ').trim() ?? '',
    androidTeks: document.querySelector('[data-ar-platform="android-scene-viewer"]')
      ?.textContent.replace(/\\s+/g, ' ').trim() ?? '' };
})()`);
cek('ar-checklist', arInfo);
wajib('checklist AR 4 platform; Quick Look jujur belum (USDZ), Scene Viewer GLB ok',
  arInfo.platform.length === 4 && arInfo.iosBelum >= 1 && /USDZ/.test(arInfo.iosTeks)
    && /tidak mengekspor USDZ/.test(arInfo.iosTeks)
    && /Scene Viewer/.test(arInfo.androidTeks) && /segitiga/.test(arInfo.androidTeks),
  JSON.stringify(arInfo));
await evalJs(`document.querySelector('[data-ar-checklist]').scrollIntoView()`);
await sleep(400);
await shot('desktop-periksa-ar-checklist.png');

// EN: Render presentasi + AR checklist Inggris.
await send('Page.navigate', { url: `${BASE}/en/tools/studio-3d/` });
await tungguStudio(/Coffee Stall|loaded/);
await evalJs(`document.querySelector('[data-onboard-skip]')?.click()`);
await sleep(400);
await evalJs(`document.querySelector('[data-tab="render"]').click()`);
await sleep(600);
const enInfo = await evalJs(`(() => {
  const panel = document.querySelector('[data-panel="render"]').textContent;
  return { presentasi: panel.includes('Presentation & catalog'),
    hotspot: panel.includes('Presentation hotspots'),
    varian: panel.includes('Catalog color/material variants'),
    paket: panel.includes('Self-contained presentation package'),
    ar: panel.includes('does not export') };
})()`);
cek('en-render', enInfo);
wajib('EN Render: Presentation/hotspots/variants/package + AR note',
  enInfo.presentasi && enInfo.hotspot && enInfo.varian && enInfo.paket && enInfo.ar,
  JSON.stringify(enInfo));
await shot('desktop-en-render-presentation.png');
await evalJs(`document.querySelector('[data-tab="periksa"]').click()`);
await sleep(900);
const enAr = await evalJs(`(() => ({
  judul: document.querySelector('[data-panel="periksa"]').textContent.includes('AR-ready checklist'),
  ios: document.querySelector('[data-ar-platform="ios-quick-look"]')
    ?.textContent.replace(/\\s+/g, ' ').trim() ?? '',
}))()`);
wajib('EN AR checklist: Quick Look not direct yet (USDZ)',
  enAr.judul && /Not directly yet/.test(enAr.ios) && /USDZ/.test(enAr.ios), JSON.stringify(enAr));

// Mobile 390: sheet Render presentasi, hotspot dari sentuh stage, overflow.
await send('Emulation.setDeviceMetricsOverride',
  { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
await tungguStudio(/Warung Kopi/);
await sleep(600);
await evalJs(`document.querySelector('[data-onboard-skip]')?.click()`);
await sleep(350);
const mobAwal = await evalJs(`(() => {
  const c = document.querySelector('[data-canvas]').getBoundingClientRect();
  return { scrollW: document.documentElement.scrollWidth,
    canvasTop: Math.round(c.top), canvasH: Math.round(c.height),
    bottom: document.querySelectorAll('[data-bottom-tab]').length };
})()`);
cek('mobile-awal', mobAwal);
wajib('mobile tanpa overflow, model tanpa scroll, bottom bar tetap 10',
  mobAwal.scrollW <= 390 && mobAwal.canvasTop < 844 && mobAwal.canvasH > 250 && mobAwal.bottom === 10,
  JSON.stringify(mobAwal));
await evalJs(`document.querySelector('[data-bottom-tab="render"]').click()`);
await sleep(1400);
for (let i = 0; i < 16; i++) {
  const w = await evalJs(`document.querySelector('[data-poster-img]').naturalWidth`);
  if (w === 1080) break;
  await sleep(500);
}
const mobRender = await evalJs(`(() => ({
  sheet: document.querySelector('[data-editor-region="inspector"]').classList.contains('ed-sheet-open'),
  judul: document.querySelector('[data-sheet-title]').textContent,
  scrollW: document.documentElement.scrollWidth,
  poster: document.querySelector('[data-poster-img]').naturalWidth,
}))()`);
cek('mobile-render', mobRender);
wajib('sheet Render mobile + poster otomatis, tanpa overflow',
  mobRender.sheet && mobRender.judul === 'Render' && mobRender.scrollW <= 390 && mobRender.poster === 1080,
  JSON.stringify(mobRender));
await evalJs(`document.querySelector('[data-hotspot-mode]').scrollIntoView({ block: 'center' })`);
await sleep(400);
await shot('mobile-sheet-render-presentasi.png');
await evalJs(`document.querySelector('[data-hotspot-mode]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-bottom-tab="render"]').click()`);
await sleep(1000);
const sheetTutup = await evalJs(`!document.querySelector('[data-editor-region="inspector"]')
  .classList.contains('ed-sheet-open')`);
wajib('sheet tertutup sebelum ketuk stage mobile', sheetTutup, String(sheetTutup));
for (const [fx, fy] of [[0.5, 0.45], [0.5, 0.58], [0.42, 0.5], [0.58, 0.5], [0.5, 0.36]]) {
  await klikKanvas(fx, fy);
  if (await jumlahHotspot() >= 1) break;
}
const mobHotspot = await evalJs(`(() => ({
  kartu: document.querySelectorAll('[data-hotspot-card]').length,
  titik: document.querySelectorAll('[data-hotspot-dot]').length,
  pop: !document.querySelector('[data-hotspot-pop]').hidden,
  scrollW: document.documentElement.scrollWidth,
}))()`);
cek('mobile-hotspot', mobHotspot);
wajib('hotspot mobile dibuat dari ketuk stage + popover, tanpa overflow',
  mobHotspot.kartu === 1 && mobHotspot.titik === 1 && mobHotspot.pop && mobHotspot.scrollW <= 390,
  JSON.stringify(mobHotspot));
await shot('mobile-hotspot-stage.png');

// Homepage nol chunk berat studio/three.
const home = readFileSync(join(DIST, 'index.html'), 'utf8');
const scriptSrc = [...home.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
wajib('homepage nol chunk berat three/studio',
  !scriptSrc.some((src) => /three|studio-3d|sculta/i.test(src)), scriptSrc.join(','));

console.log('console-errors', JSON.stringify(consoleErrors.slice(0, 8)));
wajib('tanpa error konsol', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
console.log(gagal.length ? `GAGAL ${gagal.length}: ${gagal.join('; ')}` : 'SEMUA OK');
ws.close(); proc.kill(); server.close();
process.exit(gagal.length ? 1 : 0);
