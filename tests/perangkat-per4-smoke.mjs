// Smoke CDP Sprint PER-4: tes-reaksi spec §2.7 + tes-mouse
// spec §2.2 — simulasi ketuk/klik arena (terlalu cepat,
// tunggu hijau, 5 percobaan selesai, riwayat per mode),
// arena CPS durasi 1 dtk sentuh + mouse, panel tombol/roda/
// dugaan double-click, polling gerak mouse CDP, salin/unduh
// kartu PNG, 0 console error, 0 request eksternal, sentuh
// >=44/primer >=52 terukur rendered, overflow 390, screenshot
// desktop + mobile keadaan terisi/hasil/panel/polling ke
// ~/workspace/design-screenshots/perangkat-4/.
// Mouse/sentuh fisik + polling USB nyata UNVERIFIED headless
// (U2/U4); estimasi polling di sini dari event CDP.
// Sesudah build: node tests/perangkat-per4-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/perangkat-4');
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
async function shots(name, rootSel, gulirSel) {
  await setViewport(390, 844);
  await evalJs(
    `document.querySelector('${rootSel} ${gulirSel}').scrollIntoView()`);
  await sleep(500);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(gulirSel.includes('arena')
    ? `window.scrollTo(0,0)`
    : `document.querySelector('${rootSel} ${gulirSel}').scrollIntoView()`);
  await sleep(500);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}

const RK = '[data-file-tool="tes-reaksi"]';
const TM = '[data-file-tool="tes-mouse"]';
// Ketuk/klik arena lewat PointerEvent seperti input asli.
const tekanArena = (rootSel, arenaSel, pointerType) => evalJs(`(() => {
  const a = document.querySelector('${rootSel} ${arenaSel}');
  const r = a.getBoundingClientRect();
  a.dispatchEvent(new PointerEvent('pointerdown', {
    pointerType: '${pointerType}', button: 0, bubbles: true,
    clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
})()`);
const kelasArena = () => evalJs(
  `document.querySelector('${RK} [data-rk-arena]').className`);

// ================= TES-REAKSI (mobile, mode sentuh) =================
await setViewport(390, 844);
await goto('/tools/tes-reaksi/', RK);
await evalJs(`localStorage.removeItem('free.tes-reaksi.history.v1')`);
await goto('/tools/tes-reaksi/', RK);

const rkAwal = await evalJs(`(() => { const r = document.querySelector('${RK}');
  const chip = r.querySelector('[data-rk-mode]').getBoundingClientRect();
  const baru = r.querySelector('[data-rk-baru]').getBoundingClientRect();
  const primer = r.querySelector('[data-rk-unduh]').getBoundingClientRect();
  const arena = r.querySelector('[data-rk-arena]').getBoundingClientRect();
  const kartu = r.querySelector('[data-rk-kartu]');
  return {
    banner: r.querySelector('.rk-banner').textContent.includes('dipisah'),
    chips: r.querySelectorAll('[data-rk-mode]').length,
    modeAktif: r.querySelector('[data-rk-mode][aria-pressed="true"]').dataset.rkMode,
    judul: r.querySelector('[data-rk-arena-judul]').textContent,
    chipH: Math.round(chip.height), baruH: Math.round(baru.height),
    primerH: Math.round(primer.height), arenaH: Math.round(arena.height),
    kartuW: kartu.width, kartuH: kartu.height,
    faq: document.querySelectorAll('.faq-item').length,
    linkMouse: !!r.querySelector('a[href="/tools/tes-mouse/"]'),
    overflow: document.documentElement.scrollWidth - 390,
  }; })()`);
check('reaksi awal: banner mode terpisah, 3 chip, FAQ 5, tautan mouse',
  rkAwal.banner && rkAwal.chips === 3 && rkAwal.faq === 5 && rkAwal.linkMouse,
  JSON.stringify(rkAwal));
