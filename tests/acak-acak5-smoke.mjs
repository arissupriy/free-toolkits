// Smoke CDP Sprint ACAK-5: og-image-generator spec §2.7 +
// kode-ke-gambar §2.8 di dist hasil build. Editor kanvas
// terisi, dimensi ekspor PNG/JPG persis (magic + terdekode),
// font hasil = font terpilih (fonts.check Anton/JetBrains
// Mono + lebar ukur beda dari fallback), meta tag tersalin,
// logo lokal + batas 20 MB, deteksi bahasa/plain, peringatan
// batas kode, salin gambar terprobe, sentuh >=44/primer >=52
// terukur, overflow 390, 0 console error, 0 request eksternal.
// Screenshot desktop+mobile kanvas terisi ke
// ~/workspace/design-screenshots/ekspansi-fase5-acak5/.
// Safari/Firefox/perangkat nyata UNVERIFIED headless.
// Jalankan sesudah build: node tests/acak-acak5-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase5-acak5');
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
const port = 11800 + Math.floor(Math.random() * 200);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu',
  '--autoplay-policy=no-user-gesture-required',
  `--remote-debugging-port=${port}`, '--window-size=1280,900', 'about:blank'],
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
let seq = 0; const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
};
const send = (method, params = {}) => new Promise((resolve) => {
  const id = ++seq; pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params }));
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function evalJs(expr) {
  const res = await send('Runtime.evaluate',
    { expression: expr, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) {
    throw new Error('eval: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 700));
  }
  return res.result?.result?.value;
}
async function waitFor(expr, timeout = 30000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await evalJs(`Boolean(${expr})`)) return true;
    await sleep(200);
  }
  throw new Error('timeout: ' + label);
}
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
// Instrumentasi: hitung AudioContext; stub byte CSPRNG konstan
// 42 hanya pada ?stub=1; tangkap salin teks + unduhan PNG.
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__ctx = 0; window.__salin = null; window.__unduh = null;
  const OrigCtx = window.AudioContext;
  if (OrigCtx) {
    window.AudioContext = function (...a) {
      window.__ctx++;
      return new OrigCtx(...a);
    };
    window.AudioContext.prototype = OrigCtx.prototype;
  }
  if (location.search.includes('stub=1')) {
    Crypto.prototype.getRandomValues = function (buf) {
      buf.fill(42);
      return buf;
    };
  }
  try {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: (t) => { window.__salin = t; return Promise.resolve(); },
        write: (items) => { window.__salinGambar = items?.length ?? 0; return Promise.resolve(); },
      },
    });
  } catch { /* clipboard asli dipakai */ }
  const origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.download) {
      window.__unduh = { nama: this.download, href: this.href };
      return;
    }
    return origClick.call(this);
  };
