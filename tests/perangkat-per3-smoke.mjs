// Smoke CDP Sprint PER-3: typing-test spec §2.8 — simulasi
// mengetik campuran benar/salah lewat beforeinput, WPM/akurasi
// hidup, hasil sesudah durasi 15 dtk (WPM/konsistensi/heatmap/
// riwayat otomatis/terbaik pribadi), mode tanda baca & angka,
// sumber keyboard layar + pengingat autocorrect, viewport
// visual menyusut (stub U6), Esc ulang, salin/unduh kartu PNG,
// 0 console error, 0 request eksternal, sentuh >=44/primer
// >=52 terukur rendered, overflow 390, screenshot desktop +
// mobile keadaan terisi/hasil/kartu ke
// ~/workspace/design-screenshots/perangkat-3/.
// Keyboard layar + viewport HP nyata UNVERIFIED headless (U6).
// Sesudah build: node tests/perangkat-per3-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/perangkat-3');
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
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu',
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
    await sleep(250);
  }
  throw new Error('timeout: ' + label);
}
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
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
  await sleep(900);
}
async function shots(name, gulir = '.tt-panggung-panel') {
  await setViewport(390, 844);
  await evalJs(
    `document.querySelector('${TT} ${gulir}').scrollIntoView()`);
  await sleep(500);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(gulir === '.tt-panggung-panel'
    ? `window.scrollTo(0,0)`
    : `document.querySelector('${TT} ${gulir}').scrollIntoView()`);
  await sleep(500);

  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}

const TT = '[data-file-tool="typing-test"]';
const teks = (sel) => evalJs(
  `document.querySelector('${TT} ${sel}')?.textContent?.trim()`);
// Ketik teks lewat beforeinput seperti keyboard asli (fisik/layar).
const ketik = (str) => evalJs(`(() => {
  const inp = document.querySelector('${TT} [data-tt-input]');
  inp.focus();
  for (const ch of ${JSON.stringify(str)}) {
    inp.dispatchEvent(new InputEvent('beforeinput',
      { inputType: 'insertText', data: ch, bubbles: true, cancelable: true }));
  }
})()`);
const kataTarget = (n) => evalJs(`[...document.querySelectorAll(
  '${TT} .tt-kata')].slice(0, ${n}).map(e => e.textContent)`);

await setViewport(390, 844);
await goto('/tools/typing-test/', TT);
await evalJs(`localStorage.removeItem('free.typing-test.history.v1')`);
await goto('/tools/typing-test/', TT);

const awal = await evalJs(`(() => { const r = document.querySelector('${TT}');
  const chip = r.querySelector('[data-tt-durasi]').getBoundingClientRect();
  const ulang = r.querySelector('[data-tt-ulang]').getBoundingClientRect();
  const primer = r.querySelector('[data-tt-unduh]').getBoundingClientRect();
  const inp = r.querySelector('[data-tt-input]');
  const aliran = r.querySelector('[data-tt-aliran]');
  const kartu = r.querySelector('[data-tt-kartu]');
  return {
    banner: r.querySelector('.tt-banner').textContent.includes('tidak sebanding'),
    durasiChips: r.querySelectorAll('[data-tt-durasi]').length,
    modeChips: r.querySelectorAll('[data-tt-mode]').length,
    kata: r.querySelectorAll('.tt-kata').length,
    chipH: Math.round(chip.height), ulangH: Math.round(ulang.height),
    primerH: Math.round(primer.height),
    autocorrect: inp.getAttribute('autocorrect'),
    autocapitalize: inp.getAttribute('autocapitalize'),
    spellcheck: inp.getAttribute('spellcheck'),
    aliranH: Math.round(aliran.getBoundingClientRect().height),
    kartuW: kartu.width, kartuH: kartu.height,
    faq: document.querySelectorAll('.faq-item').length,
    linkKb: !!r.querySelector('a[href="/tools/tes-keyboard/"]'),
    overflow: document.documentElement.scrollWidth - 390,
  }; })()`);
check('awal: banner tak sebanding, chip 4 durasi/3 mode, FAQ 5, tautan keyboard',
  awal.banner && awal.durasiChips === 4 && awal.modeChips === 3
  && awal.faq === 5 && awal.linkKb, JSON.stringify(awal));
check('sentuh terukur: chip >=44, ulang/primer >=52',
  awal.chipH >= 44 && awal.ulangH >= 52 && awal.primerH >= 52,
  `chip ${awal.chipH} ulang ${awal.ulangH} primer ${awal.primerH}`);
check('autocorrect/autocapitalize/spellcheck mati di atribut input',
  awal.autocorrect === 'off' && awal.autocapitalize === 'none'
  && awal.spellcheck === 'false');
check('aliran mobile dua baris, kartu 1200x630, overflow 390 nol',
  awal.aliranH > 60 && awal.aliranH < 110 && awal.kartuW === 1200
  && awal.kartuH === 630 && awal.overflow <= 0,
  `aliranH ${awal.aliranH} overflow ${awal.overflow}`);