check('reaksi sentuh terukur: chip >=44, sesi baru/primer >=52, arena besar',
  rkAwal.chipH >= 44 && rkAwal.baruH >= 52 && rkAwal.primerH >= 52
  && rkAwal.arenaH >= 400,
  `chip ${rkAwal.chipH} baru ${rkAwal.baruH} primer ${rkAwal.primerH} arena ${rkAwal.arenaH}`);
check('reaksi kartu 1200x630, overflow 390 nol',
  rkAwal.kartuW === 1200 && rkAwal.kartuH === 630 && rkAwal.overflow <= 0,
  `overflow ${rkAwal.overflow}`);

// Mode sentuh eksplisit (probe mobile mungkin sudah sentuh).
await evalJs(`document.querySelector('${RK} [data-rk-mode="sentuh"]').click()`);
await sleep(300);

// Terlalu cepat: mulai -> merah -> ketuk dini = keadaan terdesain.
await evalJs(`document.querySelector('${RK} [data-rk-arena]').scrollIntoView()`);
await sleep(400);
await tekanArena(RK, '[data-rk-arena]', 'touch');
await sleep(150);
check('reaksi tunggu: arena merah menunggu hijau',
  (await kelasArena()).includes('is-tunggu'), await kelasArena());
// Screenshot arena merah harus cepat (jeda min. 1 dtk): tangkap
// mobile apa adanya, lalu ulangi di desktop sesudah terlalu-cepat.
{
  const cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, 'tes-reaksi-tunggu-mobile.png'),
    Buffer.from(cap.result.data, 'base64'));
}
await tekanArena(RK, '[data-rk-arena]', 'touch');
await sleep(300);
const cepat = await evalJs(`(() => { const r = document.querySelector('${RK}');
  return { kelas: r.querySelector('[data-rk-arena]').className,
    judul: r.querySelector('[data-rk-arena-judul]').textContent,
    progres: r.querySelector('[data-rk-progres]').textContent }; })()`);
check('reaksi terlalu cepat terdesain, percobaan tidak dihitung',
  cepat.kelas.includes('is-cepat') && cepat.judul.includes('Terlalu cepat')
  && cepat.progres === '0/5', JSON.stringify(cepat));

// Selesaikan 5 percobaan: mulai, tunggu hijau, ketuk.
for (let i = 1; i <= 5; i++) {
  await tekanArena(RK, '[data-rk-arena]', 'touch');
  await waitFor(
    `document.querySelector('${RK} [data-rk-arena]').classList.contains('is-hijau')`,
    6000, `hijau percobaan ${i}`);
  await sleep(180 + i * 40); // waktu reaksi simulasi
  await tekanArena(RK, '[data-rk-arena]', 'touch');
  await sleep(800); // animasi ms
  const progres = await evalJs(
    `document.querySelector('${RK} [data-rk-progres]').textContent`);
  check(`reaksi percobaan ${i}/5 tercatat`, progres === `${i}/5`, progres);
  if (i === 2) await shots('tes-reaksi-percobaan', RK, '[data-rk-arena]');
}
const rkHasil = await evalJs(`(() => { const r = document.querySelector('${RK}');
  return {
    hasilTampil: !r.querySelector('[data-rk-hasil]').hidden,
    rata: Number(r.querySelector('[data-rk-hasil-rata]').textContent),
    terbaik: r.querySelector('[data-rk-hasil-terbaik]').textContent,
    mode: r.querySelector('[data-rk-hasil-mode]').textContent,
    batang: r.querySelectorAll('.rk-batang-satu').length,
    riwayat: r.querySelectorAll('[data-rk-riwayat] li').length,
    storage: localStorage.getItem('free.tes-reaksi.history.v1'),
    terbaikPribadi: r.querySelector('[data-rk-terbaik-pribadi]').textContent,
  }; })()`);
check('reaksi hasil sesi: rata-rata 5 + terbaik + batang 5 tampil',
  rkHasil.hasilTampil && rkHasil.rata > 100 && rkHasil.rata < 1500
  && /ms$/.test(rkHasil.terbaik) && rkHasil.batang === 5,
  JSON.stringify(rkHasil));
