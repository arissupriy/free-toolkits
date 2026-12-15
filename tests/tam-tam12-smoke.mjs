// Smoke CDP TAM-12: potong-video + kompres-video +
// buat-gif di dist. Contoh video digenerate lokal
// (mediabunny+WebCodecs), timeline handle seret +
// input mm:ss.ms + nudge, ekspor salin-paket WebM
// (EBML) + re-encode presisi MP4 (ftyp), fixture
// ffmpeg H.264/AAC salin MP4 + HEVC tak terdecode
// disebut namanya presisi nonaktif, kompres fixture
// 720p chip/slider/target MB/peringatan lebih besar/
// hasil lebih kecil terukur, GIF contoh 8 bingkai
// geser/ping-pong/potong encode worker GIF89a.
// Sentuh >=44/primer >=52, overflow 390, 0 console
// error, 0 request eksternal. Screenshot ke
// ~/workspace/design-screenshots/ekspansi-fase6-tam12/.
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
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase6-tam12');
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

// Fixture ffmpeg (bila ada): H.264/AAC 720p + HEVC.
let fixtureMp4 = null; let fixtureHevc = null;
try {
  const tmp = mkdtempSync(join(tmpdir(), 'tam12-'));
  const mp4 = join(tmp, 'fixture-720p.mp4');
  execFileSync('ffmpeg', ['-y', '-f', 'lavfi',
    '-i', 'testsrc2=size=1280x720:rate=30:duration=6',
    '-f', 'lavfi', '-i', 'sine=frequency=440:duration=6',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-b:v', '6M',
    '-g', '60', '-c:a', 'aac', '-shortest', mp4],
    { stdio: 'ignore' });
  fixtureMp4 = readFileSync(mp4);
  const hevc = join(tmp, 'fixture-hevc.mp4');
  execFileSync('ffmpeg', ['-y', '-f', 'lavfi',
    '-i', 'testsrc2=size=640x360:rate=24:duration=4',
    '-c:v', 'libx265', '-pix_fmt', 'yuv420p', '-tag:v', 'hvc1', hevc],
    { stdio: 'ignore' });
  fixtureHevc = readFileSync(hevc);
} catch { console.log('  ffmpeg tidak ada, fixture dilewati'); }

