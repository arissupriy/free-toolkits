// Smoke CDP RETRO-7 (R-14): 6 tool C gambar di 390px keadaan terisi.
// exif-viewer tergrup+GPS tanpa Proses; exif-stripper diff auto-run;
// ascii pratinjau hidup+zoom+salin; dpi-inspector kartu auto-run;
// dpi-setter chip+kalkulator hidup lalu Proses; image-to-base64
// CodePanel+statistik+thumbnail auto-run. Sentuh >=44px, overflow 0.
// Pakai sesudah build: node tests/image-retro7-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
const server = createServer((req, res) => {
  let pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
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
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function evalJs(expr) {
  const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) throw new Error('eval: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 500));
  return res.result?.result?.value;
}
async function waitFor(expr, timeout = 60000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if (await evalJs(`Boolean(${expr})`)) return true; await sleep(250); }
  throw new Error('timeout: ' + label);
}
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
async function goto(path) {
  await send('Page.navigate', { url: BASE + path });
  await waitFor(`document.readyState === 'complete'`, 20000, 'load ' + path);
  await sleep(600);
}

// Berkas uji: JPEG 800x600 + APP1 EXIF (kamera/eksposur/GPS/linimasa),
// PNG 800x600 polos, PNG + pHYs 300 DPI.
const MAKE = `(async (kind) => {
  const cnv = document.createElement('canvas'); cnv.width = 800; cnv.height = 600;
  const cx = cnv.getContext('2d');
  const g = cx.createLinearGradient(0, 0, 800, 600);
  g.addColorStop(0, '#0ea5e9'); g.addColorStop(1, '#f59e0b');
  cx.fillStyle = g; cx.fillRect(0, 0, 800, 600);
  cx.fillStyle = '#111'; cx.font = 'bold 72px sans-serif'; cx.fillText('RETRO-7', 60, 140);
  const blobOf = (type) => new Promise((r) => cnv.toBlob(r, type, 0.92));
  let file;
  if (kind === 'exif-jpg') {
    const jpg = new Uint8Array(await (await blobOf('image/jpeg')).arrayBuffer());
    // TIFF little-endian: IFD0(Make,Model,DateTime,ptr,ptr) ExifIFD GPSIFD data
    const enc = new TextEncoder();
    const strings = { make: enc.encode('Canon\\0'), model: enc.encode('EOS Uji\\0'), dt: enc.encode('2026:12:10 21:30:00\\0') };
    const ifd0Off = 8, exifOff = ifd0Off + 2 + 5 * 12 + 4, gpsOff = exifOff + 2 + 4 * 12 + 4;
    let dataOff = gpsOff + 2 + 5 * 12 + 4;
    const alloc = (n) => { const o = dataOff; dataOff += n; return o; };
    const off = {
      make: alloc(strings.make.length), model: alloc(strings.model.length), dt: alloc(strings.dt.length),
      exp: alloc(8), fnum: alloc(8), focal: alloc(8), lat: alloc(24), lon: alloc(24), alt: alloc(8),
    };
    const tiff = new Uint8Array(dataOff);
    const dv = new DataView(tiff.buffer);
    tiff.set([0x49, 0x49, 42, 0], 0); dv.setUint32(4, ifd0Off, true);
    const entry = (base, i, tag, type, count, value) => {
      const e = base + 2 + i * 12;
      dv.setUint16(e, tag, true); dv.setUint16(e + 2, type, true); dv.setUint32(e + 4, count, true);
      if (typeof value === 'number') dv.setUint32(e + 8, value, true);
      else tiff.set(value, e + 8);
    };
    const rational = (o, num, den) => { dv.setUint32(o, num, true); dv.setUint32(o + 4, den, true); };
    dv.setUint16(ifd0Off, 5, true);
    entry(ifd0Off, 0, 0x010f, 2, strings.make.length, off.make);
    entry(ifd0Off, 1, 0x0110, 2, strings.model.length, off.model);
    entry(ifd0Off, 2, 0x0132, 2, strings.dt.length, off.dt);
    entry(ifd0Off, 3, 0x8769, 4, 1, exifOff);
    entry(ifd0Off, 4, 0x8825, 4, 1, gpsOff);
    dv.setUint16(exifOff, 4, true);
    entry(exifOff, 0, 0x829a, 5, 1, off.exp); rational(off.exp, 1, 125);
    entry(exifOff, 1, 0x829d, 5, 1, off.fnum); rational(off.fnum, 28, 10);
    entry(exifOff, 2, 0x8827, 3, 1, 400);
    entry(exifOff, 3, 0x920a, 5, 1, off.focal); rational(off.focal, 50, 1);
    dv.setUint16(gpsOff, 5, true);
    entry(gpsOff, 0, 0x0001, 2, 2, enc.encode('S\\0'));
    entry(gpsOff, 1, 0x0002, 5, 3, off.lat);
    rational(off.lat, 6, 1); rational(off.lat + 8, 12, 1); rational(off.lat + 16, 0, 1);
    entry(gpsOff, 2, 0x0003, 2, 2, enc.encode('E\\0'));
    entry(gpsOff, 3, 0x0004, 5, 3, off.lon);
    rational(off.lon, 106, 1); rational(off.lon + 8, 49, 1); rational(off.lon + 16, 12, 1);
    entry(gpsOff, 4, 0x0006, 5, 1, off.alt); rational(off.alt, 15, 1);
    tiff.set(strings.make, off.make); tiff.set(strings.model, off.model); tiff.set(strings.dt, off.dt);
    const app1Len = 2 + 6 + tiff.length;
    const app1 = new Uint8Array(2 + app1Len);
    app1.set([0xff, 0xe1, app1Len >> 8, app1Len & 0xff], 0);
    app1.set(enc.encode('Exif\\0\\0'), 4);
    app1.set(tiff, 10);
    file = new File([jpg.slice(0, 2), app1, jpg.slice(2)], 'uji-exif.jpg', { type: 'image/jpeg' });
  } else if (kind === 'dpi-png') {
    const png = new Uint8Array(await (await blobOf('image/png')).arrayBuffer());
    const chunk = new Uint8Array(21);
    const dv = new DataView(chunk.buffer);
    dv.setUint32(0, 9); chunk.set(new TextEncoder().encode('pHYs'), 4);
    dv.setUint32(8, 11811); dv.setUint32(12, 11811); chunk[16] = 1;
    let crc = 0xffffffff;
    for (let i = 4; i < 17; i++) { crc ^= chunk[i]; for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
    dv.setUint32(17, (crc ^ 0xffffffff) >>> 0);
    file = new File([png.slice(0, 33), chunk, png.slice(33)], 'uji-dpi.png', { type: 'image/png' });
  } else {
    file = new File([await blobOf('image/png')], 'uji.png', { type: 'image/png' });
  }
  const input = document.querySelector('.imgtool input[type=file]');
  const dt = new DataTransfer(); dt.items.add(file);
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  return file.name + ':' + file.size;
})`;

const TOUCH = `(() => {
  const root = document.querySelector('.imgtool');
  const bad = [];
  root.querySelectorAll('button, select, input, a[download], summary').forEach((el) => {
    if (el.type === 'hidden' || el.type === 'file') return;
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return;
    const area = el.type === 'checkbox' ? el.closest('.check-wrap') || el : el;
    const ar = area.getBoundingClientRect();
    if (ar.height < 43.5) bad.push(el.tagName + '.' + (el.className || '') + ' ' + Math.round(ar.width) + 'x' + Math.round(ar.height));
  });
  const sw = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
  return { bad, overflow: sw - 390 };
})()`;

let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log('  ok', name); }
  else { fail++; console.log('  FAIL', name, extra); }
}
async function touchOverflow(slug) {
  const t = await evalJs(TOUCH);
  check(`${slug} sentuh >=44px`, t.bad.length === 0, t.bad.join(', '));
  check(`${slug} overflow 0`, t.overflow <= 0, '+' + t.overflow);
}