check('reaksi riwayat per mode tersimpan + terbaik pribadi',
  rkHasil.riwayat === 1 && rkHasil.storage.includes('Mode ketuk sentuh')
  && /ms$/.test(rkHasil.terbaikPribadi), rkHasil.storage);
await shots('tes-reaksi-hasil', RK, '[data-rk-hasil]');
await shots('tes-reaksi-kartu', RK, '[data-rk-kartu]');

// Mode spasi: mulai + hijau lewat spasi.
await evalJs(`document.querySelector('${RK} [data-rk-mode="spasi"]').click()`);
await sleep(300);
await evalJs(`const a = document.querySelector('${RK} [data-rk-arena]');
  a.focus();
  a.dispatchEvent(new KeyboardEvent('keydown',
    { code: 'Space', bubbles: true }))`);
await sleep(250);
const spasiTunggu = await kelasArena();
await waitFor(
  `document.querySelector('${RK} [data-rk-arena]').classList.contains('is-hijau')`,
  6000, 'hijau spasi');
await evalJs(`document.querySelector('${RK} [data-rk-arena]')
  .dispatchEvent(new KeyboardEvent('keydown',
    { code: 'Space', bubbles: true }))`);
await sleep(800);
const spasiProgres = await evalJs(
  `document.querySelector('${RK} [data-rk-progres]').textContent`);
check('reaksi mode spasi: tunggu + catat percobaan',
  spasiTunggu.includes('is-tunggu') && spasiProgres === '1/5',
  `${spasiTunggu} ${spasiProgres}`);

// Salin + unduh kartu reaksi.
await send('Browser.grantPermissions',
  { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }).catch(() => {});
await evalJs(`document.querySelector('${RK} [data-rk-salin]').click()`);
await sleep(400);
check('reaksi salin ringkasan berstatus jujur',
  /disalin|gagal/.test(await evalJs(
    `document.querySelector('${RK} [data-rk-live]').textContent`)));
await evalJs(`document.querySelector('${RK} [data-rk-unduh]').click()`);
await waitFor(`/diunduh|gagal/.test(document.querySelector(
  '${RK} [data-rk-live]').textContent)`, 10000, 'unduh kartu reaksi');
check('reaksi unduh kartu PNG berstatus', true,
  await evalJs(`document.querySelector('${RK} [data-rk-live]').textContent`));

// ================= TES-MOUSE (mobile, mode sentuh) =================
await goto('/tools/tes-mouse/', TM);
await evalJs(`localStorage.removeItem('free.tes-mouse.history.v1')`);
await goto('/tools/tes-mouse/', TM);

const tmAwal = await evalJs(`(() => { const r = document.querySelector('${TM}');
  const chip = r.querySelector('[data-tm-durasi]').getBoundingClientRect();
  const ulang = r.querySelector('[data-tm-ulang]').getBoundingClientRect();
  const primer = r.querySelector('[data-tm-unduh]').getBoundingClientRect();
  const arena = r.querySelector('[data-tm-arena]').getBoundingClientRect();
  const kartu = r.querySelector('[data-tm-kartu]');
  return {
    banner: r.querySelector('.tm-banner').textContent.includes('Desktop-first'),
    durasiChips: r.querySelectorAll('[data-tm-durasi]').length,
    sumberAktif: r.querySelector('[data-tm-sumber][aria-pressed="true"]').dataset.tmSumber,
    pollingSembunyi: r.querySelector('[data-tm-polling-isi]').hidden,
    pollingJelas: !r.querySelector('[data-tm-polling-sentuh]').hidden,
    chipH: Math.round(chip.height), ulangH: Math.round(ulang.height),
    primerH: Math.round(primer.height), arenaH: Math.round(arena.height),
    kartuW: kartu.width, kartuH: kartu.height,
    faq: document.querySelectorAll('.faq-item').length,
    linkReaksi: !!r.querySelector('a[href="/tools/tes-reaksi/"]'),
    overflow: document.documentElement.scrollWidth - 390,
  }; })()`);