// --- Durasi 15 dtk, ketik campuran benar/salah
await evalJs(`document.querySelector('${TT} [data-tt-durasi="15"]').click()`);
await sleep(350);
const kata = await kataTarget(14);
check('target kata umum huruf kecil dari dataset',
  kata.every((k) => /^[a-z]+$/.test(k)), kata.slice(0, 6).join(' '));
// 8 kata benar, 1 kata salah huruf pertama, lanjut 3 kata benar.
await ketik(kata.slice(0, 8).join(' ') + ' ');
await sleep(1200);
await ketik('x' + kata[8].slice(1) + ' ');
await ketik(kata.slice(9, 12).join(' ') + ' ');
await sleep(600);
const hidup = await evalJs(`(() => { const r = document.querySelector('${TT}');
  return {
    wpm: Number(r.querySelector('[data-tt-wpm]').textContent),
    akurasi: r.querySelector('[data-tt-akurasi]').textContent,
    sisa: r.querySelector('[data-tt-sisa]').textContent,
    benar: r.querySelectorAll('.tt-huruf.is-benar').length,
    salah: r.querySelectorAll('.tt-huruf.is-salah').length,
    aktif: r.querySelectorAll('.tt-kata.is-aktif').length,
    kataSalah: r.querySelectorAll('.tt-kata.is-salah').length,
  }; })()`);
check('hidup: WPM bergerak, akurasi <100, huruf benar/salah berwarna, kata aktif',
  hidup.wpm > 0 && hidup.akurasi !== '100%' && hidup.benar > 30
  && hidup.salah >= 1 && hidup.aktif === 1 && hidup.kataSalah === 1,
  JSON.stringify(hidup));
await shots('typing-test-terisi', '.tt-panggung-panel');

// --- Tunggu selesai (15 dtk sejak ketikan pertama)
await waitFor(
  `!document.querySelector('${TT} [data-tt-hasil]').hidden`, 20000, 'hasil');
await sleep(1000); // animasi hitung naik
const hasil = await evalJs(`(() => { const r = document.querySelector('${TT}');
  return {
    wpm: Number(r.querySelector('[data-tt-hasil-wpm]').textContent),
    akurasi: r.querySelector('[data-tt-hasil-akurasi]').textContent,
    konsistensi: r.querySelector('[data-tt-hasil-konsistensi]').textContent,
    kataBenar: r.querySelector('[data-tt-hasil-kata-benar]').textContent,
    kataSalah: r.querySelector('[data-tt-hasil-kata-salah]').textContent,
    kelas: r.querySelector('[data-tt-hasil-kelas]').textContent,
    heat: r.querySelectorAll('.tt-heat-tombol').length,
    heatPanas: r.querySelectorAll('.tt-heat-tombol[data-heat="4"]').length,
    heatTeks: r.querySelector('[data-tt-heatmap-teks]').textContent,
    riwayat: r.querySelectorAll('[data-tt-riwayat] li').length,
    riwayatTeks: r.querySelector('[data-tt-riwayat]').textContent,
    storage: localStorage.getItem('free.typing-test.history.v1'),
    terbaik: r.querySelector('[data-tt-terbaik]').textContent,
  }; })()`);
check('hasil: WPM/akurasi/konsistensi/kata benar-salah tampil',
  hasil.wpm > 0 && /%$/.test(hasil.akurasi) && /%$/.test(hasil.konsistensi)
  && hasil.kataBenar === '11' && hasil.kataSalah === '1',
  JSON.stringify(hasil));
check('heatmap keyboard mini 26 tombol, huruf salah terpanas',
  hasil.heat === 26 && hasil.heatPanas >= 1
  && hasil.heatTeks.includes('Paling sering meleset'), hasil.heatTeks);
check('riwayat otomatis tersimpan terpisah kelas + terbaik pribadi',
  hasil.riwayat === 1 && hasil.storage.includes('Kata umum · 15 detik')
  && hasil.terbaik.includes('WPM'), hasil.riwayatTeks.slice(0, 90));
await shots('typing-test-hasil', '[data-tt-hasil]');
await shots('typing-test-kartu', '[data-tt-kartu]');

// --- Salin + unduh kartu
await send('Browser.grantPermissions',
  { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }).catch(() => {});
await evalJs(`document.querySelector('${TT} [data-tt-salin]').click()`);
await sleep(400);
check('salin ringkasan berstatus jujur',
  /disalin|gagal/.test(await teks('[data-tt-live]')), await teks('[data-tt-live]'));
await evalJs(`document.querySelector('${TT} [data-tt-unduh]').click()`);
await sleep(500);
check('unduh kartu PNG berstatus',
  /diunduh|gagal/.test(await teks('[data-tt-live]')), await teks('[data-tt-live]'));