// 1. exif-viewer
await goto('/tools/exif-viewer/');
check('exif-viewer tanpa tombol Proses', await evalJs(`!document.querySelector('.imgtool .run')`));
await evalJs(`${MAKE}('exif-jpg')`);
await waitFor(`document.querySelector('.r7-exif')`, 60000, 'panel EXIF');
const exif = await evalJs(`(() => {
  const fig = document.querySelector('.r7-exif');
  return {
    groups: [...fig.querySelectorAll('[data-group]')].map((g) => g.dataset.group),
    text: fig.textContent,
    raw: !!fig.querySelector('details.r7-raw pre'),
    dl: !!fig.querySelector('a[download]'),
  };
})()`);
check('exif grup kamera/eksposur/gps/linimasa', ['kamera', 'eksposur', 'gps', 'linimasa'].every((g) => exif.groups.includes(g)), exif.groups.join(','));
check('exif kamera Canon EOS Uji', exif.text.includes('Canon') && exif.text.includes('EOS Uji'));
check('exif eksposur 1/125 f/2.8 ISO 400 50mm', ['1/125 detik', 'f/2.8', 'ISO 400', '50 mm'].every((s) => exif.text.includes(s)), exif.text.slice(0, 300));
check('exif GPS desimal -6.2, 106.82', exif.text.includes('-6.2, 106.82'), exif.text.slice(0, 300));
check('exif JSON mentah lipat + unduh', exif.raw && exif.dl);
await touchOverflow('exif-viewer');