check('mouse awal: banner desktop-first, chip 5 durasi, FAQ 5, tautan reaksi',
  tmAwal.banner && tmAwal.durasiChips === 5 && tmAwal.faq === 5
  && tmAwal.linkReaksi, JSON.stringify(tmAwal));
check('mouse sentuh terukur: chip >=44, ulang/primer >=52, arena besar',
  tmAwal.chipH >= 44 && tmAwal.ulangH >= 52 && tmAwal.primerH >= 52
  && tmAwal.arenaH >= 380,
  `chip ${tmAwal.chipH} ulang ${tmAwal.ulangH} primer ${tmAwal.primerH} arena ${tmAwal.arenaH}`);
check('mouse kartu 1200x630, overflow 390 nol',
  tmAwal.kartuW === 1200 && tmAwal.kartuH === 630 && tmAwal.overflow <= 0,
  `overflow ${tmAwal.overflow}`);

// Sumber sentuh eksplisit: polling disembunyikan berpenjelasan.
await evalJs(`document.querySelector('${TM} [data-tm-sumber="sentuh"]').click()`);
await sleep(300);
const sentuhPolling = await evalJs(`(() => { const r = document.querySelector('${TM}');
  return { isiHidden: r.querySelector('[data-tm-polling-isi]').hidden,
    jelasTampil: !r.querySelector('[data-tm-polling-sentuh]').hidden,
    instruksi: r.querySelector('[data-tm-instruksi]').textContent }; })()`);
check('mouse mode sentuh: polling disembunyikan berpenjelasan, label tak sebanding',
  sentuhPolling.isiHidden && sentuhPolling.jelasTampil
  && sentuhPolling.instruksi.includes('tidak sebanding'),
  JSON.stringify(sentuhPolling));

// Arena CPS sentuh durasi 1 dtk: 9 ketuk cepat.
await evalJs(`document.querySelector('${TM} [data-tm-durasi="1"]').click()`);
await sleep(300);
for (let i = 0; i < 9; i++) {
  await tekanArena(TM, '[data-tm-arena]', 'touch');
  await sleep(55);
}
await shots('tes-mouse-arena', TM, '[data-tm-arena]');
await waitFor(`!document.querySelector('${TM} [data-tm-hasil]').hidden`,
  5000, 'hasil CPS sentuh');
await sleep(1000);
const tmHasil = await evalJs(`(() => { const r = document.querySelector('${TM}');
  return {
    cps: r.querySelector('[data-tm-hasil-cps]').textContent,
    klik: r.querySelector('[data-tm-hasil-klik]').textContent,
    kelas: r.querySelector('[data-tm-hasil-kelas]').textContent,
    peringkat: r.querySelector('[data-tm-hasil-peringkat]').textContent,
    riwayat: r.querySelectorAll('[data-tm-riwayat] li').length,
    storage: localStorage.getItem('free.tes-mouse.history.v1'),
  }; })()`);
check('mouse hasil CPS sentuh 1 dtk: klik terhitung + peringkat kasar',
  tmHasil.klik === '9' && tmHasil.cps === '9,0'
  && tmHasil.kelas.includes('sentuh') && tmHasil.peringkat.length > 3,
  JSON.stringify(tmHasil));
check('mouse riwayat per durasi+sumber tersimpan',
  tmHasil.riwayat === 1 && tmHasil.storage.includes('1 detik · sentuh'),
  tmHasil.storage);
await shots('tes-mouse-hasil', TM, '[data-tm-hasil]');

// ================= TES-MOUSE (desktop, mouse fisik simulasi) =================
await setViewport(1280, 900);
await goto('/tools/tes-mouse/', TM);
await evalJs(`document.querySelector('${TM} [data-tm-sumber="mouse"]').click()`);
await evalJs(`document.querySelector('${TM} [data-tm-durasi="1"]').click()`);
await sleep(300);
for (let i = 0; i < 7; i++) {
  await tekanArena(TM, '[data-tm-arena]', 'mouse');
  await sleep(70);
}
await waitFor(`!document.querySelector('${TM} [data-tm-hasil]').hidden`,
  5000, 'hasil CPS mouse');