// --- Mode tanda baca & angka
await evalJs(`document.querySelector('${TT} [data-tt-mode="tanda-baca"]').click()`);
await sleep(350);
const kataTb = await kataTarget(40);
check('mode tanda baca: huruf besar + tanda dari dataset sama',
  /^[A-Z]/.test(kataTb[0]) && kataTb.some((k) => /[.,?!"]/.test(k)),
  kataTb.slice(0, 8).join(' '));
await evalJs(`document.querySelector('${TT} [data-tt-mode="angka"]').click()`);
await sleep(350);
const kataAngka = await kataTarget(40);
check('mode angka: kelompok digit ribuan/desimal Indonesia',
  kataAngka.every((k) => /^[0-9][0-9.,]*$/.test(k))
  && kataAngka.some((k) => /[.,]/.test(k)), kataAngka.slice(0, 8).join(' '));

// --- Sumber keyboard layar: label + pengingat autocorrect
await evalJs(`document.querySelector('${TT} [data-tt-mode="umum"]').click()`);
await evalJs(`document.querySelector('${TT} [data-tt-sumber="sentuh"]').click()`);
await sleep(350);
const sentuh = await evalJs(`(() => { const r = document.querySelector('${TT}');
  return {
    pengingat: !r.querySelector('[data-tt-autocorrect]').hidden,
    instruksi: r.querySelector('[data-tt-instruksi]').textContent,
    terbaik: r.querySelector('[data-tt-terbaik]').textContent,
  }; })()`);
check('sumber layar: pengingat autocorrect + terbaik kelas terpisah kosong',
  sentuh.pengingat && sentuh.instruksi.includes('keyboard layar')
  && sentuh.terbaik === '—', JSON.stringify(sentuh));

// --- Viewport visual menyusut (stub U6): panggung menempel,
// banner/chip sembunyi agar WPM hidup tak tertutup keyboard.
const vv = await evalJs(`(async () => {
  const r = document.querySelector('${TT}');
  const inp = r.querySelector('[data-tt-input]');
  inp.focus();
  Object.defineProperty(window.visualViewport, 'height',
    { value: 380, configurable: true });
  window.visualViewport.dispatchEvent(new Event('resize'));
  await new Promise((res) => setTimeout(res, 300));
  const terbuka = r.classList.contains('kb-terbuka');
  const bannerTampil = getComputedStyle(r.querySelector('.tt-banner')).display;
  const wpmTampil = r.querySelector('[data-tt-wpm]').getBoundingClientRect().top;
  Object.defineProperty(window.visualViewport, 'height',
    { value: window.innerHeight, configurable: true });
  window.visualViewport.dispatchEvent(new Event('resize'));
  await new Promise((res) => setTimeout(res, 300));
  return { terbuka, bannerTampil, wpmTop: Math.round(wpmTampil),
    tertutupLagi: !r.classList.contains('kb-terbuka') };
})()`);
check('keyboard layar terbuka: mode kompak, WPM hidup di atas, pulih lagi',
  vv.terbuka && vv.bannerTampil === 'none' && vv.wpmTop < 380
  && vv.tertutupLagi, JSON.stringify(vv));

// --- Esc ulang + hapus riwayat
const kataSebelum = (await kataTarget(3)).join(' ');
await evalJs(`document.querySelector('${TT} [data-tt-input]').focus();
  document.querySelector('${TT} [data-tt-input]').dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
await sleep(350);
const sesudahEsc = await evalJs(`(() => { const r = document.querySelector('${TT}');
  return { wpm: r.querySelector('[data-tt-wpm]').textContent,
    hasilHidden: r.querySelector('[data-tt-hasil]').hidden }; })()`);
check('Esc mengulang sesi (WPM 0, hasil sembunyi)',
  sesudahEsc.wpm === '0' && sesudahEsc.hasilHidden,
  `${kataSebelum} -> ${JSON.stringify(sesudahEsc)}`);
await evalJs(`document.querySelector('${TT} [data-tt-hapus-riwayat]').click()`);
await sleep(300);
const hapus = await evalJs(`(() => ({
  item: document.querySelectorAll('${TT} [data-tt-riwayat] li').length,
  storage: localStorage.getItem('free.typing-test.history.v1') }))()`);
check('hapus riwayat dari UI', hapus.item === 0 && hapus.storage === null);

// --- Halaman kategori: dua kartu
await goto('/kategori/tes-perangkat-ketik/', 'main');
const kat = await evalJs(`(() => ({
  typing: document.querySelectorAll('a[href="/tools/typing-test/"]').length,
  keyboard: document.querySelectorAll('a[href="/tools/tes-keyboard/"]').length,
  overflow: document.documentElement.scrollWidth - 390 }))()`);
check('kategori menaut typing-test + tes-keyboard, overflow nol',
  kat.typing >= 1 && kat.keyboard >= 1 && kat.overflow <= 0,
  JSON.stringify(kat));

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
console.log(`\nPER-3 smoke: ${results.filter(Boolean).length}/${results.length} lulus; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
