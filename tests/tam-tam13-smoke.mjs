// Smoke CDP TAM-13: video-ke-gif + video-ke-mp3 di
// dist. Contoh video digenerate lokal, timeline/waveform
// handle seret + input mm:ss.ms + nudge, chip lebar/
// slider fps + pratinjau loop bingkai nyata + meter +
// peringatan GIF raksasa, ekspor GIF89a worker; waveform
// dekode, chip format/bitrate, MP3 hasil terputar
// (header MP3 + ukuran ~bitrate), chunk LAME hanya
// dimuat sesudah klik ekspor MP3, WAV RIFF, salin trek
// Opus OggS, fixture tanpa audio ditolak jelas, fixture
// AAC salin MP3 nonaktif, HEVC disebut namanya.
// Sentuh >=44/primer >=52, overflow 390, 0 console
// error, 0 request eksternal. Screenshot ke
// ~/workspace/design-screenshots/ekspansi-fase6-tam13/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase6-tam13');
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
const port = 12200 + Math.floor(Math.random() * 200);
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
async function waitFor(expr, timeout = 60000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await evalJs(`Boolean(${expr})`)) return true;
    await sleep(250);
  }
  throw new Error('timeout: ' + label);
}
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__unduh = null;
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
const allReqs = [];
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
    allReqs.push(url);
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
const klik = (sel) => evalJs(`document.querySelector('${sel}').click()`);
const teks = (sel) => evalJs(
  `document.querySelector('${sel}')?.textContent?.trim() ?? ''`);