await sleep(1000);
const tmMouse = await evalJs(`(() => { const r = document.querySelector('${TM}');
  return { cps: r.querySelector('[data-tm-hasil-cps]').textContent,
    klik: r.querySelector('[data-tm-hasil-klik]').textContent,
    pollingTampil: !r.querySelector('[data-tm-polling-isi]').hidden,
    metode: r.querySelector('[data-tm-polling-metode]').textContent }; })()`);
check('mouse hasil CPS mouse 1 dtk + polling tampil berlabel metode',
  tmMouse.klik === '7' && tmMouse.cps === '7,0' && tmMouse.pollingTampil
  && tmMouse.metode.includes('getCoalescedEvents'),
  JSON.stringify(tmMouse));

// Klik kanan arena: tidak dihitung + menu konteks dicegah di arena.
const kanan = await evalJs(`(() => { const r = document.querySelector('${TM}');
  const arena = r.querySelector('[data-tm-arena]');
  r.querySelector('[data-tm-ulang]').click();
  const rect = arena.getBoundingClientRect();
  arena.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse',
    button: 2, bubbles: true, clientX: rect.left + 60, clientY: rect.top + 60 }));
  const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
  arena.dispatchEvent(ev);
  return { hitung: r.querySelector('[data-tm-hitung]').textContent,
    dicegah: ev.defaultPrevented }; })()`);
check('mouse klik kanan arena tidak dihitung, konteks dicegah hanya di arena',
  kanan.hitung === '0' && kanan.dicegah, JSON.stringify(kanan));

// Panel tombol: semua tombol + roda + dugaan double-click.
const panelTekan = (button) => evalJs(`(() => {
  const p = document.querySelector('${TM} [data-tm-panel]');
  const r = p.getBoundingClientRect();
  p.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse',
    button: ${button}, bubbles: true,
    clientX: r.left + 80, clientY: r.top + 80 })); })()`);
for (const b of [2, 1, 3, 4]) { await panelTekan(b); await sleep(90); }
await panelTekan(0);
await sleep(12); // dua klik kiri <25 ms = dugaan double-click
await panelTekan(0);
await evalJs(`(() => { const p = document.querySelector('${TM} [data-tm-panel]');
  for (let i = 0; i < 3; i++) p.dispatchEvent(new WheelEvent('wheel',
    { deltaY: -100, bubbles: true, cancelable: true }));
  for (let i = 0; i < 2; i++) p.dispatchEvent(new WheelEvent('wheel',
    { deltaY: 100, bubbles: true, cancelable: true })); })()`);
await sleep(400);
const panel = await evalJs(`(() => { const r = document.querySelector('${TM}');
  const h = (b) => r.querySelector('[data-tm-hitungan="' + b + '"]').textContent;
  return { kiri: h(0), tengah: h(1), kanan: h(2), samping4: h(3),
    samping5: h(4),
    rodaAtas: r.querySelector('[data-tm-roda-atas]').textContent,
    rodaBawah: r.querySelector('[data-tm-roda-bawah]').textContent,
    doubleJumlah: r.querySelector('[data-tm-double-jumlah]').textContent,
    doubleList: r.querySelector('[data-tm-double-list]').textContent }; })()`);
check('panel tombol: kiri/kanan/tengah/samping 4/5 terhitung',
  panel.kiri === '2' && panel.kanan === '1' && panel.tengah === '1'
  && panel.samping4 === '1' && panel.samping5 === '1',
  JSON.stringify(panel));
check('panel roda gulir: notch atas/bawah terhitung',
  panel.rodaAtas === '3 notch' && panel.rodaBawah === '2 notch',
  JSON.stringify(panel));
