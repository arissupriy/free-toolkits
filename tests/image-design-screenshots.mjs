// Harness screenshot gerbang desain GenericImageTool (sprint design-fix).
// Untuk setiap tool registry GenericImageTool (src/content/tools/*.json
// dengan "image": true — 24 tool saat harness ini ditulis) tangkap tiga
// keadaan di dua viewport:
//   empty  : halaman termuat, workspace di-scroll ke tampilan
//   loaded : berkas uji deterministik dipilih, pratinjau hidup siap
//   result : Proses selesai (tool auto-run: exif-viewer, exif-stripper,
//            dpi-inspector, image-to-base64 tidak punya tombol Proses)
// Berkas: <slug>-<desktop|mobile>-<empty|loaded|result>.png + manifest.json
// (slug/viewport/state/path/status/readout/statusText/consoleErrors).
// Kegagalan per tool/viewport dicatat di manifest dan run dilanjutkan;
// exit nonzero bila ada kegagalan. Tanpa jaringan eksternal: dist dilayani
// dari 127.0.0.1 dan request non-lokal digagalkan lewat CDP Fetch.
//
// Pakai sesudah build (harness TIDAK membangun apa pun):
//   node tests/image-design-screenshots.mjs
//   node tests/image-design-screenshots.mjs --only image-compressor
//   node tests/image-design-screenshots.mjs --only a,b --states empty,result
//   node tests/image-design-screenshots.mjs --out ~/workspace/design-screenshots/baseline-check
// Opsi: --only slug[,slug...] (boleh diulang), --out dir,
//       --states empty,loaded,result, --viewports desktop,mobile, --help.
// Default --out: ~/workspace/design-screenshots/generic-image-tool
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { extname, isAbsolute, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const CHROME = process.env.CHROME_BIN
  || join(homedir(), '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const AUTO_RUN = ['exif-viewer', 'exif-stripper', 'dpi-inspector', 'image-to-base64'];
const ALL_STATES = ['empty', 'loaded', 'result'];
const VIEWPORTS = {
  desktop: { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false },
  mobile: { width: 390, height: 844, deviceScaleFactor: 1, mobile: true },
};

// ---------- CLI ----------
function parseArgs(argv) {
  const opts = { only: [], out: join(homedir(), 'workspace/design-screenshots/generic-image-tool'), states: [...ALL_STATES], viewports: Object.keys(VIEWPORTS) };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const take = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`opsi ${arg} butuh nilai`);
      return v;
    };
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--only') opts.only.push(...take().split(',').map((s) => s.trim()).filter(Boolean));
    else if (arg === '--out') opts.out = take();
    else if (arg === '--states') opts.states = take().split(',').map((s) => s.trim()).filter(Boolean);
    else if (arg === '--viewports') opts.viewports = take().split(',').map((s) => s.trim()).filter(Boolean);
    else throw new Error(`opsi tidak dikenal: ${arg} (lihat --help)`);
  }
  for (const s of opts.states) if (!ALL_STATES.includes(s)) throw new Error(`--states tidak valid: ${s} (pilihan: ${ALL_STATES.join(',')})`);
  for (const v of opts.viewports) if (!VIEWPORTS[v]) throw new Error(`--viewports tidak valid: ${v} (pilihan: ${Object.keys(VIEWPORTS).join(',')})`);
  if (!opts.states.length || !opts.viewports.length) throw new Error('--states/--viewports tidak boleh kosong');
  // Urutan kanonik apa pun urutan CLI-nya, tanpa duplikat.
  opts.states = ALL_STATES.filter((s) => opts.states.includes(s));
  opts.viewports = Object.keys(VIEWPORTS).filter((v) => opts.viewports.includes(v));
  if (opts.out === '~' || opts.out.startsWith('~/')) opts.out = join(homedir(), opts.out.slice(2));
  opts.out = isAbsolute(opts.out) ? opts.out : resolve(process.cwd(), opts.out);
  return opts;
}