try {
  // ---------- potong-video ----------
  await setViewport(1280, 900);
  await goto('/tools/potong-video/', '[data-file-tool="potong-video"]');
  const t0 = Date.now();
  await waitFor(`!document.querySelector('[data-pv-kerja]').hidden
    && document.querySelector('[data-pv-info]').textContent.includes('contoh-video')`,
    90000, 'contoh video potong');
  check('contoh video digenerate lokal + workspace terisi', true,
    `${Date.now() - t0} ms, ${await teks('[data-pv-info]')}`);
  check('chip probe tampil',
    (await teks('[data-pv-probe]')).includes('Encode MP4/H.264'));
  await waitFor(`document.querySelectorAll('[data-pv-strip] .pv-thumb').length === 10`,
    30000, 'strip thumbnail');
  check('strip thumbnail 10 bingkai', true);
  // input numerik presisi
  await evalJs(`(() => {
    const a = document.querySelector('[data-pv-awal]');
    a.value = '00:02.000'; a.dispatchEvent(new Event('change', { bubbles: true }));
    const b = document.querySelector('[data-pv-akhir]');
    b.value = '00:05.000'; b.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await sleep(300);
  check('durasi hasil 3 detik dari input mm:ss.ms',
    (await teks('[data-pv-durasi-hasil]')).includes('00:03.000'),
    await teks('[data-pv-durasi-hasil]'));
  check('meter perkiraan hidup tampil',
    (await teks('[data-pv-meter-nilai]')).includes('dari'));
  // nudge +0,1
  await klik('[data-pv-nudge="awal:0.1"]');
  await sleep(200);
  check('nudge awal +0,1 dtk',
    (await evalJs(`document.querySelector('[data-pv-awal]').value`)) === '00:02.100');
  await klik('[data-pv-nudge="awal:-0.1"]');
  // seret handle akhir ke kiri
  const sebelumSeret = await evalJs(`document.querySelector('[data-pv-akhir]').value`);
  await evalJs(`(() => {
    const h = document.querySelector('[data-pv-handle-akhir]');
    const tl = document.querySelector('[data-pv-timeline]');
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
  const sesudahSeret = await evalJs(`document.querySelector('[data-pv-akhir]').value`);
  check('seret handle akhir mengubah rentang', sebelumSeret !== sesudahSeret,
    `${sebelumSeret} -> ${sesudahSeret}`);
  // kembalikan akhir 5 dtk, ekspor salin-paket (contoh WebM)
  await evalJs(`(() => {
    const b = document.querySelector('[data-pv-akhir]');
    b.value = '00:05.000'; b.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await klik('[data-pv-ekspor]');
  await waitFor(`!document.querySelector('[data-pv-hasil]').hidden`,
    60000, 'hasil salin paket');
  await evalJs(`window.__unduh = null`);
  await klik('[data-pv-unduh]');
  await sleep(500);
  let unduh = await unduhInfo();
  check('salin-paket WebM valid (EBML) + label unduh',
    unduh && unduh.hex.startsWith('1a45dfa3') && unduh.ukuran > 10000
      && (await teks('[data-pv-unduh]')).includes('contoh-video-potong.webm'),
    JSON.stringify(unduh));
  // re-encode presisi ke MP4
  await klik('[data-pv-mode="presisi"]');
  await sleep(200);
  await klik('[data-pv-format="mp4"]');
  await klik('[data-pv-ekspor]');
  await waitFor(`document.querySelector('[data-pv-status]').textContent.includes('Selesai')`,
    90000, 'hasil presisi MP4');
  await evalJs(`window.__unduh = null`);
  await klik('[data-pv-unduh]');
  await sleep(500);
  unduh = await unduhInfo();
  check('re-encode presisi MP4 valid (ftyp)',
    unduh && unduh.teks4 === 'ftyp' && unduh.ukuran > 10000,
    JSON.stringify(unduh));
  await shots('potong-video', '[data-file-tool="potong-video"]', '[data-pv-timeline]');
  let audit = await sentuhAudit('[data-file-tool="potong-video"]', ['Potong video']);
  check('potong sentuh >=44 + primer >=52', audit.ok, JSON.stringify(audit.kecil));
  const handleUkuran = await evalJs(`(() => {
    const h = document.querySelector('[data-pv-handle-awal]').getBoundingClientRect();
    return { lebar: Math.round(h.width), tinggi: Math.round(h.height) };
  })()`);
  check('handle timeline >=44px', handleUkuran.lebar >= 44 && handleUkuran.tinggi >= 44,
    JSON.stringify(handleUkuran));
  check('potong overflow 390 nol', await overflow390());

  if (fixtureMp4) {
    await setViewport(1280, 900);
    await unggah('[data-pv-file]', 'fixture-720p.mp4', fixtureMp4, 'video/mp4');
    await waitFor(`document.querySelector('[data-pv-info]').textContent.includes('H.264')`,
      30000, 'fixture H.264 terbaca');
    check('fixture H.264/AAC terbaca codec-nya',
      (await teks('[data-pv-info]')).includes('AAC'));
    await klik('[data-pv-ekspor]');
    await waitFor(`!document.querySelector('[data-pv-hasil]').hidden
      && document.querySelector('[data-pv-status]').textContent.includes('Selesai')`,
      60000, 'salin fixture MP4');
    await evalJs(`window.__unduh = null`);
    await klik('[data-pv-unduh]');
    await sleep(500);
    unduh = await unduhInfo();
    check('salin-paket fixture MP4 valid (ftyp)',
      unduh && unduh.teks4 === 'ftyp' && unduh.ukuran > 100000,
      JSON.stringify(unduh));
  }
  if (fixtureHevc) {
    await unggah('[data-pv-file]', 'fixture-hevc.mp4', fixtureHevc, 'video/mp4');
    await waitFor(`document.querySelector('[data-pv-info]').textContent.includes('HEVC')`,
      30000, 'fixture HEVC terbaca');
    await sleep(500);
    const presisiNonaktif = await evalJs(
      `document.querySelector('[data-pv-mode="presisi"]').disabled`);
    const catatan = await teks('[data-pv-mode-note]');
    check('HEVC tak terdecode disebut namanya + presisi nonaktif',
      presisiNonaktif && catatan.includes('H.265'),
      catatan.slice(0, 90));
    await shots('potong-video-hevc', '[data-file-tool="potong-video"]', '[data-pv-timeline]');
  }

  // ---------- kompres-video ----------
  await setViewport(1280, 900);
  await goto('/tools/kompres-video/', '[data-file-tool="kompres-video"]');
  await waitFor(`!document.querySelector('[data-kv-kerja]').hidden`,
    90000, 'contoh kompres');
  check('kompres contoh terisi + kartu fakta',
    (await teks('[data-kv-f-dimensi]')).includes('640'));
  if (fixtureMp4) {
    await unggah('[data-kv-file]', 'fixture-720p.mp4', fixtureMp4, 'video/mp4');
    await waitFor(`document.querySelector('[data-kv-f-dimensi]').textContent.includes('1280')`,
      30000, 'fixture kompres terbaca');
    check('kartu fakta fixture 1280x720 + bitrate',
      (await teks('[data-kv-f-bitrate]')).includes('Mbps'),
      await teks('[data-kv-f-bitrate]'));
    await klik('[data-kv-res="480"]');
    await sleep(600);
    check('chip 480p -> hasil 854x480',
      (await teks('[data-kv-res-note]')).includes('854×480'),
      await teks('[data-kv-res-note]'));
    // target MB besar -> peringatan lebih besar dari sumber
    await klik('[data-kv-cara="target"]');
    await evalJs(`(() => {
      const s = document.querySelector('[data-kv-target]');
      s.value = '100'; s.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await sleep(300);
    check('target lebih besar dari sumber diperingatkan',
      await evalJs(`!document.querySelector('[data-kv-lebih-besar]').hidden`));
    await klik('[data-kv-cara="kualitas"]');
    await evalJs(`(() => {
      const s = document.querySelector('[data-kv-kualitas]');
      s.value = '40'; s.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await sleep(300);
    check('slider kualitas bacaan angka + meter',
      (await teks('[data-kv-kualitas-nilai]')) === '40'
        && (await teks('[data-kv-meter-nilai]')).includes('dari'));
    await klik('[data-kv-ekspor]');
    await waitFor(`!document.querySelector('[data-kv-hasil]').hidden`,
      120000, 'hasil kompres');
    const banding = await teks('[data-kv-banding]');
    await evalJs(`window.__unduh = null`);
    await klik('[data-kv-unduh]');
    await sleep(500);
    unduh = await unduhInfo();
    check('kompres hasil lebih kecil terukur + banding sebelum/sesudah',
      unduh && unduh.ukuran < fixtureMp4.length && banding.includes('hemat'),
      `${unduh?.ukuran} vs ${fixtureMp4.length}; ${banding.slice(0, 80)}`);
  }
  await shots('kompres-video', '[data-file-tool="kompres-video"]', '[data-kv-f-dimensi]');
  audit = await sentuhAudit('[data-file-tool="kompres-video"]', ['Kompres video']);
  check('kompres sentuh >=44 + primer >=52', audit.ok, JSON.stringify(audit.kecil));
  check('kompres overflow 390 nol', await overflow390());

  // ---------- buat-gif ----------
  await setViewport(1280, 900);
  await goto('/tools/buat-gif/', '[data-file-tool="buat-gif"]');
  await waitFor(`document.querySelectorAll('[data-gf-strip] .gf-bingkai').length === 8`,
    30000, 'contoh bingkai GIF');
  check('contoh 8 bingkai strip terisi', true,
    await teks('[data-gf-jumlah]'));
  check('pratinjau loop kanvas 480',
    await evalJs(`document.querySelector('[data-gf-pratinjau]').width === 480`));
  // geser bingkai pertama ke kanan
  const namaAwal = await evalJs(
    `document.querySelector('[data-gf-strip] .gf-bingkai').getAttribute('aria-label')`);
  await klik('[data-gf-geser="1"]');
  await sleep(300);
  const namaBaru = await evalJs(
    `document.querySelector('[data-gf-strip] .gf-bingkai').getAttribute('aria-label')`);
  check('tombol geser mengubah urutan', namaAwal !== namaBaru,
    `${namaAwal} -> ${namaBaru}`);
  await klik('[data-gf-mode="potong"]');
  await klik('[data-gf-pingpong]');
  await evalJs(`(() => {
    const s = document.querySelector('[data-gf-durasi]');
    s.value = '200'; s.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await sleep(400);
  check('ping-pong 14 bingkai tampil + durasi 200ms',
    (await teks('[data-gf-pratinjau-note]')).includes('14 bingkai')
      && (await teks('[data-gf-durasi-nilai]')).includes('200 ms'),
    await teks('[data-gf-pratinjau-note]'));
  await klik('[data-gf-ekspor]');
  await waitFor(`!document.querySelector('[data-gf-hasil]').hidden`,
    60000, 'hasil GIF');
  await evalJs(`window.__unduh = null`);
  await klik('[data-gf-unduh]');
  await sleep(500);
  unduh = await unduhInfo();
  check('GIF hasil valid GIF89a + label bingkai/dimensi/ukuran',
    unduh && unduh.awal === 'GIF89a' && unduh.ukuran > 10000
      && (await teks('[data-gf-unduh]')).includes('14 bingkai'),
    JSON.stringify(unduh));
  await shots('buat-gif', '[data-file-tool="buat-gif"]', '[data-gf-pratinjau]');
  audit = await sentuhAudit('[data-file-tool="buat-gif"]', ['Buat GIF']);
  check('gif sentuh >=44 + primer >=52', audit.ok, JSON.stringify(audit.kecil));
  check('gif overflow 390 nol', await overflow390());

  check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
  check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
} finally {
  console.log(`\n${results.filter(Boolean).length}/${results.length} smoke lolos`);
  try { ws.close(); } catch {}
  proc.kill(); server.close();
}
