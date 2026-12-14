// Smoke CDP Sprint PER-2: tes-keyboard spec §2.1 — simulasi
// keydown fisik (menyala/teruji/ditahan/bersamaan), code tak
// terpetakan mentah, dugaan chatter heuristik, mode heatmap,
// ganti layout Full/TKL/60/Laptop, mode ketuk sentuh terlabel,
// simpan/hapus riwayat lokal, salin ringkasan, unduh kartu PNG
// 1200×630, reset, 0 console error, 0 request eksternal,
// sentuh >=44/primer >=52/tombol visual >=44 terukur rendered,
// overflow 390, screenshot desktop + mobile keadaan terisi ke
// ~/workspace/design-screenshots/perangkat-2/.
// Keyboard fisik/Bluetooth nyata UNVERIFIED headless (U3).
// Sesudah build: node tests/perangkat-per2-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/perangkat-2');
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
async function shots(name, gulir = '.kb-panggung-panel') {
  await setViewport(390, 844);
  await evalJs(
    `document.querySelector('${KB} ${gulir}').scrollIntoView()`);
  await sleep(500);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(gulir === '.kb-panggung-panel'
    ? `window.scrollTo(0,0)`
    : `document.querySelector('${KB} ${gulir}').scrollIntoView()`);
  await sleep(500);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}

const KB = '[data-file-tool="tes-keyboard"]';
const teks = (sel) => evalJs(
  `document.querySelector('${KB} ${sel}')?.textContent?.trim()`);
const tekanFisik = (code, key, keyCode) => evalJs(`(() => {
  document.dispatchEvent(new KeyboardEvent('keydown',
    { code: ${JSON.stringify(code)}, key: ${JSON.stringify(key)},
      keyCode: ${keyCode}, bubbles: true, cancelable: true }));
  document.dispatchEvent(new KeyboardEvent('keyup',
    { code: ${JSON.stringify(code)}, key: ${JSON.stringify(key)},
      keyCode: ${keyCode}, bubbles: true }));
})()`);
const tahanFisik = (code, key, keyCode) => evalJs(
  `document.dispatchEvent(new KeyboardEvent('keydown',
    { code: ${JSON.stringify(code)}, key: ${JSON.stringify(key)},
      keyCode: ${keyCode}, bubbles: true, cancelable: true }))`);
const lepasFisik = (code) => evalJs(
  `document.dispatchEvent(new KeyboardEvent('keyup',
    { code: ${JSON.stringify(code)}, bubbles: true }))`);

await setViewport(390, 844);
await goto('/tools/tes-keyboard/', KB);
await evalJs(`localStorage.removeItem('free.tes-keyboard.history.v1')`);
await goto('/tools/tes-keyboard/', KB);

const awal = await evalJs(`(() => { const r = document.querySelector('${KB}');
  const chip = r.querySelector('[data-kb-layout]').getBoundingClientRect();
  const primer = r.querySelector('[data-kb-unduh]').getBoundingClientRect();
  const reset = r.querySelector('[data-kb-reset]').getBoundingClientRect();
  const keyA = r.querySelector('[data-kb-key="KeyA"]').getBoundingClientRect();
  const belumChip = r.querySelector('.kb-belum-chip').getBoundingClientRect();
  const kartu = r.querySelector('[data-kb-kartu]');
  return {
    xy: r.querySelector('[data-kb-xy]').textContent,
    banner: r.querySelector('.kb-banner').textContent.includes('Terbaik dengan keyboard fisik'),
    layoutChips: r.querySelectorAll('[data-kb-layout]').length,
    keys: r.querySelectorAll('[data-kb-key]').length,
    belum: r.querySelectorAll('.kb-belum-chip').length,
    chipH: Math.round(chip.height), primerH: Math.round(primer.height),
    resetH: Math.round(reset.height),
    keyW: Math.round(keyA.width), keyH: Math.round(keyA.height),
    belumChipH: Math.round(belumChip.height),
    kartuW: kartu.width, kartuH: kartu.height,
    faq: document.querySelectorAll('.faq-item').length,
    linkScratch: !!r.querySelector('a[href="/tools/scratchpad-notes/"]'),
    overflow: document.documentElement.scrollWidth - 390,
  }; })()`);
check('awal: 0/101, banner desktop-first, 4 chip layout, FAQ 5',
  awal.xy === '0/101' && awal.banner && awal.layoutChips === 4 && awal.faq === 5,
  JSON.stringify(awal));
check('awal: tombol visual 104 (101+3 OS), belum teruji 101',
  awal.keys === 104 && awal.belum === 101);
check('sentuh terukur: chip/belum >=44, primer/reset >=52, tombol >=44',
  awal.chipH >= 44 && awal.belumChipH >= 44 && awal.primerH >= 52
  && awal.resetH >= 52 && awal.keyW >= 44 && awal.keyH >= 44,
  `chip ${awal.chipH} primer ${awal.primerH} reset ${awal.resetH} key ${awal.keyW}x${awal.keyH}`);