let opts;
try {
  opts = parseArgs(process.argv.slice(2));
} catch (e) {
  console.error(e.message);
  process.exit(2);
}
if (opts.help) {
  console.log('node tests/image-design-screenshots.mjs [--only slug[,slug...]] [--out dir] [--states empty,loaded,result] [--viewports desktop,mobile]');
  console.log('Default --out: ~/workspace/design-screenshots/generic-image-tool');
  process.exit(0);
}
if (!existsSync(join(DIST, 'index.html'))) {
  console.error(`dist tidak ditemukan di ${DIST} — jalankan build dulu (harness tidak membangun).`);
  process.exit(2);
}
if (!existsSync(CHROME)) {
  console.error(`Chromium tidak ditemukan: ${CHROME} (set CHROME_BIN bila perlu).`);
  process.exit(2);
}

// Slug dari registry yang sama dengan tests/image-preview-matrix.mjs.
const registry = readdirSync(join(ROOT, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.slice(0, -5))
  .filter((s) => JSON.parse(readFileSync(join(ROOT, 'src/content/tools', s + '.json'), 'utf8')).image)
  .sort();
const unknown = opts.only.filter((s) => !registry.includes(s));
if (unknown.length) {
  console.error(`--only bukan tool GenericImageTool: ${unknown.join(', ')}\nPilihan (${registry.length}): ${registry.join(', ')}`);
  process.exit(2);
}
const slugs = opts.only.length ? registry.filter((s) => opts.only.includes(s)) : registry;
mkdirSync(opts.out, { recursive: true });
console.log(`${slugs.length} tool × ${opts.viewports.length} viewport × ${opts.states.length} keadaan -> ${opts.out}`);

// ---------- Server dist lokal ----------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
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

// ---------- Browser CDP ----------
const port = 9500 + Math.floor(Math.random() * 400);
const profileDir = join(tmpdir(), `image-design-screenshots-${process.pid}`);
const proc = spawn(CHROME, [
  '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profileDir}`,
  '--window-size=1440,1000', '--force-device-scale-factor=1', 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });

let ws;
const pending = new Map();
let seq = 0;
let consoleErrors = [];
const send = (method, params = {}, timeoutMs = 60000) => new Promise((resolveSend, rejectSend) => {
  const id = ++seq;
  const to = setTimeout(() => { pending.delete(id); rejectSend(new Error(`CDP timeout: ${method}`)); }, timeoutMs);
  pending.set(id, (msg) => { clearTimeout(to); resolveSend(msg); });
  ws.send(JSON.stringify({ id, method, params }));
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function evalJs(expr) {
  const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) throw new Error('eval: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 400));
  return res.result?.result?.value;
}
async function waitFor(expr, timeout = 30000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await evalJs(`Boolean(${expr})`).catch(() => false)) return true;
    await sleep(200);
  }
  throw new Error('timeout menunggu: ' + label);
}

// Berkas uji deterministik — sama dengan tests/image-preview-matrix.mjs:
// PNG 800x600 gradien+noise ber-seed tetap; dua berkas untuk
// image-collage/sprite-sheet-generator; fixture khusus base64-to-image
// (teks .b64), exif-viewer (PNG + chunk tEXt), ico-to-png (ICO berisi PNG).
const MAKE_FILES = `(async (slug) => {
  const cnv = document.createElement('canvas'); cnv.width = 800; cnv.height = 600;
  const cx = cnv.getContext('2d');
  const g = cx.createLinearGradient(0, 0, 800, 600);
  g.addColorStop(0, '#e11d48'); g.addColorStop(.5, '#f59e0b'); g.addColorStop(1, '#2563eb');
  cx.fillStyle = g; cx.fillRect(0, 0, 800, 600);
  let seed = 42; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 9000; i++) { cx.fillStyle = 'rgba(' + (rnd()*255|0) + ',' + (rnd()*255|0) + ',' + (rnd()*255|0) + ',.55)'; cx.fillRect(rnd()*800, rnd()*600, 3, 3); }
  cx.fillStyle = '#fff'; cx.font = 'bold 64px sans-serif'; cx.fillText('UJI 123', 60, 120);
  const png = await new Promise((r) => cnv.toBlob(r, 'image/png'));
  const pngFile = new File([png], 'uji.png', { type: 'image/png' });
  let files = [pngFile];
  if (slug === 'image-collage' || slug === 'sprite-sheet-generator') {
    const c2 = document.createElement('canvas'); c2.width = 400; c2.height = 400;
    const x2 = c2.getContext('2d'); x2.fillStyle = '#16a34a'; x2.fillRect(0,0,400,400);
    x2.fillStyle = '#fff'; x2.font = 'bold 48px sans-serif'; x2.fillText('B', 40, 80);
    files.push(new File([await new Promise((r) => c2.toBlob(r, 'image/png'))], 'uji2.png', { type: 'image/png' }));
  } else if (slug === 'base64-to-image') {
    const buf = new Uint8Array(await png.arrayBuffer());
    let bin = ''; buf.forEach((b) => bin += String.fromCharCode(b));
    files = [new File([btoa(bin)], 'uji.b64', { type: 'text/plain' })];
  } else if (slug === 'exif-viewer') {
    const src = new Uint8Array(await png.arrayBuffer());
    const text = new TextEncoder().encode('Comment\\0Foto uji RETRO-2');
    const chunk = new Uint8Array(12 + text.length);
    const dv = new DataView(chunk.buffer);
    dv.setUint32(0, text.length);
    chunk.set(new TextEncoder().encode('tEXt'), 4);
    chunk.set(text, 8);
    let crc = 0xffffffff;
    for (let i = 4; i < 8 + text.length; i++) {
      crc ^= chunk[i];
      for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
    dv.setUint32(8 + text.length, (crc ^ 0xffffffff) >>> 0);
    const iend = src.length - 12;
    files = [new File([src.slice(0, iend), chunk, src.slice(iend)], 'uji-exif.png', { type: 'image/png' })];
  } else if (slug === 'ico-to-png') {
    const pngBytes = new Uint8Array(await png.arrayBuffer());
    const head = new DataView(new ArrayBuffer(6 + 16));
    head.setUint16(2, 1, true); head.setUint16(4, 1, true);
    head.setUint8(6, 0); head.setUint8(7, 0);
    head.setUint16(10, 1, true); head.setUint16(12, 32, true);
    head.setUint32(14, pngBytes.length, true); head.setUint32(18, 22, true);
    files = [new File([head.buffer, pngBytes], 'uji.ico', { type: 'image/x-icon' })];
  }
  const input = document.querySelector('.imgtool input[type=file]');
  const dt = new DataTransfer(); files.forEach((f) => dt.items.add(f));
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  return files.map((f) => f.name + ':' + f.size);
})`;

// Snapshot teks halaman untuk manifest (aman bila elemen belum ada).
const SNAPSHOT = `(() => {
  const root = document.querySelector('.imgtool');
  const text = (sel) => root?.querySelector(sel)?.textContent?.trim() ?? '';
  return {
    readout: text('.preview-readout'),
    statusText: text('.status'),
    previewState: root?.querySelector('.preview')?.dataset.state ?? '',
    previewHidden: root ? root.querySelector('.preview').hidden : true,
    outputs: root ? root.querySelectorAll('.outputs a[download]').length : 0,
    scrollY: Math.round(window.scrollY),
  };
})()`;

// Scroll workspace ke tampilan, menghormati header sticky/fixed bila ada.
// state=result: jangkar ke status/outputs bila keduanya di bawah lipatan,
// supaya panel hasil benar-benar terlihat di screenshot.
const scrollExpr = (state) => `(() => {
  const root = document.querySelector('.imgtool');
  if (!root) return -1;
  let headerH = 0;
  document.querySelectorAll('header, nav, div.sticky').forEach((h) => {
    const cs = getComputedStyle(h);
    if (cs.position === 'fixed' || cs.position === 'sticky') headerH = Math.max(headerH, h.getBoundingClientRect().height);
  });
  const topOf = (el) => el.getBoundingClientRect().top + window.scrollY;
  let target = topOf(root) - headerH - 12;
  if (${JSON.stringify(state)} === 'result') {
    const anchor = root.querySelector('.outputs')?.children.length ? root.querySelector('.outputs') : root.querySelector('.status');
    if (anchor && topOf(anchor) > target + window.innerHeight * 0.55) {
      target = topOf(anchor) - headerH - window.innerHeight * 0.45;
    }
  }
  if (${JSON.stringify(state)} === 'result') {
    document.querySelectorAll('#job-dock button').forEach((b) => {
      if (b.textContent.trim() === 'Tutup') b.click();
    });
  }
  window.scrollTo({ top: Math.max(0, target), behavior: 'instant' });
  return Math.round(window.scrollY);
})()`;

async function settle() {
  await evalJs(`(async () => {
    await document.fonts.ready.catch(() => {});
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  })()`).catch(() => {});
  await sleep(300);
}

const manifest = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  dist: DIST,
  outDir: opts.out,
  viewports: Object.fromEntries(opts.viewports.map((v) => [v, VIEWPORTS[v]])),
  states: opts.states,
  tools: slugs,
  entries: [],
  summary: { total: 0, ok: 0, failed: 0 },
};
function writeManifest() {
  manifest.summary = {
    total: manifest.entries.length,
    ok: manifest.entries.filter((e) => e.status === 'ok').length,
    failed: manifest.entries.filter((e) => e.status === 'failed').length,
  };
  writeFileSync(join(opts.out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
}

async function capture(slug, viewport, state, note = '') {
  await evalJs(scrollExpr(state));
  await settle();
  const snap = await evalJs(SNAPSHOT);
  const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
  const data = shot.result?.data;
  if (!data) throw new Error('captureScreenshot tanpa data: ' + JSON.stringify(shot).slice(0, 300));
  const file = `${slug}-${viewport}-${state}.png`;
  const path = join(opts.out, file);
  const buf = Buffer.from(data, 'base64');
  writeFileSync(path, buf);
  const entry = {
    slug, viewport, state, file, path, status: 'ok',
    width: VIEWPORTS[viewport].width, height: VIEWPORTS[viewport].height,
    bytes: buf.length,
    readout: snap.readout, statusText: snap.statusText,
    previewState: snap.previewState, previewHidden: snap.previewHidden,
    outputs: snap.outputs, scrollY: snap.scrollY,
    consoleErrors: [...consoleErrors],
    ...(note ? { note } : {}),
  };
  manifest.entries.push(entry);
  writeManifest();
  console.log(`OK   ${file} (${buf.length} B) readout="${snap.readout}" status="${snap.statusText}"`);
  return entry;
}

async function failEntry(slug, viewport, state, error) {
  const snap = await evalJs(SNAPSHOT).catch(() => ({ readout: '', statusText: '', previewState: '', previewHidden: true, outputs: 0, scrollY: 0 }));
  manifest.entries.push({
    slug, viewport, state,
    file: `${slug}-${viewport}-${state}.png`,
    path: join(opts.out, `${slug}-${viewport}-${state}.png`),
    status: 'failed', error: String(error?.message || error),
    readout: snap.readout, statusText: snap.statusText,
    previewState: snap.previewState, previewHidden: snap.previewHidden,
    outputs: snap.outputs, scrollY: snap.scrollY,
    consoleErrors: [...consoleErrors],
  });
  writeManifest();
  console.log(`FAIL ${slug}-${viewport}-${state}: ${error?.message || error}`);
}

async function runToolViewport(slug, viewport) {
  const vp = VIEWPORTS[viewport];
  consoleErrors = [];
  await send('Emulation.setDeviceMetricsOverride', vp);
  await send('Page.navigate', { url: `${BASE}/tools/${slug}/` });
  await waitFor(`document.readyState === 'complete'`, 20000, 'load ' + slug);
  await waitFor(`document.querySelector('.imgtool')`, 10000, 'imgtool ' + slug);
  await sleep(600);

  if (opts.states.includes('empty')) await capture(slug, viewport, 'empty');
  if (!opts.states.includes('loaded') && !opts.states.includes('result')) return;

  const made = await evalJs(`${MAKE_FILES}(${JSON.stringify(slug)})`);
  if (AUTO_RUN.includes(slug)) {
    // Auto-run tidak pernah menandai pratinjau 'ready' sebelum selesai
    // (dataset.state tetap 'loading', lalu panel disembunyikan): keadaan
    // loaded = thumbnail + readout nama berkas sesaat sesudah memilih,
    // sebelum debounce auto-run 350 ms + proses selesai.
    await waitFor(
      `!document.querySelector('.preview').hidden && document.querySelector('.preview-readout').textContent.length > 0`,
      15000, 'loaded auto-run ' + slug,
    );
    if (opts.states.includes('loaded')) {
      await capture(slug, viewport, 'loaded', `auto-run: thumbnail sesudah memilih berkas (${made.join(', ')}), sebelum hasil otomatis`);
    }
  } else {
    await waitFor(`document.querySelector('.preview').dataset.state === 'ready'`, 45000, 'pratinjau siap ' + slug);
    if (opts.states.includes('loaded')) await capture(slug, viewport, 'loaded');
  }
  if (!opts.states.includes('result')) return;

  if (!AUTO_RUN.includes(slug)) {
    const hasRun = await evalJs(`!!document.querySelector('.imgtool .run')`);
    if (!hasRun) throw new Error('tombol Proses (.run) tidak ditemukan');
    await evalJs(`document.querySelector('.imgtool .run').click()`);
  }
  await waitFor(
    `document.querySelector('.imgtool .status').textContent.startsWith('Selesai')`,
    90000, 'proses selesai ' + slug,
  );
  await sleep(400);
  const entry = await capture(slug, viewport, 'result');
  if (entry.outputs < 1) throw new Error(`status Selesai tetapi tidak ada unduhan di .outputs (screenshot tetap disimpan)`);
}

try {
  await new Promise((res, rej) => {
    const to = setTimeout(() => rej(new Error('devtools timeout')), 20000);
    proc.stderr.on('data', (d) => { if (String(d).includes('DevTools listening')) { clearTimeout(to); res(); } });
    proc.on('exit', (code) => { clearTimeout(to); rej(new Error(`chromium keluar dini (code ${code})`)); });
  });
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return; }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
      const text = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 500);
      if (consoleErrors.length < 20) consoleErrors.push(text || '(console.error tanpa teks)');
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const text = msg.params?.exceptionDetails?.exception?.description || msg.params?.exceptionDetails?.text || 'exception';
      if (consoleErrors.length < 20) consoleErrors.push(String(text).slice(0, 500));
    } else if (msg.method === 'Log.entryAdded' && msg.params?.entry?.level === 'error') {
      if (consoleErrors.length < 20) consoleErrors.push(String(msg.params.entry.text).slice(0, 500));
    } else if (msg.method === 'Fetch.requestPaused') {
      // Tanpa jaringan eksternal: hanya origin lokal + blob/data yang lewat.
      const { requestId, request } = msg.params;
      const local = request.url.startsWith(BASE) || request.url.startsWith('blob:') || request.url.startsWith('data:');
      send(local ? 'Fetch.continueRequest' : 'Fetch.failRequest',
        local ? { requestId } : { requestId, errorReason: 'BlockedByClient' }).catch(() => {});
      if (!local && consoleErrors.length < 20) consoleErrors.push(`request eksternal diblokir: ${request.url.slice(0, 200)}`);
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });

  for (const slug of slugs) {
    for (const viewport of opts.viewports) {
      try {
        await runToolViewport(slug, viewport);
      } catch (e) {
        // Catat keadaan yang diminta tetapi belum tertangkap untuk
        // slug/viewport ini, lalu lanjut ke berikutnya.
        for (const state of opts.states) {
          const done = manifest.entries.some((en) => en.slug === slug && en.viewport === viewport && en.state === state);
          if (!done) await failEntry(slug, viewport, state, e);
        }
        // Keadaan result yang tertangkap tetapi tanpa unduhan: tandai gagal.
        const resultEntry = manifest.entries.find((en) => en.slug === slug && en.viewport === viewport && en.state === 'result' && en.status === 'ok');
        if (resultEntry && resultEntry.outputs < 1) {
          resultEntry.status = 'failed';
          resultEntry.error = String(e.message || e);
          writeManifest();
        }
      }
    }
  }
} finally {
  writeManifest();
  try { ws?.close(); } catch { /* abaikan */ }
  proc.kill();
  server.close();
  rmSync(profileDir, { recursive: true, force: true });
}

const { total, ok, failed } = manifest.summary;
console.log(`SCREENSHOT ${ok}/${total} ok, ${failed} gagal — manifest: ${join(opts.out, 'manifest.json')}`);
process.exit(failed ? 1 : 0);