// 2. exif-stripper
await goto('/tools/exif-stripper/');
check('exif-stripper tanpa tombol Proses', await evalJs(`!document.querySelector('.imgtool .run')`));
await evalJs(`${MAKE}('exif-jpg')`);
await waitFor(`document.querySelector('.r7-strip')`, 60000, 'panel diff strip');
const strip = await evalJs(`(async () => {
  const fig = document.querySelector('.r7-strip');
  const a = fig.querySelector('a[download]');
  const buf = new Uint8Array(await (await fetch(a.href)).arrayBuffer());
  let hasExif = false;
  for (let i = 0; i + 4 < buf.length; i++) if (buf[i] === 0x45 && buf[i+1] === 0x78 && buf[i+2] === 0x69 && buf[i+3] === 0x66) hasExif = true;
  return { text: fig.textContent, removed: fig.querySelectorAll('.r7-removed').length, hasExif, size: buf.length };
})()`);
check('strip diff menyebut EXIF (APP1) terhapus', strip.text.includes('EXIF (APP1)') && strip.removed >= 5, strip.text.slice(0, 300));
check('strip field sebelum terhitung + sesudah 0', strip.text.includes('Field metadata sebelum') && strip.text.includes('Field metadata sesudah'));
check('strip unduhan tanpa segmen Exif', !strip.hasExif && strip.size > 100);
await touchOverflow('exif-stripper');