check('kartu pratinjau 1200x630, tautan scratchpad, overflow 390 nol',
  awal.kartuW === 1200 && awal.kartuH === 630 && awal.linkScratch
  && awal.overflow <= 0, `overflow ${awal.overflow}`);

// --- Tekan fisik berurutan: huruf, angka, fungsi, spasi, panah
const urutan = [
  ['Escape', 'Escape', 27], ['F1', 'F1', 112], ['Digit1', '1', 49],
  ['Digit2', '2', 50], ['KeyQ', 'q', 81], ['KeyW', 'w', 87],
  ['KeyE', 'e', 69], ['KeyR', 'r', 82], ['KeyT', 't', 84],
  ['KeyY', 'y', 89], ['KeyA', 'a', 65], ['KeyS', 's', 83],
  ['KeyD', 'd', 68], ['KeyF', 'f', 70], ['KeyG', 'g', 71],
  ['KeyZ', 'z', 90], ['KeyX', 'x', 88], ['KeyC', 'c', 67],
  ['KeyV', 'v', 86], ['Space', ' ', 32], ['Enter', 'Enter', 13],
  ['ShiftLeft', 'Shift', 16], ['ArrowUp', 'ArrowUp', 38],
  ['Numpad7', '7', 103], ['Backspace', 'Backspace', 8],
];
for (const [code, key, kc] of urutan) await tekanFisik(code, key, kc);
await sleep(300);
const sesudah = await evalJs(`(() => { const r = document.querySelector('${KB}');
  return {
    xy: r.querySelector('[data-kb-xy]').textContent,
    persen: r.querySelector('[data-kb-persen]').textContent,
    terakhir: r.querySelector('[data-kb-terakhir]').textContent,
    detail: r.querySelector('[data-kb-terakhir-detail]').textContent,
    belum: r.querySelectorAll('.kb-belum-chip').length,
    terujiNyala: r.querySelectorAll('.kb-key.is-teruji').length,
    sumber: r.querySelector('[data-kb-sumber]').textContent,
  }; })()`);
check('tekan fisik 25 tombol: xy/persen/terakhir/belum menyusut',
  sesudah.xy === '25/101' && sesudah.persen === '25% teruji'
  && sesudah.belum === 76 && sesudah.terujiNyala === 25,
  JSON.stringify(sesudah));
check('panel terakhir code/key/keyCode legacy + sumber fisik',
  sesudah.detail.includes('Backspace') && sesudah.detail.includes('legacy')
  && sesudah.sumber.includes('keyboard fisik'), sesudah.detail);

// --- Ditahan bersamaan (indikasi NKRO) + screenshot terisi
for (const [code, key, kc] of [['KeyW', 'w', 87], ['KeyA', 'a', 65],
  ['KeyS', 's', 83], ['KeyD', 'd', 68], ['Space', ' ', 32]]) {
  await tahanFisik(code, key, kc);
}
await sleep(300);
const bersamaan = await teks('[data-kb-bersamaan]');
const ditahan = await evalJs(
  `document.querySelectorAll('${KB} .kb-key.is-ditahan').length`);
check('tekan bersamaan terbaca 5, tombol ditahan berdenyut',
  bersamaan === '5 (maks 5)' && ditahan === 5, bersamaan);
await shots('tes-keyboard-terisi');
for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space']) {
  await lepasFisik(code);
}

// --- Dugaan chatter: lepas-tekan <30ms
await evalJs(`(() => {
  const d = (type) => document.dispatchEvent(new KeyboardEvent(type,
    { code: 'KeyE', key: 'e', keyCode: 69, bubbles: true }));
  d('keydown'); d('keyup'); d('keydown'); d('keyup');
})()`);
await sleep(300);
const chatter = await evalJs(`(() => { const r = document.querySelector('${KB}');
  return { item: r.querySelectorAll('.kb-chatter-item').length,
    teks: r.querySelector('[data-kb-chatter]').textContent,
    status: r.querySelector('[data-kb-status]').textContent }; })()`);
check('dugaan chatter tampil berlabel heuristik, bukan vonis',
  chatter.item === 1 && chatter.teks.includes('mungkin double/chatter')
  && chatter.status.includes('Heuristik'), chatter.status.slice(0, 90));

// --- Code tak terpetakan mentah
await tekanFisik('MediaPlayPause', 'MediaPlayPause', 179);
await sleep(250);
const tak = await evalJs(`(() => { const r = document.querySelector('${KB}');
  const el = r.querySelector('[data-kb-takterpetakan]');
  return { hidden: el.hidden, teks: el.textContent }; })()`);
check('code tak terpetakan tampil mentah berlabel (U3)',
  !tak.hidden && tak.teks.includes('MediaPlayPause'));

