// Smoke CDP Sprint ACAK-6: meme-generator spec §2.9 +
// mockup-postingan §2.10 di dist hasil build. Meme: gambar
// lokal besar diturunkan dinyatakan, rasio/stiker/kotak
// bebas/outline/font, batas 20 MB, unduh PNG/JPG dimensi
// persis + salin terprobe. Mockup: identitas fiktif, TIDAK
// ada kontrol penghilang label di DOM, teks panjang
// dijepit berperingatan, tema/rasio/foto/avatar lokal, dan
// BUKTI PIKSEL label pada berkas PNG yang benar-benar
// diunduh (pita gelap bawah + teks amber + pil amber
// terdekode dari blob unduhan, disimpan untuk diperiksa
// mata). Sentuh >=44/primer >=52, overflow 390, 0 console
// error, 0 request eksternal. Screenshot desktop+mobile
// kanvas terisi ke ~/workspace/design-screenshots/
// ekspansi-fase5-acak6/. Safari/Firefox/perangkat nyata
// UNVERIFIED headless. Jalankan sesudah build:
// node tests/acak-acak6-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase5-acak6');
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
const MEME = '[data-file-tool="meme-generator"]';
const MOCK = '[data-file-tool="mockup-postingan"]';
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
       + ' ${rootSel} input[type="color"], ${rootSel} label.mm-berkas,'
       + ' ${rootSel} label.mp-berkas, ${rootSel} label.mp-berkas')]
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
async function unggahGambar(sel, w, h, warna1, warna2) {
  await evalJs(`(async () => {
    const c = document.createElement('canvas'); c.width = ${w}; c.height = ${h};
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, ${w}, ${h});
    g.addColorStop(0, '${warna1}'); g.addColorStop(1, '${warna2}');
    x.fillStyle = g; x.fillRect(0, 0, ${w}, ${h});
    x.fillStyle = 'rgba(255,255,255,.85)';
    x.beginPath(); x.arc(${w} * .72, ${h} * .3, ${Math.min(w, h)} * .16, 0, 7); x.fill();
    x.fillStyle = 'rgba(0,0,0,.35)';
    x.beginPath();
    x.moveTo(0, ${h}); x.lineTo(${w} * .35, ${h} * .45);
    x.lineTo(${w} * .6, ${h} * .7); x.lineTo(${w} * .8, ${h} * .5);
    x.lineTo(${w}, ${h}); x.closePath(); x.fill();
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    const dt = new DataTransfer();
    dt.items.add(new File([blob], 'foto-lokal.png', { type: 'image/png' }));
    const input = document.querySelector('${sel}');
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await sleep(800);
}

// ---------- Meme generator ----------
await setViewport(1280, 900);
await goto('/tools/meme-generator/', MEME);
await waitFor(`document.querySelector('${MEME} [data-mm-status]')
  .textContent.includes('terpasang')`, 30000, 'font meme terpasang');
check('meme: font Anton terpasang (fonts.check)',
  await evalJs(`document.fonts.check('400 64px "Anton"')`));
check('meme: tanpa gambar kanvas latar gradien 1080x1080 + undangan unggah',
  await evalJs(`(() => {
    const k = document.querySelector('${MEME} [data-mm-kanvas]');
    return k.width === 1080 && k.height === 1080;
  })()`)
  && (await teks(`${MEME} [data-mm-gambar-info]`)).includes('Belum ada gambar'));
check('meme: tanpa pustaka template terkenal dinyatakan di UI',
  (await teks(MEME)).includes('tanpa pustaka template meme terkenal'));
await aturNilai(`${MEME} [data-mm-atas]`, 'Ketika deploy Jumat sore');
await aturNilai(`${MEME} [data-mm-bawah]`, 'dan semua test hijau');
await unggahGambar(`${MEME} [data-mm-gambar]`, 2400, 1600, '#0ea5e9', '#f59e0b');
check('meme: gambar lokal besar termuat + penurunan skala dinyatakan',
  await terlihat(`${MEME} [data-mm-gambar-hapus]`)
  && (await teks(`${MEME} [data-mm-status]`)).includes('diturunkan ke sisi maks. 1600px'),
  await teks(`${MEME} [data-mm-status]`));
check('meme: kanvas rasio asli 1600x1067 sesudah penurunan',
  await evalJs(`(() => {
    const k = document.querySelector('${MEME} [data-mm-kanvas]');
    return k.width === 1600 && k.height === 1067;
  })()`));
// Kotak bebas + stiker + outline + nudge
await klik(`${MEME} [data-mm-tambah-bebas]`);
await sleep(300);
check('meme: kotak teks bebas ditambah + input panel tampil',
  await evalJs(`Boolean(document.querySelector('${MEME} [data-mm-bebas]'))`));
await klik(`${MEME} [data-mm-stiker-tambah="ledakan"]`);
await klik(`${MEME} [data-mm-stiker-tambah="hati"]`);
await aturNilai(`${MEME} [data-mm-outline]`, '14');
await klik(`${MEME} [data-mm-nudge="kiri"]`);
await sleep(300);
check('meme: stiker terpilih + tombol hapus elemen tampil',
  (await teks(`${MEME} [data-mm-terpilih]`)).includes('Stiker')
  && await terlihat(`${MEME} [data-mm-hapus-elemen]`));
// Teks meluber berperingatan
await aturNilai(`${MEME} [data-mm-atas]`, 'kata sangat panjang '.repeat(40));
await sleep(400);
check('meme: teks meluber berperingatan minimum terbaca',
  await terlihat(`${MEME} [data-mm-peringatan]`));
await aturNilai(`${MEME} [data-mm-atas]`, 'Ketika deploy Jumat sore');
await sleep(300);
// Batas 20 MB
await evalJs(`(() => {
  const dt = new DataTransfer();
  dt.items.add(new File([new Blob([new Uint8Array(21 * 1024 * 1024)])],
    'besar.png', { type: 'image/png' }));
  const input = document.querySelector('${MEME} [data-mm-gambar]');
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await sleep(400);
check('meme: berkas >20 MB ditolak berlabel sebelum proses',
  (await teks(`${MEME} [data-mm-peringatan]`)).includes('melewati batas 20 MB'));
// Unduh PNG rasio asli persis
await evalJs(`window.__unduh = null`);
await klik(`${MEME} [data-mm-unduh-png]`);
await sleep(1000);
const pngMeme = await unduhMagic();
const dimMeme = await unduhDimensi();
check('meme: unduh PNG 1600x1067 persis tanpa watermark, nama bermakna',
  isPng(pngMeme) && dimMeme.w === 1600 && dimMeme.h === 1067
  && dimMeme.nama === 'meme-1600x1067.png',
  JSON.stringify({ ...pngMeme, ...dimMeme }));
check('meme: status ekspor menyebut tanpa watermark + font Anton',
  (await teks(`${MEME} [data-mm-status]`)).includes('tanpa watermark, font Anton'));
// Rasio 1:1 + JPG + salin
await klik(`${MEME} [data-mm-rasio-pilih="1-1"]`);
await sleep(300);
await evalJs(`window.__unduh = null`);
await klik(`${MEME} [data-mm-unduh-jpg]`);
await sleep(900);
const jpgMeme = await unduhMagic();
const dimJpg = await unduhDimensi();
check('meme: chip 1:1 unduh JPG 1080x1080 magic JPEG',
  jpgMeme && jpgMeme.magic[0] === 255 && jpgMeme.magic[1] === 216
  && dimJpg.w === 1080 && dimJpg.h === 1080,
  JSON.stringify({ ...jpgMeme, ...dimJpg }));
const salinMemeTampil = await terlihat(`${MEME} [data-mm-salin]`);
if (salinMemeTampil) {
  await evalJs(`window.__salinGambar = 0`);
  await klik(`${MEME} [data-mm-salin]`);
  await sleep(800);
  check('meme: salin gambar terprobe berhasil',
    await evalJs(`window.__salinGambar === 1`));
} else {
  check('meme: salin gambar terprobe (tombol absen = tak didukung)', true,
    'ClipboardItem absen di headless');
}
await shots('meme-generator', MEME, '[data-mm-kanvas]');
const sentuhMeme = await sentuhAudit(MEME, ['Unduh PNG', 'Unduh JPG']);
check('meme: sentuh >=44, primer >=52 terukur (390px)', sentuhMeme.ok,
  JSON.stringify(sentuhMeme.daftar.filter((b) => b.tinggi < 44)));
check('meme: tanpa overflow 390px', await overflow390());
check('meme: berkas font Anton diunduh halaman meme (lazy pemakai)',
  antonReqs.length >= 1, `${antonReqs.length} request`);
const antonSesudahMeme = antonReqs.length;

// ---------- Mockup postingan berlabel ----------
await setViewport(1280, 900);
await goto('/tools/mockup-postingan/', MOCK);
await waitFor(`document.querySelector('${MOCK} [data-mp-status]')
  .textContent.includes('terpasang')`, 30000, 'font mockup terpasang');
check('mockup: identitas bawaan fiktif @namakamu + pernyataan tujuan',
  await evalJs(`document.querySelector('${MOCK} [data-mp-handle]').value === '@namakamu'`)
  && (await teks(MOCK)).includes('Untuk presentasi & portofolio')
  && (await teks(MOCK)).includes('tidak disalahgunakan sebagai bukti postingan asli'));
check('mockup: TIDAK ada kontrol penghilang label di DOM',
  await evalJs(`(() => {
    const kontrol = [...document.querySelectorAll('${MOCK} button, ${MOCK} input, ${MOCK} select')]
      .map((e) => (e.textContent + ' ' + (e.getAttribute('aria-label') || '')).toLowerCase());
    return !kontrol.some((t) => /(hapus|sembunyikan|matikan|nonaktifkan|tanpa)\\s*(label|watermark|mockup)/.test(t)
      && !t.includes('unduh'));
  })()`));
check('mockup: jaminan label permanen + batas jujur terlihat',
  (await teks(MOCK)).includes('Label mockup permanen')
  && (await teks(MOCK)).includes('mengurangi, bukan menghilangkan'));
await aturNilai(`${MOCK} [data-mp-nama]`, 'Kopi Senja UMKM');
await aturNilai(`${MOCK} [data-mp-handle]`, '@kopisenja.contoh');
await aturNilai(`${MOCK} [data-mp-teks]`,
  'Contoh tampilan promo kopi untuk presentasi klien minggu ini.');
await unggahGambar(`${MOCK} [data-mp-foto]`, 1600, 1000, '#db2777', '#f59e0b');
await unggahGambar(`${MOCK} [data-mp-avatar]`, 400, 400, '#2563eb', '#06b6d4');
check('mockup: foto + avatar lokal terpasang',
  await terlihat(`${MOCK} [data-mp-foto-hapus]`)
  && await terlihat(`${MOCK} [data-mp-avatar-hapus]`));
// Teks panjang dijepit berperingatan
await aturNilai(`${MOCK} [data-mp-teks]`, 'promo besar '.repeat(60));
await sleep(400);
check('mockup: teks panjang dijepit berperingatan',
  await terlihat(`${MOCK} [data-mp-peringatan]`));
await aturNilai(`${MOCK} [data-mp-teks]`,
  'Contoh tampilan promo kopi untuk presentasi klien minggu ini.');
await klik(`${MOCK} [data-mp-tema-pilih="gelap"]`);
await klik(`${MOCK} [data-mp-rasio-pilih="4-5"]`);
await klik(`${MOCK} [data-mp-foto-geser="bawah"]`);
await sleep(400);
check('mockup: bingkai gelap + rasio 4:5 kanvas 1080x1350',
  await evalJs(`(() => {
    const k = document.querySelector('${MOCK} [data-mp-kanvas]');
    return k.width === 1080 && k.height === 1350;
  })()`));
// Unduh PNG + BUKTI PIKSEL label pada berkas hasil
await evalJs(`window.__unduh = null`);
await klik(`${MOCK} [data-mp-unduh-png]`);
await sleep(1100);
const pngMock = await unduhMagic();
const dimMock = await unduhDimensi();
check('mockup: unduh PNG 1080x1350 persis, nama bermakna',
  isPng(pngMock) && dimMock.w === 1080 && dimMock.h === 1350
  && dimMock.nama === 'mockup-postingan-1080x1350.png',
  JSON.stringify({ ...pngMock, ...dimMock }));
const bukti = await evalJs(`(async () => {
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej;
    img.src = window.__unduh.href; });
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  const px = (x0, y0, w, h) => x.getImageData(x0, y0, w, h).data;
  // Pita label: strip bawah 6% — latar gelap #111827 + teks amber #fbbf24
  const bandH = Math.round(c.height * 0.062);
  const band = px(0, c.height - bandH, c.width, bandH);
  let gelap = 0, amber = 0;
  for (let i = 0; i < band.length; i += 4) {
    const [r, g, b] = [band[i], band[i + 1], band[i + 2]];
    if (r < 40 && g < 50 && b < 70) gelap++;
    if (r > 220 && g > 150 && g < 215 && b < 90) amber++;
  }
  const totalBand = band.length / 4;
  // Pil MOCKUP amber di kanan-atas kartu (y ~64..116, x kanan)
  const pil = px(c.width - 420, 56, 360, 80);
  let pilAmber = 0;
  for (let i = 0; i < pil.length; i += 4) {
    const [r, g, b] = [pil[i], pil[i + 1], pil[i + 2]];
    if (r > 220 && g > 120 && g < 200 && b < 80) pilAmber++;
  }
  return { rasioGelap: gelap / totalBand, pikselAmber: amber,
    pikselPilAmber: pilAmber, dataUrl: c.toDataURL('image/png') };
})()`);
writeFileSync(join(SHOTS, 'mockup-hasil-unduhan.png'),
  Buffer.from(bukti.dataUrl.split(',')[1], 'base64'));
check('mockup: BUKTI PIKSEL pita label terbakar di PNG hasil unduhan',
  bukti.rasioGelap > 0.8 && bukti.pikselAmber > 1500,
  `gelap ${(bukti.rasioGelap * 100).toFixed(1)}% pita, teks amber ${bukti.pikselAmber}px`);
check('mockup: BUKTI PIKSEL pil MOCKUP amber di bingkai hasil unduhan',
  bukti.pikselPilAmber > 3000, `pil amber ${bukti.pikselPilAmber}px`);
check('mockup: status ekspor menyebut label terbakar permanen',
  (await teks(`${MOCK} [data-mp-status]`)).includes('terbakar permanen'));
const salinMockTampil = await terlihat(`${MOCK} [data-mp-salin]`);
if (salinMockTampil) {
  await evalJs(`window.__salinGambar = 0`);
  await klik(`${MOCK} [data-mp-salin]`);
  await sleep(800);
  check('mockup: salin gambar berlabel terprobe berhasil',
    await evalJs(`window.__salinGambar === 1`));
} else {
  check('mockup: salin gambar terprobe (tombol absen = tak didukung)', true,
    'ClipboardItem absen di headless');
}
await shots('mockup-postingan', MOCK, '[data-mp-kanvas]');
const sentuhMock = await sentuhAudit(MOCK, ['Unduh PNG']);
check('mockup: sentuh >=44, primer >=52 terukur (390px)', sentuhMock.ok,
  JSON.stringify(sentuhMock.daftar.filter((b) => b.tinggi < 44)));
check('mockup: tanpa overflow 390px', await overflow390());

// Kategori memuat 10/10 tool.
await goto('/kategori/acak-permainan-kreator/', 'main');
check('kategori: memuat 10/10 tool kategori 17',
  await evalJs(`['spin-wheel','acak-nama','dadu-koin-kartu','truth-or-dare',
      'bingo-generator','bracket-turnamen','og-image-generator','kode-ke-gambar',
      'meme-generator','mockup-postingan']
    .every((s) => document.querySelector('a[href="/tools/' + s + '/"]'))`));

check('mockup+kategori: font Anton tidak diunduh (lazy hanya pemakai)',
  antonReqs.length === antonSesudahMeme,
  `${antonReqs.length - antonSesudahMeme} request tambahan`);
check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));

const lulus = results.filter(Boolean).length;
console.log(`\nACAK-6 smoke: ${lulus}/${results.length} lulus; screenshot di ${SHOTS}`);
ws.close();
proc.kill();
server.close();
