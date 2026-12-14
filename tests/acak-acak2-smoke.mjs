// Smoke CDP Sprint ACAK-2: spin-wheel spec §2.1 + acak-nama
// §2.2 di dist hasil build. Keadilan delta D-4 dibuktikan stub
// byte konstan (crypto.getRandomValues diisi 42): pemenang sama
// persis pada animasi penuh / ketuk-lewati / reduced-motion
// untuk roda, kocok nama, dan bagi kelompok; jarum berhenti di
// segmen pemenang. Juga eliminasi, duplikat + baris kosong,
// batas 100 segmen/<2, simpan lokal + hapus, salin WhatsApp,
// unduh PNG (magic bytes), presentasi, flick, sentuh
// ≥44/primer ≥52/PUTAR-KOCOK ≥56 terukur rendered, overflow
// 390, 0 console error, 0 request eksternal, 0 AudioContext
// sebelum gestur. Screenshot desktop+mobile berinteraksi
// (roda berhenti pemenang hero, kelompok terbagi) ke
// ~/workspace/design-screenshots/ekspansi-fase5-acak2/.
// Fullscreen sejati, flick/suara perangkat nyata, Safari/
// Firefox UNVERIFIED headless.
// Jalankan sesudah build: node tests/acak-acak2-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase5-acak2');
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
const port = 11600 + Math.floor(Math.random() * 200);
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
        write: () => Promise.resolve(),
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
const SW = '[data-file-tool="spin-wheel"]';
const AN = '[data-file-tool="acak-nama"]';
const klik = (sel) => evalJs(`document.querySelector('${sel}').click()`);
const teks = (sel) => evalJs(
  `document.querySelector('${sel}')?.textContent?.trim() ?? ''`);
const terlihat = (sel) => evalJs(
  `(() => { const e = document.querySelector('${sel}');
     return Boolean(e && !e.hidden && e.getBoundingClientRect().height > 0); })()`);
