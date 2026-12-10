// Smoke CDP RETRO-5 (R-12): ArchiveListing v2 di zip-creator-extractor +
// tar-extractor-creator, 390px terisi, fixture berbahaya yang sama dengan
// tests/archive-tree.test.mjs. Pakai sesudah build:
//   node tests/archive-retro5-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync, strToU8 } from 'fflate';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');

// Fixture ZIP berbahaya (sama dengan tes Node): bersarang + direktori +
// traversal/absolut/drive + terenkripsi level flag (indeks sisip 9).
const enc = (s) => strToU8(s);
const hostileZip = new Uint8Array(zipSync({
  'dokumen/laporan/q1.txt': enc('isi q1 yang cukup panjang untuk rasio '.repeat(4)),
  'dokumen/laporan/q2.txt': enc('q2'),
  'dokumen/catatan.txt': enc('catatan'),
  'folder/': new Uint8Array(0),
  'folder/berkas.txt': enc('berkas'),
  '../evil.txt': enc('x'),
  '/abs.txt': enc('x'),
  'C:\\evil.txt': enc('x'),
  'a/../../b.txt': enc('x'),
  'rahasia.txt': enc('isi rahasia'),
  'baik.txt': enc('aman'),
}));
const localAt = [];
for (let i = 0; i + 4 < hostileZip.length; i++) {
  if (hostileZip[i] === 0x50 && hostileZip[i + 1] === 0x4b && hostileZip[i + 2] === 0x03 && hostileZip[i + 3] === 0x04) localAt.push(i);
}
hostileZip[localAt[9] + 6] |= 0x01;
let centralSeen = -1;
for (let i = 0; i + 4 < hostileZip.length; i++) {
  if (hostileZip[i] === 0x50 && hostileZip[i + 1] === 0x4b && hostileZip[i + 2] === 0x01 && hostileZip[i + 3] === 0x02) {
    centralSeen++;
    if (centralSeen === 9) { hostileZip[i + 8] |= 0x01; break; }
  }
}
const FIXTURES = {
  '/fixture/berbahaya.zip': Buffer.from(hostileZip),
  '/fixture/go-tar.tar': readFileSync(join(ROOT, 'tests/fixtures/go-tar.tar')),
};

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.mjs': 'text/javascript' };
const server = createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (FIXTURES[pathname]) { res.writeHead(200, { 'Content-Type': 'application/octet-stream' }); return res.end(FIXTURES[pathname]); }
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

const port = 9600 + Math.floor(Math.random() * 300);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, '--window-size=1280,900', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('devtools timeout')), 20000);
  proc.stderr.on('data', (d) => { if (String(d).includes('DevTools listening')) { clearTimeout(to); res(); } });
});
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0; const pending = new Map();
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
};
const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function evalJs(expr) {
  const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) throw new Error('eval: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 500));
  return res.result?.result?.value;
}
async function waitFor(expr, timeout = 40000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await evalJs(`Boolean(${expr})`)) return true;
    await sleep(250);
  }
  throw new Error('timeout menunggu: ' + label);
}
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) process.exitCode = 1;
}
async function goto(path) {
  await send('Page.navigate', { url: BASE + path });
  await waitFor(`document.readyState === 'complete'`, 20000, 'load ' + path);
  await sleep(700);
}
const injectFile = (fixture, name, inputSel) => `(async () => {
  const buf = await (await fetch('/fixture/${fixture}')).arrayBuffer();
  const input = document.querySelector('${inputSel}');
  const dt = new DataTransfer();
  dt.items.add(new File([buf], '${name}'));
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  return buf.byteLength;
})()`;
const SNAPSHOT = (prefix) => `(() => {
  const box = document.querySelector('[data-listing="${prefix}"]');
  const cbs = [...box.querySelectorAll('input[type=checkbox][data-entry-index]')];
  return {
    folders: [...box.querySelectorAll('[data-folder-path]')].map((b) => b.dataset.folderPath),
    folderDirIndices: [...box.querySelectorAll('tr.entry-folder-row[data-entry-index]')].map((tr) => Number(tr.dataset.entryIndex)),
    indices: cbs.map((c) => Number(c.dataset.entryIndex)),
    disabled: cbs.filter((c) => c.disabled).map((c) => c.getAttribute('aria-label').replace('Pilih ', '')),
    checked: cbs.filter((c) => c.checked).map((c) => Number(c.dataset.entryIndex)),
    summary: box.querySelector('[data-listing-summary]').textContent,
    bars: [...box.querySelectorAll('.entry-bar-fill')].map((f) => f.style.width),
  };
})()`;