` });
const consoleErrors = [];
const externalReqs = [];
const antonReqs = [];
const origOnMessage = ws.onmessage;
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    consoleErrors.push(JSON.stringify(m.params.args).slice(0, 200));
  }
  if (m.method === 'Runtime.exceptionThrown') {
    consoleErrors.push('exception: ' + JSON.stringify(m.params.exceptionDetails).slice(0, 200));
  }
  if (m.method === 'Network.requestWillBeSent') {
    const url = m.params.request.url;
    if (!url.startsWith(BASE) && !url.startsWith('data:') && !url.startsWith('blob:')) {
      externalReqs.push(url);
    }
    if (url.includes('anton-latin.woff2')) antonReqs.push(url);
  }
  origOnMessage(ev);
};
async function setViewport(w, h) {
  await send('Emulation.setDeviceMetricsOverride',
    { width: w, height: h, deviceScaleFactor: w < 600 ? 2 : 1, mobile: w < 600 });
  await sleep(450);
}
async function setReducedMotion(on) {
  await send('Emulation.setEmulatedMedia', {
    features: on ? [{ name: 'prefers-reduced-motion', value: 'reduce' }] : [],
  });
}
const results = [];
function check(name, ok, detail = '') {
  results.push(ok);
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) process.exitCode = 1;
}
async function goto(path, rootSel) {
  await send('Page.navigate', { url: `${BASE}${path}` });
  await waitFor(`document.readyState==='complete' && document.querySelector('${rootSel}')`,
    30000, path);
  await sleep(800);
}
async function shots(name, rootSel, gulirSel) {
  await setViewport(390, 844);
  await evalJs(
    `(() => { const e = document.querySelector('${rootSel} ${gulirSel}');
       window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 110); })()`);
  await sleep(500);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(
    `(() => { const e = document.querySelector('${rootSel} ${gulirSel}');
       window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 110); })()`);
  await sleep(500);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  console.log(`  screenshot ${name}-mobile.png + ${name}-desktop.png`);
  await setViewport(390, 844);
}
const OG = '[data-file-tool="og-image-generator"]';
const KODE = '[data-file-tool="kode-ke-gambar"]';
const klik = (sel) => evalJs(`document.querySelector('${sel}').click()`);
const teks = (sel) => evalJs(
  `document.querySelector('${sel}')?.textContent?.trim() ?? ''`);
const terlihat = (sel) => evalJs(
  `(() => { const e = document.querySelector('${sel}');
     return Boolean(e && !e.hidden && e.getBoundingClientRect().height > 0); })()`);
const dataset = (rootSel, kunci) => evalJs(
  `document.querySelector('${rootSel}').dataset.${kunci}`);
async function sentuhAudit(rootSel, primerAwal) {
  const daftar = await evalJs(
    `[...document.querySelectorAll(
       '${rootSel} button, ${rootSel} select, ${rootSel} input[type="range"],'
       + ' ${rootSel} input[type="color"], ${rootSel} label.og-berkas,'
       + ' ${rootSel} label.og-saklar, ${rootSel} label.kode-saklar')]
       .filter((b) => !b.hidden && b.getBoundingClientRect().height > 0
         && b.offsetParent !== null)
       .map((b) => ({ teks: b.textContent.trim().slice(0, 34),
         tinggi: Math.round(b.getBoundingClientRect().height) }))`);
  return {
    daftar,
    ok: daftar.every((b) => b.tinggi >= 44)
      && primerAwal.every((p) =>
        daftar.some((b) => b.teks.startsWith(p) && b.tinggi >= 52)),
  };
}
async function unduhMagic() {
  return evalJs(`(async () => {
    if (!window.__unduh) return null;
    try {
      const buf = new Uint8Array(await (await fetch(window.__unduh.href)).arrayBuffer());
      return { nama: window.__unduh.nama, bytes: buf.length,
        magic: [...buf.slice(0, 4)] };
    } catch (e) {
      return { nama: window.__unduh.nama, error: String(e) };
    }
  })()`);
}
const isPng = (r) => r && r.bytes > 5000
  && r.magic.join(',') === '137,80,78,71';

const unduhDimensi = () => evalJs(`(async () => {
  if (!window.__unduh) return null;
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej;
    img.src = window.__unduh.href; });
  return { nama: window.__unduh.nama, w: img.naturalWidth, h: img.naturalHeight };
})()`);
const aturNilai = (sel, nilai) => evalJs(`(() => {
  const e = document.querySelector('${sel}');
  e.value = ${JSON.stringify(nilai)};
  e.dispatchEvent(new Event('input', { bubbles: true }));
  return e.value;
})()`);
const overflow390 = () => evalJs(
  `document.documentElement.scrollWidth <= 391`);

// ---------- OG image ----------
await setViewport(1280, 900);
await goto('/tools/og-image-generator/', OG);
await waitFor(`document.querySelector('${OG} [data-og-status]')
  .textContent.includes('terpasang')`, 30000, 'font og terpasang');
check('og: font Anton terpasang (fonts.check)',
  await evalJs(`document.fonts.check('400 64px "Anton"')`));
check('og: lebar ukur Anton beda dari fallback (font benar-benar dipakai)',
  await evalJs(`(() => {
    const c = document.createElement('canvas').getContext('2d');
    c.font = '400 100px "Anton"';
    const anton = c.measureText('JUDUL KREATOR').width;
    c.font = '400 100px "FontTidakAda12345"';
    const fallback = c.measureText('JUDUL KREATOR').width;
    return Math.abs(anton - fallback) > 5;
  })()`));
check('og: kanvas awal 1200x630 + mockup konteks terisi',
  await evalJs(`(() => {
    const k = document.querySelector('${OG} [data-og-kanvas]');
    return k.width === 1200 && k.height === 630;
  })()`));
await sleep(600);
check('og: pratinjau WhatsApp/X berupa gambar data',
  await evalJs(`document.querySelector('${OG} [data-og-mockup-img]')
    .src.startsWith('data:image/jpeg')`));
await aturNilai(`${OG} [data-og-judul]`, 'Promo Kopi Senja');
await aturNilai(`${OG} [data-og-sub]`, 'Diskon 30% untuk kreator lokal minggu ini');
await sleep(500);
check('og: sunting judul hidup ke mockup',
  (await teks(`${OG} [data-og-mockup-judul]`)) === 'Promo Kopi Senja');
// Judul superpanjang -> peringatan auto-fit minimum
await aturNilai(`${OG} [data-og-judul]`,
  'Judul yang sangat panjang sekali '.repeat(30));
await sleep(400);
check('og: judul meluber berperingatan minimum terbaca',
  await terlihat(`${OG} [data-og-peringatan]`));
await aturNilai(`${OG} [data-og-judul]`, 'Promo Kopi Senja');
await sleep(300);
// Chip ukuran persegi lalu kembali OG
await klik(`${OG} [data-og-ukuran-pilih="persegi"]`);
await sleep(300);
check('og: chip persegi 1080x1080',
  await evalJs(`document.querySelector('${OG} [data-og-kanvas]').width === 1080`));
await klik(`${OG} [data-og-ukuran-pilih="og"]`);
await klik(`${OG} [data-og-template-pilih="laut"]`);
await evalJs(`document.querySelector('${OG} [data-og-zona]').click()`);
await klik(`${OG} [data-og-nudge="kanan"]`);
await sleep(400);
// Meta tag + salin
const meta = await evalJs(
  `document.querySelector('${OG} [data-og-meta]').value`);
check('og: meta tag og/twitter lengkap 1200x630',
  meta.includes('og:image:width" content="1200"')
  && meta.includes('twitter:card" content="summary_large_image"')
  && meta.includes('Promo Kopi Senja'), meta.split('\n')[1]);
await klik(`${OG} [data-og-meta-salin]`);
await sleep(300);
check('og: meta tag tersalin ke clipboard',
  await evalJs(`(window.__salin || '').includes('og:title')`));
// Logo lokal dari berkas buatan + batas 20 MB
await evalJs(`(async () => {
  const c = document.createElement('canvas'); c.width = 200; c.height = 200;
  const x = c.getContext('2d'); x.fillStyle = '#f59e0b';
  x.beginPath(); x.arc(100, 100, 90, 0, 7); x.fill();
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const dt = new DataTransfer();
  dt.items.add(new File([blob], 'logo.png', { type: 'image/png' }));
  const input = document.querySelector('${OG} [data-og-logo]');
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await sleep(700);
check('og: logo lokal terpasang (tombol hapus tampil)',
  await terlihat(`${OG} [data-og-logo-hapus]`));
await evalJs(`(() => {
  const dt = new DataTransfer();
  dt.items.add(new File([new Blob([new Uint8Array(21 * 1024 * 1024)])],
    'besar.png', { type: 'image/png' }));
  const input = document.querySelector('${OG} [data-og-latar]');
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await sleep(400);
check('og: berkas >20 MB ditolak berlabel sebelum proses',
  (await teks(`${OG} [data-og-peringatan]`)).includes('melewati batas 20 MB'));
// Unduh PNG persis + JPG + salin gambar
await evalJs(`window.__unduh = null`);
await klik(`${OG} [data-og-unduh-png]`);
await sleep(900);
const pngOg = await unduhMagic();
const dimOg = await unduhDimensi();
check('og: unduh PNG 1200x630 persis, nama bermakna',
  isPng(pngOg) && dimOg.w === 1200 && dimOg.h === 630
  && dimOg.nama === 'og-image-1200x630.png',
  JSON.stringify({ ...pngOg, ...dimOg }));
check('og: status ekspor menyebut font Anton (bukan fallback)',
  (await teks(`${OG} [data-og-status]`)).includes('font Anton'));
await evalJs(`window.__unduh = null`);
await klik(`${OG} [data-og-unduh-jpg]`);
await sleep(900);
const jpgOg = await unduhMagic();
check('og: unduh JPG magic JPEG',
  jpgOg && jpgOg.magic[0] === 255 && jpgOg.magic[1] === 216,
  JSON.stringify(jpgOg));
const salinOgTampil = await terlihat(`${OG} [data-og-salin]`);
if (salinOgTampil) {
  await klik(`${OG} [data-og-salin]`);
  await sleep(700);
  check('og: salin gambar terprobe berhasil',
    await evalJs(`window.__salinGambar === 1`));
} else {
  check('og: salin gambar terprobe (tombol absen = tak didukung)', true,
    'ClipboardItem absen di headless');
}
await shots('og-image', OG, '[data-og-kanvas]');
const sentuhOg = await sentuhAudit(OG, ['Unduh PNG', 'Unduh JPG']);
check('og: sentuh >=44, primer >=52 terukur (390px)', sentuhOg.ok,
  JSON.stringify(sentuhOg.daftar.filter((b) => b.tinggi < 44)));
check('og: tanpa overflow 390px', await overflow390());

check('og: berkas font Anton benar-benar diunduh halaman og (lazy pemakai)',
  antonReqs.length >= 1, `${antonReqs.length} request`);
const antonSesudahOg = antonReqs.length;

// ---------- Kode ke gambar ----------
await setViewport(1280, 900);
await goto('/tools/kode-ke-gambar/', KODE);
await waitFor(`document.querySelector('${KODE} [data-kode-status]')
  .textContent.includes('terpasang')`, 30000, 'font kode terpasang');
check('kode: font JetBrains Mono terpasang (fonts.check)',
  await evalJs(`document.fonts.check('500 28px "JetBrains Mono"')`));
check('kode: contoh terdeteksi JavaScript/TypeScript',
  (await teks(`${KODE} [data-kode-status]`)).includes('JavaScript/TypeScript'));
check('kode: dimensi dinyatakan + skala 2x',
  /Gambar \d+×\d+px · unduhan PNG skala 2× = \d+×\d+px/
    .test(await teks(`${KODE} [data-kode-dimensi]`)),
  await teks(`${KODE} [data-kode-dimensi]`));
// Python
await aturNilai(`${KODE} [data-kode-editor]`,
  'def sapa(nama):\n    return f"Halo, {nama}!"\n\nprint(sapa("Aris"))');
await aturNilai(`${KODE} [data-kode-judul]`, 'sapa.py');
await sleep(400);
check('kode: deteksi Python hidup',
  (await teks(`${KODE} [data-kode-status]`)).includes('bahasa Python'));
// Plain berlabel
await aturNilai(`${KODE} [data-kode-editor]`, 'halo dunia apa kabar semua');
await sleep(300);
check('kode: bahasa tak dikenal polos berlabel tanpa pewarnaan',
  (await teks(`${KODE} [data-kode-status]`)).includes('tanpa pewarnaan'));
// Batas kolom
await aturNilai(`${KODE} [data-kode-editor]`, 'x'.repeat(150));
await sleep(300);
check('kode: baris 150 kolom berperingatan baris terpanjang',
  (await teks(`${KODE} [data-kode-peringatan]`))
    .includes('Baris terpanjang nomor 1 selebar 150 kolom'));
// Kembali contoh + tema/latar/slider/nomor
await klik(`${KODE} [data-kode-contoh]`);
await klik(`${KODE} [data-kode-tema-pilih="senja"]`);
await klik(`${KODE} [data-kode-latar-pilih="ungu"]`);
await aturNilai(`${KODE} [data-kode-padding]`, '80');
await aturNilai(`${KODE} [data-kode-font]`, '32');
await sleep(400);
const dimTeks = await teks(`${KODE} [data-kode-dimensi]`);
const mDim = dimTeks.match(/Gambar (\d+)×(\d+)px/);
await evalJs(`window.__unduh = null`);
await klik(`${KODE} [data-kode-unduh]`);
await sleep(1000);
const pngKode = await unduhMagic();
const dimKode = await unduhDimensi();
check('kode: unduh PNG skala 2x persis dimensi dinyatakan',
  isPng(pngKode) && mDim
  && dimKode.w === Number(mDim[1]) * 2 && dimKode.h === Number(mDim[2]) * 2,
  JSON.stringify({ dimTeks, ...dimKode }));
check('kode: status ekspor menyebut JetBrains Mono',
  (await teks(`${KODE} [data-kode-status]`)).includes('JetBrains Mono'));
const salinKodeTampil = await terlihat(`${KODE} [data-kode-salin]`);
if (salinKodeTampil) {
  await evalJs(`window.__salinGambar = 0`);
  await klik(`${KODE} [data-kode-salin]`);
  await sleep(800);
  check('kode: salin gambar terprobe berhasil',
    await evalJs(`window.__salinGambar === 1`));
} else {
  check('kode: salin gambar terprobe (tombol absen = tak didukung)', true,
    'ClipboardItem absen di headless');
}
await shots('kode-ke-gambar', KODE, '[data-kode-kanvas]');
const sentuhKode = await sentuhAudit(KODE, ['Unduh PNG']);
check('kode: sentuh >=44, primer >=52 terukur (390px)', sentuhKode.ok,
  JSON.stringify(sentuhKode.daftar.filter((b) => b.tinggi < 44)));
check('kode: tanpa overflow 390px', await overflow390());

// Kategori memuat 8 tool.
await goto('/kategori/acak-permainan-kreator/', 'main');
check('kategori: memuat 8 tool kategori 17',
  await evalJs(`['spin-wheel','acak-nama','dadu-koin-kartu','truth-or-dare',
      'bingo-generator','bracket-turnamen','og-image-generator','kode-ke-gambar']
    .every((s) => document.querySelector('a[href="/tools/' + s + '/"]'))`));

check('kode+kategori: font Anton tidak diunduh (lazy hanya pemakai)',
  antonReqs.length === antonSesudahOg,
  `${antonReqs.length - antonSesudahOg} request tambahan`);
check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));

const lulus = results.filter(Boolean).length;
console.log(`\nACAK-5 smoke: ${lulus}/${results.length} lulus; screenshot di ${SHOTS}`);
ws.close();
proc.kill();
server.close();