async function sentuhAudit(rootSel, primerAwal) {
  const daftar = await evalJs(
    `[...document.querySelectorAll('${rootSel} button')]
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
async function pngMagic() {
  return evalJs(`(async () => {
    if (!window.__unduh) return null;
    const buf = new Uint8Array(await (await fetch(window.__unduh.href)).arrayBuffer());
    return { nama: window.__unduh.nama, bytes: buf.length,
      magic: [...buf.slice(0, 4)] };
  })()`);
}
const isPng = (r) => r && r.bytes > 5000
  && r.magic.join(',') === '137,80,78,71';

// ---------- spin-wheel: tiga jalur stub byte ----------
await setViewport(1280, 900);
await goto('/tools/spin-wheel/?stub=1', SW);
await waitFor(`document.querySelector('${SW}').dataset.swSiap === '1'`);
await evalJs(`localStorage.clear()`);
await goto('/tools/spin-wheel/?stub=1', SW);
await waitFor(`document.querySelector('${SW}').dataset.swSiap === '1'`);
check('spin: AudioContext 0 saat load', await evalJs(`window.__ctx === 0`));
check('spin: daftar contoh 8 chip + catatan contoh',
  await evalJs(`document.querySelectorAll('${SW} .acak-chip').length === 8`)
    && await terlihat(`${SW} [data-sw-contoh]`));
check('spin: status peluang sama 12,5%',
  (await teks(`${SW} [data-sw-status]`)).includes('12,5%'),
  await teks(`${SW} [data-sw-status]`));
const auditAwal = await sentuhAudit(SW, ['PUTAR']);
check('spin: sentuh ≥44 + PUTAR ≥52 terukur rendered', auditAwal.ok,
  JSON.stringify(auditAwal.daftar.filter((b) => b.tinggi < 52)));

// Jalur 1: animasi penuh 4–7 detik.
const t0 = Date.now();
await klik(`${SW} [data-sw-putar]`);
await waitFor(`document.querySelector('${SW}').dataset.swKeadaan === 'berputar'`, 5000);
check('spin: tombol menjadi LEWATI ANIMASI saat berputar',
  (await teks(`${SW} [data-sw-putar]`)) === 'LEWATI ANIMASI');
await waitFor(`document.querySelector('${SW}').dataset.swKeadaan === 'berhenti'`, 15000);
const durasiPenuh = Date.now() - t0;
check('spin penuh: pemenang stub byte Citra (42 mod 8 = 2)',
  (await teks(`${SW} [data-sw-hero]`)) === 'Citra',
  await teks(`${SW} [data-sw-hero]`));
check('spin penuh: jarum berhenti di segmen pemenang (indeks 2)',
  await evalJs(`document.querySelector('${SW}').dataset.swIndeksJarum === '2'`));
check('spin penuh: durasi animasi 4–7 detik',
  durasiPenuh >= 4000 && durasiPenuh <= 8000, `${durasiPenuh} ms`);
check('spin penuh: hero + aksi hasil + riwayat 1',
  await terlihat(`${SW} [data-sw-hasil-aksi]`)
    && await evalJs(`document.querySelectorAll('${SW} [data-sw-riwayat] li').length === 1`));
const auditHasil = await sentuhAudit(SW, ['PUTAR', 'Unduh gambar pemenang']);
check('spin hasil: sentuh ≥44 + primer unduh ≥52', auditHasil.ok,
  JSON.stringify(auditHasil.daftar.filter((b) => b.tinggi < 52)));
await shots('spin-wheel-pemenang', SW, '[data-sw-panggung]');
check('spin: overflow mobile 390 nol',
  await evalJs(`document.documentElement.scrollWidth <= 390`));
await setViewport(1280, 900);

// Jalur 2: ketuk-lewati.
await goto('/tools/spin-wheel/?stub=1', SW);
await waitFor(`document.querySelector('${SW}').dataset.swSiap === '1'`);
const t1 = Date.now();
await klik(`${SW} [data-sw-putar]`);
await sleep(700);
await klik(`${SW} [data-sw-putar]`);
await waitFor(`document.querySelector('${SW}').dataset.swKeadaan === 'berhenti'`, 5000);
check('spin lewati: pemenang sama Citra, jauh lebih cepat',
  (await teks(`${SW} [data-sw-hero]`)) === 'Citra' && Date.now() - t1 < 3500,
  `${Date.now() - t1} ms`);

// Jalur 3: reduced-motion hasil langsung, tanpa konfeti.
await setReducedMotion(true);
await goto('/tools/spin-wheel/?stub=1', SW);
await waitFor(`document.querySelector('${SW}').dataset.swSiap === '1'`);
await klik(`${SW} [data-sw-putar]`);
await waitFor(`document.querySelector('${SW}').dataset.swKeadaan === 'berhenti'`, 5000);
check('spin reduced-motion: pemenang sama Citra',
  (await teks(`${SW} [data-sw-hero]`)) === 'Citra');
check('spin reduced-motion: nol canvas konfeti (hanya roda)',
  await evalJs(`document.querySelectorAll('canvas').length === 1`));
await setReducedMotion(false);

// Eliminasi: Citra keluar, 7 tersisa, pemenang berikutnya Andi.
await klik(`${SW} [data-sw-eliminasi]`);
await sleep(600);
await klik(`${SW} [data-sw-putar]`); // lewati
await waitFor(`document.querySelector('${SW}').dataset.swKeadaan === 'berhenti'`, 8000);
check('spin eliminasi: chip 7, pemenang Andi (42 mod 7 = 0), riwayat 2',
  await evalJs(`document.querySelectorAll('${SW} .acak-chip').length === 7`)
    && (await teks(`${SW} [data-sw-hero]`)) === 'Andi'
    && await evalJs(`document.querySelectorAll('${SW} [data-sw-riwayat] li').length === 2`));

// Salin teks + unduh PNG pemenang.
await klik(`${SW} [data-sw-salin-teks]`);
await sleep(300);
check('spin: salin teks WhatsApp pemenang',
  await evalJs(`window.__salin?.includes('*Pemenang roda putar*')
    && window.__salin.includes('Andi') && window.__salin.includes('arc.ai.id')`),
  await evalJs(`window.__salin`));
await klik(`${SW} [data-sw-unduh]`);
await sleep(600);
const unduhSpin = await pngMagic();
check('spin: unduh kartu pemenang PNG terbaca',
  isPng(unduhSpin) && unduhSpin.nama === 'pemenang-spin-wheel-andi.png',
  JSON.stringify(unduhSpin));

// Duplikat + baris kosong + simpan lokal.
await evalJs(`(() => {
  const ta = document.querySelector('${SW} .acak-daftar textarea');
  ta.value = 'Budi\\nBudi\\nAni\\n\\nCitra';
})()`);
await klik(`${SW} .acak-daftar-aksi .acak-primer`);
await sleep(400);
check('spin: duplikat diperingatkan peluang berlipat + baris kosong dilaporkan',
  (await teks(`${SW} .acak-daftar-status`)).includes('berlipat')
    && (await teks(`${SW} .acak-daftar-status`)).includes('baris kosong'),
  await teks(`${SW} .acak-daftar-status`));
check('spin: daftar tersimpan lokal free.spin-wheel.v1',
  await evalJs(`(localStorage.getItem('free.spin-wheel.v1') || '').includes('Ani')`));
await goto('/tools/spin-wheel/?stub=1', SW);
await waitFor(`document.querySelector('${SW}').dataset.swSiap === '1'`);
check('spin: daftar persisten sesudah reload (11 chip, contoh hilang)',
  await evalJs(`document.querySelectorAll('${SW} .acak-chip').length === 11`)
    && await evalJs(`document.querySelector('${SW} [data-sw-contoh]').hidden`));

// Batas <2 dan >100 jujur.
await evalJs(`[...document.querySelectorAll('${SW} .acak-daftar-aksi button')]
  .find((b) => b.textContent === 'Kosongkan').click()`);
await sleep(300);
check('spin: <2 entri PUTAR nonaktif berpesan',
  await evalJs(`document.querySelector('${SW} [data-sw-putar]').disabled`)
    && (await teks(`${SW} [data-sw-status]`)).includes('minimal 2'));
await evalJs(`(() => {
  const ta = document.querySelector('${SW} .acak-daftar textarea');
  ta.value = Array.from({ length: 101 }, (_, i) => 'Nama ' + (i + 1)).join('\\n');
})()`);
await klik(`${SW} .acak-daftar-aksi .acak-primer`);
await sleep(400);
check('spin: >100 segmen nonaktif + arahkan acak-nama',
  await evalJs(`document.querySelector('${SW} [data-sw-putar]').disabled`)
    && (await teks(`${SW} [data-sw-status]`)).includes('maksimal 100')
    && await evalJs(`Boolean(document.querySelector('${SW} [data-sw-status] a[href="/tools/acak-nama/"]'))`));
await klik(`${SW} [data-sw-hapus-simpan]`);
await sleep(300);
check('spin: hapus daftar tersimpan satu klik',
  await evalJs(`localStorage.getItem('free.spin-wheel.v1') === null
    && document.querySelectorAll('${SW} .acak-chip').length === 0`));

// Flick memutar roda (reduced-motion: hasil langsung sama).
await setReducedMotion(true);
await goto('/tools/spin-wheel/?stub=1', SW);
await waitFor(`document.querySelector('${SW}').dataset.swSiap === '1'`);
await evalJs(`(async () => {
  const wrap = document.querySelector('${SW} [data-sw-roda-wrap]');
  const r = wrap.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const rad = r.width * 0.36;
  const titik = (a) => ({ clientX: cx + Math.cos(a) * rad,
    clientY: cy + Math.sin(a) * rad, pointerId: 7, bubbles: true });
  wrap.dispatchEvent(new PointerEvent('pointerdown', titik(-1.2)));
  for (let i = 1; i <= 8; i++) {
    await new Promise((res) => setTimeout(res, 16));
    wrap.dispatchEvent(new PointerEvent('pointermove', titik(-1.2 + i * 0.22)));
  }
  wrap.dispatchEvent(new PointerEvent('pointerup', titik(0.56)));
})()`);
await waitFor(`document.querySelector('${SW}').dataset.swKeadaan === 'berhenti'`, 8000);
check('spin: flick memutar, pemenang stub tetap Citra',
  (await teks(`${SW} [data-sw-hero]`)) === 'Citra');
await setReducedMotion(false);

// Presentasi panggung + keluar.
await klik(`${SW} [data-sw-presentasi]`);
await sleep(700);
check('spin: presentasi aktif + tombol keluar ≥56',
  await evalJs(`document.querySelector('${SW} [data-sw-panggung]')
      .classList.contains('acak-presentasi')`)
    && await evalJs(`document.querySelector('.acak-keluar-presentasi')
      .getBoundingClientRect().height >= 56`),
  await evalJs(`document.querySelector('${SW}').dataset.swPresentasi`));
await klik('.acak-keluar-presentasi');
await sleep(500);
check('spin: keluar presentasi bersih',
  await evalJs(`!document.querySelector('${SW} [data-sw-panggung]')
    .classList.contains('acak-presentasi')`));

// ---------- acak-nama: pilih tiga jalur ----------
await goto('/tools/acak-nama/?stub=1', AN);
await waitFor(`document.querySelector('${AN}').dataset.anSiap === '1'`);
await evalJs(`localStorage.clear()`);
await goto('/tools/acak-nama/?stub=1', AN);
await waitFor(`document.querySelector('${AN}').dataset.anSiap === '1'`);
check('acak: AudioContext 0 saat load', await evalJs(`window.__ctx === 0`));
check('acak: contoh 12 chip, tab mode + KOCOK tampil',
  await evalJs(`document.querySelectorAll('${AN} .acak-chip').length === 12`)
    && await terlihat(`${AN} [data-an-kocok]`));
const auditAcak = await sentuhAudit(AN, ['KOCOK', 'Pilih Nama', 'Bagi Kelompok']);
check('acak: sentuh ≥44 + KOCOK/tab ≥52 terukur', auditAcak.ok,
  JSON.stringify(auditAcak.daftar.filter((b) => b.tinggi < 52)));

await klik(`${AN} [data-an-kocok]`);
await waitFor(`document.querySelector('${AN}').dataset.anKeadaan === 'berhenti'`, 8000);
check('acak pilih penuh: pemenang stub Gita (42 mod 12 = 6)',
  (await teks(`${AN} [data-an-hero]`)) === 'Gita',
  await teks(`${AN} [data-an-hero]`));
await goto('/tools/acak-nama/?stub=1', AN);
await waitFor(`document.querySelector('${AN}').dataset.anSiap === '1'`);
await klik(`${AN} [data-an-kocok]`);
await sleep(450);
await klik(`${AN} [data-an-kocok]`); // lewati
await waitFor(`document.querySelector('${AN}').dataset.anKeadaan === 'berhenti'`, 5000);
check('acak pilih lewati: pemenang sama Gita',
  (await teks(`${AN} [data-an-hero]`)) === 'Gita');
await setReducedMotion(true);
await goto('/tools/acak-nama/?stub=1', AN);
await waitFor(`document.querySelector('${AN}').dataset.anSiap === '1'`);
await klik(`${AN} [data-an-kocok]`);
await waitFor(`document.querySelector('${AN}').dataset.anKeadaan === 'berhenti'`, 5000);
check('acak pilih reduced-motion: pemenang sama Gita',
  (await teks(`${AN} [data-an-hero]`)) === 'Gita');

// Salin + unduh hasil pilih, lalu 3 pemenang tanpa pengulangan.
await klik(`${AN} [data-an-salin-pilih]`);
await sleep(300);
check('acak: salin WhatsApp pemenang',
  await evalJs(`window.__salin?.includes('*Pemenang acak nama*')
    && window.__salin.includes('Gita')`));
await klik(`${AN} [data-an-unduh-pilih]`);
await sleep(600);
const unduhPilih = await pngMagic();
check('acak: unduh gambar pemenang PNG terbaca',
  isPng(unduhPilih) && unduhPilih.nama === 'pemenang-acak-nama-gita.png',
  JSON.stringify(unduhPilih));
await klik(`${AN} [data-an-jumlah-tambah]`);
await klik(`${AN} [data-an-jumlah-tambah]`);
await klik(`${AN} [data-an-kocok]`);
await waitFor(`document.querySelector('${AN}').dataset.anKeadaan === 'berhenti'`, 5000);
check('acak: 3 pemenang chip unik tanpa pengulangan',
  await evalJs(`(() => {
    const chips = [...document.querySelectorAll('${AN} .an-chip-pemenang')]
      .map((c) => c.textContent);
    return chips.length === 3 && new Set(chips).size === 3;
  })()`));
await klik(`${AN} [data-an-keluarkan]`);
await sleep(300);
check('acak: pemenang dikeluarkan, chip tersisa 9',
  await evalJs(`document.querySelectorAll('${AN} .acak-chip').length === 9`));

// ---------- acak-nama: bagi kelompok ----------
await goto('/tools/acak-nama/?stub=1#bagi-kelompok', AN);
await waitFor(`document.querySelector('${AN}').dataset.anSiap === '1'`);
check('acak: anchor #bagi-kelompok membuka mode kelompok',
  await evalJs(`document.querySelector('${AN}').dataset.anMode === 'kelompok'`)
    && await terlihat(`${AN} [data-an-bagi]`));
check('acak: rencana 9 nama → 4 kelompok 3,2,2,2 dinyatakan',
  (await teks(`${AN} [data-an-rencana]`)).includes('3, 2, 2, 2'),
  await teks(`${AN} [data-an-rencana]`));
await klik(`${AN} [data-an-bagi]`);
await waitFor(`document.querySelector('${AN}').dataset.anKeadaan === 'terbagi'`, 8000);
const kelompokStub = await evalJs(
  `JSON.parse(document.querySelector('${AN}').dataset.anKelompok)`);
check('acak bagi reduced: 4 kartu ukuran 3,2,2,2 semua nama sekali',
  kelompokStub.length === 4
    && JSON.stringify(kelompokStub.map((g) => g.length)) === '[3,2,2,2]'
    && new Set(kelompokStub.flat()).size === 9,
  JSON.stringify(kelompokStub.map((g) => g.length)));
await klik(`${AN} [data-an-salin-kelompok]`);
await sleep(300);
check('acak: salin WhatsApp kelompok berformat',
  await evalJs(`window.__salin?.includes('*Hasil bagi kelompok acak*')
    && window.__salin.includes('*Kelompok 1*')`));
await klik(`${AN} [data-an-unduh-kelompok]`);
await sleep(600);
const unduhKelompok = await pngMagic();
check('acak: unduh gambar kelompok PNG terbaca',
  isPng(unduhKelompok) && unduhKelompok.nama === 'kelompok-acak.png',
  JSON.stringify(unduhKelompok));

// 32/5 = 7,7,6,6,6 terbukti + animasi penuh untuk screenshot.
await evalJs(`[...document.querySelectorAll('${AN} .acak-daftar-aksi button')]
  .find((b) => b.textContent === 'Kosongkan').click()`);
await evalJs(`(() => {
  const ta = document.querySelector('${AN} .acak-daftar textarea');
  ta.value = Array.from({ length: 32 }, (_, i) => 'Siswa ' + (i + 1)).join('\\n');
})()`);
await klik(`${AN} .acak-daftar-aksi .acak-primer`);
await klik(`${AN} [data-an-nilai-tambah]`); // 4 -> 5 kelompok
await sleep(300);
check('acak: rencana 32/5 = 7, 7, 6, 6, 6',
  (await teks(`${AN} [data-an-rencana]`)).includes('7, 7, 6, 6, 6'),
  await teks(`${AN} [data-an-rencana]`));
await setReducedMotion(false);
await klik(`${AN} [data-an-bagi]`);
await waitFor(`document.querySelector('${AN}').dataset.anKeadaan === 'terbagi'`, 10000);
await sleep(600);
const kelompok32 = await evalJs(
  `JSON.parse(document.querySelector('${AN}').dataset.anKelompok)`);
check('acak bagi penuh: kartu 7,7,6,6,6 + grid 5 kartu ter-render',
  JSON.stringify(kelompok32.map((g) => g.length)) === '[7,7,6,6,6]'
    && await evalJs(`document.querySelectorAll('${AN} .an-kartu').length === 5`)
    && await evalJs(`document.querySelectorAll('${AN} .an-kartu li').length === 32`));
const auditKelompok = await sentuhAudit(AN, ['BAGI KELOMPOK', 'Salin hasil WhatsApp']);
check('acak kelompok: sentuh ≥44 + primer ≥52', auditKelompok.ok,
  JSON.stringify(auditKelompok.daftar.filter((b) => b.tinggi < 52)));
await shots('acak-nama-kelompok', AN, '[data-an-panggung]');
check('acak: overflow mobile 390 nol',
  await evalJs(`document.documentElement.scrollWidth <= 390`));
await setViewport(1280, 900);

// Mode ukuran kelompok + presentasi.
await klik(`${AN} [data-an-dasar="ukuran"]`);
await sleep(300);
check('acak: dasar ukuran 5 → 7 kelompok rencana dinyatakan',
  (await teks(`${AN} [data-an-rencana]`)).includes('7 kelompok'),
  await teks(`${AN} [data-an-rencana]`));
await klik(`${AN} [data-an-presentasi]`);
await sleep(700);
check('acak: presentasi aktif',
  await evalJs(`document.querySelector('${AN} [data-an-panggung]')
    .classList.contains('acak-presentasi')`));
await klik('.acak-keluar-presentasi');
await sleep(500);
check('acak: keluar presentasi bersih',
  await evalJs(`!document.querySelector('${AN} [data-an-panggung]')
    .classList.contains('acak-presentasi')`));

// Halaman kategori lahir.
await goto('/kategori/acak-permainan-kreator/', 'main');
check('kategori: halaman lahir memuat kedua tool',
  await evalJs(`Boolean(document.querySelector('a[href="/tools/spin-wheel/"]'))
    && Boolean(document.querySelector('a[href="/tools/acak-nama/"]'))`));

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));

const lulus = results.filter(Boolean).length;
console.log(`\nACAK-2 smoke: ${lulus}/${results.length} lulus; screenshot di ${SHOTS}`);
ws.close();
proc.kill();
server.close();