// ---------- ZIP ----------
await goto('/tools/zip-creator-extractor/');
await evalJs(`document.querySelector('[data-tab="extract"]').click()`);
await evalJs(injectFile('berbahaya.zip', 'berbahaya.zip', '#zip-open-input'));
await waitFor(`document.querySelectorAll('[data-listing="zipl"] input[data-entry-index]').length === 10`, 20000, 'daftar ZIP');
let snap = await evalJs(SNAPSHOT('zipl'));
check('zip: pohon folder bersarang', JSON.stringify(snap.folders) === JSON.stringify(['dokumen', 'dokumen/laporan', 'folder']), snap.folders.join(','));
check('zip: indeks checkbox + dirIndex = 0..10 tepat sekali',
  JSON.stringify([...snap.indices, ...snap.folderDirIndices].sort((a, b) => a - b)) === JSON.stringify([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]),
  JSON.stringify(snap.indices) + ' dir=' + JSON.stringify(snap.folderDirIndices));
check('zip: nonaktif = traversal/absolut/drive/terenkripsi',
  JSON.stringify([...snap.disabled].sort()) === JSON.stringify(['../evil.txt', '/abs.txt', 'C:\\evil.txt', 'a/../../b.txt', 'rahasia.txt'].sort()),
  snap.disabled.join(' | '));
check('zip: terpilih bawaan hanya file aman', JSON.stringify(snap.checked) === JSON.stringify([0, 1, 2, 4, 10]), JSON.stringify(snap.checked));
check('zip: batang ukuran ter-render', snap.bars.length >= 5 && snap.bars.includes('100%'), snap.bars.join(','));
check('zip: ringkasan bar aksi', /5 entri terpilih/.test(snap.summary), snap.summary);

// Lipat folder dokumen -> turunannya sembunyi, pilihan utuh.
await evalJs(`document.querySelector('[data-folder-path="dokumen"]').click()`);
snap = await evalJs(SNAPSHOT('zipl'));
check('zip: lipat menyembunyikan turunan, pilihan bertahan',
  JSON.stringify(snap.folders) === JSON.stringify(['dokumen', 'folder']) && !snap.indices.includes(0) && /5 entri terpilih/.test(snap.summary),
  JSON.stringify(snap.indices) + ' ' + snap.summary);
await evalJs(`document.querySelector('[data-folder-path="dokumen"]').click()`);