check('dugaan double-click <25 ms terdaftar berlabel dugaan',
  panel.doubleJumlah !== '0 kejadian'
  && panel.doubleList.includes('Dugaan double-click'),
  panel.doubleList.slice(0, 140));
await shots('tes-mouse-panel', TM, '[data-tm-panel]');

// Polling: gerak mouse CDP melingkar cepat di area gerak.
await setViewport(1280, 900);
await evalJs(`document.querySelector('${TM} [data-tm-area-gerak]').scrollIntoView()`);
await sleep(600);
const area = await evalJs(`(() => { const r = document
  .querySelector('${TM} [data-tm-area-gerak]').getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
for (let i = 0; i < 160; i++) {
  const sudut = (i / 160) * Math.PI * 8;
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved',
    x: area.x + area.w / 2 + Math.cos(sudut) * area.w * 0.32,
    y: area.y + area.h / 2 + Math.sin(sudut) * area.h * 0.32 });
  await sleep(8);
}
await sleep(500);
const polling = await evalJs(`(() => { const r = document.querySelector('${TM}');
  return { hz: r.querySelector('[data-tm-hz]').textContent,
    detail: r.querySelector('[data-tm-polling-detail]').textContent,
    meter: r.querySelector('[data-tm-meter]').style.width }; })()`);
check('polling estimasi Hz dari event gerak + median + meter bergerak',
  Number(polling.hz) > 0 && polling.detail.includes('Median interval')
  && polling.detail.includes('bukan polling USB terverifikasi')
  && polling.meter !== '0%' && polling.meter !== '',
  JSON.stringify(polling));
await shots('tes-mouse-polling', TM, '[data-tm-area-gerak]');
await shots('tes-mouse-kartu', TM, '[data-tm-kartu]');

// Salin + unduh kartu mouse, hapus riwayat.
await evalJs(`document.querySelector('${TM} [data-tm-salin]').click()`);
await sleep(400);
check('mouse salin ringkasan berstatus jujur',
  /disalin|gagal/.test(await evalJs(
    `document.querySelector('${TM} [data-tm-live]').textContent`)));
await evalJs(`document.querySelector('${TM} [data-tm-unduh]').click()`);
await waitFor(`/diunduh|gagal/.test(document.querySelector(
  '${TM} [data-tm-live]').textContent)`, 10000, 'unduh kartu mouse');
const tmUnduh = await evalJs(
  `document.querySelector('${TM} [data-tm-live]').textContent`);
check('mouse unduh kartu PNG berstatus', /diunduh|gagal/.test(tmUnduh), tmUnduh);
await evalJs(`document.querySelector('${TM} [data-tm-hapus-riwayat]').click()`);
await sleep(300);
const hapus = await evalJs(`(() => ({
  item: document.querySelectorAll('${TM} [data-tm-riwayat] li').length,
  storage: localStorage.getItem('free.tes-mouse.history.v1') }))()`);
check('mouse hapus riwayat dari UI', hapus.item === 0 && hapus.storage === null);

// Halaman kategori: empat kartu.
await setViewport(390, 844);
await goto('/kategori/tes-perangkat-ketik/', 'main');
const kat = await evalJs(`(() => ({
  reaksi: document.querySelectorAll('a[href="/tools/tes-reaksi/"]').length,
  mouse: document.querySelectorAll('a[href="/tools/tes-mouse/"]').length,
  keyboard: document.querySelectorAll('a[href="/tools/tes-keyboard/"]').length,
  typing: document.querySelectorAll('a[href="/tools/typing-test/"]').length,
  overflow: document.documentElement.scrollWidth - 390 }))()`);
check('kategori menaut reaksi+mouse+keyboard+typing, overflow nol',
  kat.reaksi >= 1 && kat.mouse >= 1 && kat.keyboard >= 1 && kat.typing >= 1
  && kat.overflow <= 0, JSON.stringify(kat));

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
console.log(`\nPER-4 smoke: ${results.filter(Boolean).length}/${results.length} lulus; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