// --- Heatmap
await evalJs(`document.querySelector('${KB} [data-kb-mode="heatmap"]').click()`);
await sleep(350);
const heat = await evalJs(`(() => { const r = document.querySelector('${KB}');
  const badge = r.querySelector('[data-kb-key="KeyE"] [data-kb-badge]');
  return { mode: r.querySelector('[data-kb-panggung]').classList.contains('mode-heatmap'),
    legendaHeat: !r.querySelector('[data-kb-legenda-heat]').hidden,
    badgeHidden: badge.hidden, badge: badge.textContent,
    heatE: r.querySelector('[data-kb-key="KeyE"]').dataset.heat }; })()`);
check('mode heatmap: legenda + badge frekuensi + level',
  heat.mode && heat.legendaHeat && !heat.badgeHidden
  && Number(heat.badge) >= 3 && Number(heat.heatE) >= 3, JSON.stringify(heat));
await shots('tes-keyboard-heatmap');
await evalJs(`document.querySelector('${KB} [data-kb-mode="teruji"]').click()`);
await sleep(250);

// --- Simpan riwayat + salin + unduh
await evalJs(`document.querySelector('${KB} [data-kb-simpan]').click()`);
await sleep(350);
const riwayat = await evalJs(`(() => { const r = document.querySelector('${KB}');
  return { item: r.querySelectorAll('[data-kb-riwayat] li').length,
    teks: r.querySelector('[data-kb-riwayat]').textContent,
    storage: localStorage.getItem('free.tes-keyboard.history.v1') }; })()`);
check('simpan riwayat lokal free.tes-keyboard.history.v1',
  riwayat.item === 1 && riwayat.teks.includes('25/101')
  && riwayat.storage.includes('Full-size'), riwayat.teks.slice(0, 80));
await send('Browser.grantPermissions',
  { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }).catch(() => {});
await evalJs(`document.querySelector('${KB} [data-kb-salin]').click()`);
await sleep(400);
const salinStatus = await teks('[data-kb-status]');
check('salin ringkasan teks berstatus jujur',
  /disalin|gagal/.test(salinStatus), salinStatus);
await evalJs(`document.querySelector('${KB} [data-kb-unduh]').click()`);
await sleep(500);
const unduhStatus = await teks('[data-kb-status]');
check('unduh kartu hasil PNG berstatus', /diunduh|gagal/.test(unduhStatus),
  unduhStatus);

// --- Ganti layout: total berubah, sesi ulang
for (const [id, total] of [['tkl', '0/84'], ['enampuluh', '0/58'],
  ['laptop', '0/77'], ['full', '0/101']]) {
  await evalJs(
    `document.querySelector('${KB} [data-kb-layout="${id}"]').click()`);
  await sleep(300);
  const xy = await teks('[data-kb-xy]');
  check(`layout ${id}: total ${total}`, xy === total, xy);
}

// --- Mode ketuk sentuh terlabel
await evalJs(`(() => {
  const el = document.querySelector('${KB} [data-kb-key="KeyQ"]');
  el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
})()`);
await sleep(300);
const sentuh = await evalJs(`(() => { const r = document.querySelector('${KB}');
  return { xy: r.querySelector('[data-kb-xy]').textContent,
    sumber: r.querySelector('[data-kb-sumber]').textContent }; })()`);
check('ketuk visual menyala + label bukan pengujian fisik',
  sentuh.xy === '1/101'
  && sentuh.sumber.includes('bukan pengujian keyboard fisik'),
  JSON.stringify(sentuh));
await shots('tes-keyboard-kartu', '[data-kb-kartu]');
await shots('tes-keyboard-sentuh');

// --- Reset + hapus riwayat
await evalJs(`document.querySelector('${KB} [data-kb-reset]').click()`);
await sleep(300);
check('reset mengosongkan sesi', (await teks('[data-kb-xy]')) === '0/101');
await evalJs(`document.querySelector('${KB} [data-kb-hapus-riwayat]').click()`);
await sleep(300);
const hapus = await evalJs(`(() => ({
  item: document.querySelectorAll('${KB} [data-kb-riwayat] li').length,
  storage: localStorage.getItem('free.tes-keyboard.history.v1') }))()`);
check('hapus riwayat dari UI', hapus.item === 0 && hapus.storage === null);

// --- Halaman kategori shell
await goto('/kategori/tes-perangkat-ketik/', 'main');
const kat = await evalJs(`(() => ({
  kartu: document.querySelectorAll('a[href="/tools/tes-keyboard/"]').length,
  teks: document.body.textContent.includes('Tes Perangkat & Ketik'),
  overflow: document.documentElement.scrollWidth - 390 }))()`);
check('halaman kategori tampil, menaut tes-keyboard, overflow nol',
  kat.kartu >= 1 && kat.teks && kat.overflow <= 0, JSON.stringify(kat));

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
console.log(`\nPER-2 smoke: ${results.filter(Boolean).length}/${results.length} lulus; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