const overflow390 = () => evalJs(`document.documentElement.scrollWidth <= 391`);
async function sentuhAudit(rootSel, primerAwal) {
  const daftar = await evalJs(
    `[...document.querySelectorAll(
       '${rootSel} button, ${rootSel} input[type="range"], ${rootSel} input:not([type="file"])')]
       .filter((b) => !b.hidden && b.getBoundingClientRect().height > 0
         && b.offsetParent !== null && !b.disabled)
       .map((b) => ({ teks: (b.textContent || b.value || '').trim().slice(0, 34),
         tinggi: Math.round(b.getBoundingClientRect().height) }))`);
  const kecil = daftar.filter((b) => b.tinggi < 44);
  return {
    daftar, kecil,
    ok: kecil.length === 0
      && primerAwal.every((p) =>
        daftar.some((b) => b.teks.startsWith(p) && b.tinggi >= 52)),
  };
}
const unduhInfo = () => evalJs(`(async () => {
  if (!window.__unduh) return null;
  const r = await fetch(window.__unduh.href);
  const b = await r.blob();
  const buf = new Uint8Array(await b.arrayBuffer());
  return { nama: window.__unduh.nama, ukuran: b.size, tipe: b.type,
    hex: [...buf.slice(0, 12)].map((x) => x.toString(16).padStart(2, '0')).join(''),
    teks4: String.fromCharCode(...buf.slice(4, 8)),
    awal: String.fromCharCode(...buf.slice(0, 6)) };
})()`);
const unggah = async (sel, nama, bytes, tipe) => {
  const b64 = Buffer.from(bytes).toString('base64');
  await evalJs(`(() => {
    const bin = atob(${JSON.stringify(b64)});
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const input = document.querySelector('${sel}');
    const dt = new DataTransfer();
    dt.items.add(new File([arr], ${JSON.stringify(nama)}, { type: ${JSON.stringify(tipe)} }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
};

// Nama chunk LAME dari dist (bukti lazy per request).
import { readdirSync } from 'node:fs';
const lameChunk = readdirSync(join(DIST, '_astro'))
  .filter((f) => f.endsWith('.js'))
  .find((f) => { const isi = readFileSync(join(DIST, '_astro', f), 'utf8');
    return isi.includes('registerMp3Encoder')
      && isi.includes('LAME encoding library'); });
console.log(`  chunk LAME dist: ${lameChunk}`);

// Fixture ffmpeg: H.264/AAC, HEVC tanpa audio, video
// tanpa trek audio.
let fixtureAac = null; let fixtureHevc = null; let fixtureBisu = null;
try {
  const tmp = mkdtempSync(join(tmpdir(), 'tam13-'));
  const aac = join(tmp, 'fixture-aac.mp4');
  execFileSync('ffmpeg', ['-y', '-f', 'lavfi',
    '-i', 'testsrc2=size=640x360:rate=24:duration=5',
    '-f', 'lavfi', '-i', 'sine=frequency=330:duration=5',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-b:v', '2M',
    '-c:a', 'aac', '-shortest', aac], { stdio: 'ignore' });
  fixtureAac = readFileSync(aac);
  const hevc = join(tmp, 'fixture-hevc.mp4');
  execFileSync('ffmpeg', ['-y', '-f', 'lavfi',
    '-i', 'testsrc2=size=640x360:rate=24:duration=4',
    '-c:v', 'libx265', '-pix_fmt', 'yuv420p', '-tag:v', 'hvc1', hevc],
    { stdio: 'ignore' });
  fixtureHevc = readFileSync(hevc);
  const bisu = join(tmp, 'fixture-bisu.mp4');
  execFileSync('ffmpeg', ['-y', '-f', 'lavfi',
    '-i', 'testsrc2=size=320x240:rate=12:duration=3',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', bisu], { stdio: 'ignore' });
  fixtureBisu = readFileSync(bisu);
} catch { console.log('  ffmpeg tidak ada, fixture dilewati'); }

const aturRentang = async (prefix, awal, akhir) => {
  await evalJs(`(() => {
    const a = document.querySelector('[data-${prefix}-awal]');
    a.value = '${awal}'; a.dispatchEvent(new Event('change', { bubbles: true }));
    const b = document.querySelector('[data-${prefix}-akhir]');
    b.value = '${akhir}'; b.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await sleep(300);
};

try {
  // ---------- video-ke-gif ----------
  await setViewport(1280, 900);
  await goto('/tools/video-ke-gif/', '[data-file-tool="video-ke-gif"]');
  const t0 = Date.now();
  await waitFor(`!document.querySelector('[data-vg-kerja]').hidden
    && document.querySelector('[data-vg-info]').textContent.includes('contoh-video')`,
    90000, 'contoh video-ke-gif');
  check('contoh video digenerate lokal + workspace terisi', true,
    `${Date.now() - t0} ms, ${await teks('[data-vg-info]')}`);
  check('chip probe + cap berlabel tampil',
    (await teks('[data-vg-probe]')).includes('Cap: rentang'));
  await waitFor(`document.querySelectorAll('[data-vg-strip] .vg-thumb').length === 10`,
    30000, 'strip thumbnail GIF');
  check('strip thumbnail 10 bingkai', true);
  await waitFor(`document.querySelector('[data-vg-pratinjau-note]')
    .textContent.includes('Pratinjau loop:')`, 60000, 'pratinjau loop');
  check('pratinjau loop bingkai nyata berjalan', true,
    await teks('[data-vg-pratinjau-note]'));
  await aturRentang('vg', '00:02.000', '00:05.000');
  check('durasi klip 3 detik dari input mm:ss.ms',
    (await teks('[data-vg-durasi-hasil]')).includes('00:03.000'));
  await klik('[data-vg-nudge="awal:0.1"]');
  await sleep(200);
  check('nudge awal +0,1 dtk',
    (await evalJs(`document.querySelector('[data-vg-awal]').value`)) === '00:02.100');
  await klik('[data-vg-nudge="awal:-0.1"]');
  // seret handle akhir
  const sebelumSeret = await evalJs(`document.querySelector('[data-vg-akhir]').value`);
  await evalJs(`(() => {
    const h = document.querySelector('[data-vg-handle-akhir]');
    const tl = document.querySelector('[data-vg-timeline]');
    const r = tl.getBoundingClientRect();
    const y = r.top + r.height / 2;
    h.dispatchEvent(new PointerEvent('pointerdown',
      { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: r.left + r.width * 0.625, clientY: y }));
    h.dispatchEvent(new PointerEvent('pointermove',
      { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: r.left + r.width * 0.55, clientY: y }));
    h.dispatchEvent(new PointerEvent('pointerup',
      { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: r.left + r.width * 0.55, clientY: y }));
  })()`);
  await sleep(300);
  check('seret handle akhir mengubah rentang',
    (await evalJs(`document.querySelector('[data-vg-akhir]').value`)) !== sebelumSeret,
    `${sebelumSeret} -> ${await evalJs(`document.querySelector('[data-vg-akhir]').value`)}`);
  await aturRentang('vg', '00:02.000', '00:05.000');
  await klik('[data-vg-lebar="320"]');
  await evalJs(`(() => {
    const s = document.querySelector('[data-vg-fps]');
    s.value = '10'; s.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await sleep(300);
  const meter = await teks('[data-vg-meter-nilai]');
  check('chip 320 + slider 10 fps: meter 30 bingkai 320x180',
    meter.includes('30 bingkai') && meter.includes('320×180')
      && (await teks('[data-vg-fps-nilai]')) === '10 fps', meter);
  // peringatan GIF raksasa: rentang penuh, 640, 24 fps
  await aturRentang('vg', '00:00.000', '00:08.000');
  await klik('[data-vg-lebar="640"]');
  await evalJs(`(() => {
    const s = document.querySelector('[data-vg-fps]');
    s.value = '24'; s.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await sleep(300);
  check('GIF perkiraan raksasa diperingatkan + saran turun fps/lebar',
    await evalJs(`!document.querySelector('[data-vg-masalah]').hidden
      && document.querySelector('[data-vg-masalah]').textContent.includes('raksasa')`),
    await teks('[data-vg-masalah]'));
  // kembali ke pilihan wajar lalu ekspor
  await aturRentang('vg', '00:02.000', '00:05.000');
  await klik('[data-vg-lebar="320"]');
  await evalJs(`(() => {
    const s = document.querySelector('[data-vg-fps]');
    s.value = '10'; s.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await sleep(300);
  await klik('[data-vg-ekspor]');
  await waitFor(`!document.querySelector('[data-vg-hasil]').hidden`,
    90000, 'hasil video-ke-gif');
  await evalJs(`window.__unduh = null`);
  await klik('[data-vg-unduh]');
  await sleep(500);
  let unduh = await unduhInfo();
  check('GIF hasil valid GIF89a + label dimensi/bingkai/ukuran',
    unduh && unduh.awal === 'GIF89a' && unduh.ukuran > 5000
      && (await teks('[data-vg-hasil-note]')).includes('320×180')
      && (await teks('[data-vg-hasil-note]')).includes('30 bingkai'),
    JSON.stringify(unduh) + ' ' + await teks('[data-vg-hasil-note]'));
  check('GIF hasil terputar di tempat (img blob)',
    await evalJs(`document.querySelector('[data-vg-hasil-img]').src.startsWith('blob:')
      && document.querySelector('[data-vg-hasil-img]').naturalWidth === 320`));
  await shots('video-ke-gif', '[data-file-tool="video-ke-gif"]', '[data-vg-pratinjau]');
  let audit = await sentuhAudit('[data-file-tool="video-ke-gif"]', ['Buat GIF']);
  check('video-ke-gif sentuh >=44 + primer >=52', audit.ok, JSON.stringify(audit.kecil));
  check('video-ke-gif overflow 390 nol', await overflow390());
  if (fixtureHevc) {
    await setViewport(1280, 900);
    await unggah('[data-vg-file]', 'fixture-hevc.mp4', fixtureHevc, 'video/mp4');
    await waitFor(`document.querySelector('[data-vg-info]').textContent.includes('HEVC')`,
      30000, 'info HEVC');
    await sleep(500);
    check('HEVC tak terdecode disebut namanya + ekspor nonaktif',
      await evalJs(`document.querySelector('[data-vg-ekspor]').disabled
        && document.querySelector('[data-vg-masalah]').textContent.includes('HEVC')`),
      await teks('[data-vg-masalah]'));
  }

  // ---------- video-ke-mp3 ----------
  await setViewport(1280, 900);
  const reqSebelumMp3 = allReqs.length;
  await goto('/tools/video-ke-mp3/', '[data-file-tool="video-ke-mp3"]');
  await waitFor(`!document.querySelector('[data-vm-kerja]').hidden
    && document.querySelector('[data-vm-info]').textContent.includes('contoh-video')`,
    90000, 'contoh video-ke-mp3');
  check('contoh video + trek audio terbaca', true,
    await teks('[data-vm-info]'));
  check('chip probe MP3/Opus/WAV tampil',
    (await teks('[data-vm-probe]')).includes('MP3 via LAME'));
  const probeTeks = await teks('[data-vm-probe]');
  const mp3Native = probeTeks.includes('MP3 native browser: bisa');
  await waitFor(`document.querySelector('[data-vm-wave-note]')
    .textContent.includes('Seret handle')`, 60000, 'waveform terdekode');
  check('waveform hasil dekode tampil', true,
    await teks('[data-vm-wave-note]'));
  check('chunk LAME belum dimuat sebelum ekspor MP3',
    !allReqs.slice(reqSebelumMp3).some((u) => lameChunk && u.includes(lameChunk)));
  await aturRentang('vm', '00:01.000', '00:04.000');
  check('durasi hasil 3 detik dari input mm:ss.ms',
    (await teks('[data-vm-durasi-hasil]')).includes('00:03.000'));
  await klik('[data-vm-nudge="akhir:0.1"]');
  await sleep(200);
  check('nudge akhir +0,1 dtk',
    (await evalJs(`document.querySelector('[data-vm-akhir]').value`)) === '00:04.100');
  await klik('[data-vm-nudge="akhir:-0.1"]');
  // seret handle awal waveform
  const awalSebelum = await evalJs(`document.querySelector('[data-vm-awal]').value`);
  await evalJs(`(() => {
    const h = document.querySelector('[data-vm-handle-awal]');
    const w = document.querySelector('[data-vm-wave]');
    const r = w.getBoundingClientRect();
    const y = r.top + r.height / 2;
    h.dispatchEvent(new PointerEvent('pointerdown',
      { bubbles: true, pointerId: 9, pointerType: 'touch', clientX: r.left + r.width * 0.125, clientY: y }));
    h.dispatchEvent(new PointerEvent('pointermove',
      { bubbles: true, pointerId: 9, pointerType: 'touch', clientX: r.left + r.width * 0.2, clientY: y }));
    h.dispatchEvent(new PointerEvent('pointerup',
      { bubbles: true, pointerId: 9, pointerType: 'touch', clientX: r.left + r.width * 0.2, clientY: y }));
  })()`);
  await sleep(300);
  check('seret handle waveform mengubah rentang',
    (await evalJs(`document.querySelector('[data-vm-awal]').value`)) !== awalSebelum,
    `${awalSebelum} -> ${await evalJs(`document.querySelector('[data-vm-awal]').value`)}`);
  await aturRentang('vm', '00:01.000', '00:04.000');
  await klik('[data-vm-bitrate="192"]');
  await sleep(300);
  check('chip bitrate 192 kbps + meter perkiraan',
    (await teks('[data-vm-meter-nilai]')).includes('KB')
      && (await teks('[data-vm-meter-note]')).includes('192 kbps'),
    await teks('[data-vm-meter-nilai]'));
  const reqSebelumEkspor = allReqs.length;
  await klik('[data-vm-ekspor]');
  await waitFor(`!document.querySelector('[data-vm-hasil]').hidden`,
    90000, 'hasil MP3');
  await evalJs(`window.__unduh = null`);
  await klik('[data-vm-unduh]');
  await sleep(500);
  unduh = await unduhInfo();
  const mp3Valid = unduh && (unduh.awal.startsWith('ID3')
    || unduh.hex.startsWith('fffb') || unduh.hex.startsWith('fff3')
    || unduh.hex.startsWith('fff2'));
  check('MP3 hasil valid (ID3/frame sync) + ukuran ~192kbps x 3dtk',
    mp3Valid && unduh.ukuran > 50000 && unduh.ukuran < 110000
      && unduh.nama.endsWith('.mp3'),
    JSON.stringify(unduh));
  check('label hasil encode ulang 192 kbps terukur',
    (await teks('[data-vm-hasil-note]')).includes('encode ulang 192 kbps'),
    await teks('[data-vm-hasil-note]'));
  check('pemutar hasil MP3 terisi durasi',
    await evalJs(`(async () => {
      const a = document.querySelector('[data-vm-pemutar-hasil]');
      for (let i = 0; i < 40 && !Number.isFinite(a.duration); i++)
        await new Promise((r) => setTimeout(r, 250));
      return Number.isFinite(a.duration) && a.duration > 2.5 && a.duration < 3.6;
    })()`));
  const lameDimuat = allReqs.slice(reqSebelumEkspor)
    .some((u) => lameChunk && u.includes(lameChunk));
  check(mp3Native
      ? 'MP3 native: chunk LAME tidak dimuat sama sekali'
      : 'chunk LAME hanya dimuat sesudah klik ekspor MP3',
    mp3Native ? !lameDimuat : lameDimuat);
  // WAV tanpa encoder tambahan
  await klik('[data-vm-format="wav"]');
  await sleep(300);
  check('WAV: tanpa chip bitrate, PCM dinyatakan',
    (await teks('[data-vm-bitrate-row]')).includes('PCM 16-bit'));
  await klik('[data-vm-ekspor]');
  await waitFor(`document.querySelector('[data-vm-hasil-note]')
    .textContent.includes('WAV')`, 90000, 'hasil WAV');
  await evalJs(`window.__unduh = null`);
  await klik('[data-vm-unduh]');
  await sleep(500);
  unduh = await unduhInfo();
  check('WAV hasil RIFF + ukuran PCM terukur',
    unduh && unduh.awal.startsWith('RIFF') && unduh.ukuran > 100000,
    JSON.stringify(unduh));
  // Salin trek bila codec contoh cocok (Opus di WebM)
  const infoTeks = await teks('[data-vm-info]');
  if (infoTeks.includes('audio Opus')) {
    await klik('[data-vm-format="opus"]');
    await sleep(300);
    check('salin trek Opus tersedia untuk sumber Opus',
      await evalJs(`!document.querySelector('[data-vm-mode="salin"]').disabled`));
    await klik('[data-vm-mode="salin"]');
    await sleep(300);
    await klik('[data-vm-ekspor]');
    await waitFor(`document.querySelector('[data-vm-hasil-note]')
      .textContent.includes('salin trek')`, 90000, 'hasil salin Opus');
    await evalJs(`window.__unduh = null`);
    await klik('[data-vm-unduh]');
    await sleep(500);
    unduh = await unduhInfo();
    check('salin trek Opus hasil OggS + dilabeli',
      unduh && unduh.awal.startsWith('OggS') && unduh.ukuran > 5000,
      JSON.stringify(unduh));
  }
  await shots('video-ke-mp3', '[data-file-tool="video-ke-mp3"]', '[data-vm-wave]');
  audit = await sentuhAudit('[data-file-tool="video-ke-mp3"]', ['Ekstrak audio']);
  check('video-ke-mp3 sentuh >=44 + primer >=52', audit.ok, JSON.stringify(audit.kecil));
  check('video-ke-mp3 overflow 390 nol', await overflow390());
  if (fixtureBisu) {
    await setViewport(1280, 900);
    await unggah('[data-vm-file]', 'fixture-bisu.mp4', fixtureBisu, 'video/mp4');
    await waitFor(`!document.querySelector('[data-vm-warn]').hidden`,
      30000, 'peringatan tanpa audio');
    check('video tanpa trek audio dinyatakan jelas',
      (await teks('[data-vm-warn]')).includes('tidak punya trek audio'),
      await teks('[data-vm-warn]'));
  }
  if (fixtureAac) {
    await unggah('[data-vm-file]', 'fixture-aac.mp4', fixtureAac, 'video/mp4');
    await waitFor(`document.querySelector('[data-vm-info]')
      .textContent.includes('AAC')`, 30000, 'info AAC');
    await sleep(600);
    await klik('[data-vm-format="mp3"]');
    await sleep(300);
    check('sumber AAC: salin trek ke MP3 nonaktif, encode ulang jalan',
      await evalJs(`document.querySelector('[data-vm-mode="salin"]').disabled
        && !document.querySelector('[data-vm-mode="encode"]').disabled
        && !document.querySelector('[data-vm-ekspor]').disabled`),
      await teks('[data-vm-mode-note]'));
  }

  check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
  check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
} finally {
  console.log(`\n${results.filter(Boolean).length}/${results.length} smoke lolos`);
  try { ws.close(); } catch {}
  proc.kill(); server.close();
}