// 3. ascii-art-generator
await goto('/tools/ascii-art-generator/');
await evalJs(`${MAKE}('png')`);
await waitFor(`document.querySelector('.preview-text.ascii')?.textContent.length > 500`, 60000, 'pratinjau ASCII');
const ascii1 = await evalJs(`document.querySelector('.preview-text.ascii').textContent`);
await evalJs(`(() => { const el = document.querySelector('.fields [name="cols"]'); el.value = '40'; el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
await waitFor(`document.querySelector('.preview-readout').textContent.includes('40 ×')`, 60000, 'ASCII 40 kolom');
const ascii2 = await evalJs(`document.querySelector('.preview-text.ascii').textContent`);
check('ascii slider mengubah pratinjau hidup', ascii1 !== ascii2 && ascii2.split('\n')[0].length === 40, 'len1=' + ascii1.length + ' len2=' + ascii2.length + ' first=' + ascii2.split('\n')[0].length);
const fontBefore = await evalJs(`Number(document.querySelector('.preview-text.ascii').dataset.fontPx)`);
await evalJs(`document.querySelector('[data-ascii-zoom="1"]').click()`);
check('ascii zoom memperbesar font pane', await evalJs(`Number(document.querySelector('.preview-text.ascii').dataset.fontPx)`) === fontBefore + 2);
check('ascii tombol salin ada', await evalJs(`!!document.querySelector('.ascii-copy')`));
await touchOverflow('ascii-art-generator');

// 4. dpi-inspector
await goto('/tools/dpi-inspector/');
check('dpi-inspector tanpa tombol Proses', await evalJs(`!document.querySelector('.imgtool .run')`));
await evalJs(`${MAKE}('dpi-png')`);
await waitFor(`document.querySelector('.r7-dpi')`, 60000, 'kartu DPI');
const dpiText = await evalJs(`document.querySelector('.r7-dpi').textContent`);
check('dpi-inspector 300 DPI + dimensi 800x600 + cetak cm', dpiText.includes('300') && dpiText.includes('800 × 600') && dpiText.includes('6.8 × 5.1 cm'), dpiText.slice(0, 300));
await touchOverflow('dpi-inspector');

// 5. dpi-setter
await goto('/tools/dpi-setter/');
await evalJs(`${MAKE}('png')`);
await waitFor(`document.querySelector('.dpi-calc')?.dataset.calc`, 60000, 'kalkulator DPI');
const calc300 = await evalJs(`document.querySelector('.dpi-calc').textContent`);
await evalJs(`document.querySelector('[data-dpi-chip="150"]').click()`);
await sleep(300);
const calc150 = await evalJs(`document.querySelector('.dpi-calc').textContent`);
check('dpi-setter kalkulator hidup chip 300->150', calc300.includes('300 DPI') && calc150.includes('150 DPI') && calc300 !== calc150, calc300 + ' || ' + calc150);
await evalJs(`(() => { const el = document.querySelector('.fields [name="dpi"]'); el.value = '200'; el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
await sleep(300);
check('dpi-setter kalkulator DPI kustom 200', (await evalJs(`document.querySelector('.dpi-calc').textContent`)).includes('200 DPI'));
await evalJs(`document.querySelector('[data-dpi-chip="150"]').click()`);
await evalJs(`document.querySelector('.imgtool .run').click()`);
await waitFor(`document.querySelector('.imgtool .status').textContent.startsWith('Selesai')`, 60000, 'dpi-set selesai');
const ppu = await evalJs(`(async () => {
  const a = document.querySelector('.imgtool .outputs a[download]');
  const buf = new Uint8Array(await (await fetch(a.href)).arrayBuffer());
  for (let i = 8; i + 8 < buf.length; i++) {
    if (String.fromCharCode(...buf.slice(i + 4, i + 8)) === 'pHYs') {
      const dv = new DataView(buf.buffer, buf.byteOffset);
      return dv.getUint32(i + 8);
    }
  }
  return -1;
})()`);
check('dpi-setter hasil benar-benar 150 DPI (ppu 5905)', ppu === 5905, 'ppu=' + ppu);
await touchOverflow('dpi-setter');

// 6. image-to-base64
await goto('/tools/image-to-base64/');
check('image-to-base64 tanpa tombol Proses', await evalJs(`!document.querySelector('.imgtool .run')`));
await evalJs(`${MAKE}('png')`);
await waitFor(`document.querySelector('.r7-b64')`, 60000, 'panel base64');
const b64 = await evalJs(`(() => {
  const fig = document.querySelector('.r7-b64');
  return {
    text: fig.textContent,
    thumb: !!fig.querySelector('img.r7-thumb'),
    code: fig.querySelector('.dsg-code-pre')?.textContent.slice(0, 30) ?? '',
    copy: [...fig.querySelectorAll('button')].some((b) => b.textContent.includes('Salin')),
  };
})()`);
check('base64 CodePanel data URI + thumbnail + salin', b64.code.startsWith('data:image/png;base64,') && b64.thumb && b64.copy, b64.code);
check('base64 statistik panjang/ekspansi', b64.text.includes('Panjang Base64') && b64.text.includes('Ekspansi') && b64.text.includes('image/png'));
await touchOverflow('image-to-base64');

console.log(`SMOKE RETRO-7 ${pass}/${pass + fail} lolos`);
ws.close(); proc.kill(); server.close();
process.exit(fail ? 1 : 0);