// Filter nama.
await evalJs(`(() => { const i = document.querySelector('[data-listing="zipl"] [data-listing-filter]'); i.value = 'q1'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
snap = await evalJs(SNAPSHOT('zipl'));
check('zip: filter q1 hanya entri cocok + leluhur',
  JSON.stringify(snap.indices) === JSON.stringify([0]) && JSON.stringify(snap.folders) === JSON.stringify(['dokumen', 'dokumen/laporan']),
  JSON.stringify(snap));
await evalJs(`(() => { const i = document.querySelector('[data-listing="zipl"] [data-listing-filter]'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);

// Ketuk baris baik.txt (indeks 10) membatalkan lalu memilih lagi.
await evalJs(`document.querySelector('input[data-entry-index="10"]').closest('tr').querySelector('.entry-name').click()`);
snap = await evalJs(SNAPSHOT('zipl'));
check('zip: ketuk baris membatalkan pilihan', !snap.checked.includes(10) && /4 entri terpilih/.test(snap.summary), snap.summary);
await evalJs(`document.querySelector('input[data-entry-index="10"]').closest('tr').querySelector('.entry-name').click()`);

// Sentuh + overflow + bar lengket (390px terisi).
const touch = await evalJs(`(() => {
  const box = document.querySelector('[data-listing="zipl"]');
  const bad = [];
  box.querySelectorAll('button, input[type=search], .entry-check').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return;
    if (r.height < 43.5) bad.push((el.className || el.tagName) + ' h=' + Math.round(r.height));
  });
  const rows = [...box.querySelectorAll('tr.entry-row')].map((tr) => tr.getBoundingClientRect().height);
  const bar = box.querySelector('.listing-bar');
  const primary = box.querySelector('[data-zip-extract-selected]').getBoundingClientRect();
  return { bad, minRow: Math.min(...rows), barPos: getComputedStyle(bar).position,
    primaryH: primary.height, overflow: document.documentElement.scrollWidth - 390 };
})()`);
check('zip: sentuh ≥44, baris ≥44, primer ≥52, overflow 0',
  touch.bad.length === 0 && touch.minRow >= 43.5 && touch.primaryH >= 51.5 && touch.overflow <= 0, JSON.stringify(touch));
check('zip: bar aksi lengket gaya BottomSheet di mobile', touch.barPos === 'sticky', touch.barPos);

// Ekstrak hanya baik.txt.
await evalJs(`document.querySelector('[data-listing="zipl"] [data-listing-none]').click()`);
await evalJs(`document.querySelector('input[data-entry-index="10"]').click()`);
await evalJs(`document.querySelector('[data-zip-extract-selected]').click()`);
await waitFor(`document.querySelector('[data-zip-extract-status]').textContent.includes('Ekstraksi selesai')`, 20000, 'ekstraksi ZIP');
check('zip: ekstraksi terpilih selesai', true);

// ---------- TAR ----------
await goto('/tools/tar-extractor-creator/');
await evalJs(`document.querySelector('[data-tab="extract"]').click()`);
await evalJs(injectFile('go-tar.tar', 'go-tar.tar', '#tar-open-input'));
await waitFor(`document.querySelectorAll('[data-listing="tarl"] input[data-entry-index]').length >= 4`, 20000, 'daftar TAR');
snap = await evalJs(SNAPSHOT('tarl'));
check('tar: indeks terpetakan tepat sekali (checkbox + dirIndex)',
  new Set([...snap.indices, ...snap.folderDirIndices]).size === snap.indices.length + snap.folderDirIndices.length
    && snap.indices.length + snap.folderDirIndices.length === 6,
  JSON.stringify(snap.indices) + ' dir=' + JSON.stringify(snap.folderDirIndices));
check('tar: symlink/hardlink/traversal nonaktif',
  ['tautan', 'keras', '../jahat.txt'].every((n) => snap.disabled.includes(n)), snap.disabled.join(' | '));
const tarTouch = await evalJs(`(() => {
  const box = document.querySelector('[data-listing="tarl"]');
  const bad = [];
  box.querySelectorAll('button, input[type=search], .entry-check').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.height && r.height < 43.5) bad.push((el.className || el.tagName) + ' h=' + Math.round(r.height));
  });
  return { bad, overflow: document.documentElement.scrollWidth - 390,
    barPos: getComputedStyle(box.querySelector('.listing-bar')).position };
})()`);
check('tar: sentuh ≥44 + overflow 0 + bar lengket',
  tarTouch.bad.length === 0 && tarTouch.overflow <= 0 && tarTouch.barPos === 'sticky', JSON.stringify(tarTouch));
await evalJs(`document.querySelector('[data-tar-extract-selected]').click()`);
await waitFor(`document.querySelector('[data-tar-extract-status]').textContent.includes('Ekstraksi selesai')`, 20000, 'ekstraksi TAR');
check('tar: ekstraksi terpilih selesai (symlink/traversal dilewati core)', true);

console.log(`\n${results.filter((r) => r.ok).length}/${results.length} smoke lolos`);
ws.close(); proc.kill(); server.close();
