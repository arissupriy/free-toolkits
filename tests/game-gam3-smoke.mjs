// Smoke CDP GAM-3 dua konteks browser sungguhan di atas dist +
// handler Worker API asli (D1 mock SQLite in-process, Turnstile
// di-stub di permukaan auth — widget nyata UNVERIFIED sampai
// milestone): buat akun di A, pairing ke B, sync, konflik dipilih
// pemain, antre offline, halaman akun ekspor/hapus berjenjang
// sampai hapus akun. CSP _headers diterapkan server smoke persis
// aturan produksi (auth longgar terbatas, lain ketat).
// Screenshot: ~/workspace/design-screenshots/game-gam3/
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import {
  readFileSync, existsSync, writeFileSync, mkdirSync, statSync,
} from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import worker from '../worker/api-core.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/game-gam3');
mkdirSync(SHOTS, { recursive: true });
if (!existsSync(join(DIST, 'akun/index.html'))) {
  console.error('dist/akun tidak ada — build dulu.');
  process.exit(1);
}

// --- Server: dist + /api/* ke handler Worker asli ---
const db = new DatabaseSync(':memory:');
db.exec(readFileSync(join(ROOT, 'worker/migrations/0001_init.sql'), 'utf8'));
const stmt = (sql, p = []) => ({
  bind: (...x) => stmt(sql, x),
  first: async () => db.prepare(sql).get(...p) ?? null,
  all: async () => ({ results: db.prepare(sql).all(...p) }),
  run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...p).changes) } }),
});
const env = {
  DB: { prepare: (sql) => stmt(sql), batch: async (ss) => { for (const s of ss) await s.run(); } },
  SYNC_PEPPER: 'pepper-smoke-lokal',
  TURNSTILE_DEV_BYPASS: '1',
  TURNSTILE_SITE_KEY: 'sitekey-smoke',
  ASSETS: { fetch: async () => new Response('aset') },
};
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json',
  '.ico': 'image/x-icon', '.txt': 'text/plain', '.xml': 'application/xml',
  '.jpg': 'image/jpeg', '.woff2': 'font/woff2',
};
const CSP_KETAT = "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self' blob: data:; font-src 'self' data:; frame-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'";
const CSP_AUTH = CSP_KETAT
  .replace("'wasm-unsafe-eval';", "'wasm-unsafe-eval' https://challenges.cloudflare.com;")
  .replace("frame-src 'self' blob:;", "frame-src 'self' blob: https://challenges.cloudflare.com;");
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/api/')) {
    const body = ['GET', 'HEAD'].includes(req.method) ? undefined
      : await new Promise((r) => {
        const potongan = [];
        req.on('data', (c) => potongan.push(c));
        req.on('end', () => r(Buffer.concat(potongan)));
      });
    const asal = `http://${req.headers.host}`;
    const respons = await worker.fetch(new Request(asal + req.url, {
      method: req.method, headers: req.headers, body,
    }), env);
    res.writeHead(respons.status, Object.fromEntries(respons.headers));
    res.end(Buffer.from(await respons.arrayBuffer()));
    return;
  }
  let path = decodeURIComponent(url.pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = join(DIST, normalize(path));
  if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) {
    res.writeHead(404); return res.end('404');
  }
  const auth = path.startsWith('/akun/') || path.startsWith('/tools/ular-klasik/');
  res.writeHead(200, {
    'Content-Type': MIME[extname(file)] || 'application/octet-stream',
    'Content-Security-Policy': auth ? CSP_AUTH : CSP_KETAT,
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

// --- CDP dua konteks ---
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const port = 12600 + Math.floor(Math.random() * 200);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu',
  `--remote-debugging-port=${port}`, '--window-size=1280,1000', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] });
await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('devtools timeout')), 20000);
  proc.stderr.on('data', (d) => {
    if (String(d).includes('DevTools listening')) { clearTimeout(to); res(); }
  });
});
const versi = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
const ws = new WebSocket(versi.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0;
const pending = new Map();
const consoleErrors = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 300));
  }
  if (m.method === 'Page.javascriptDialogOpening') {
    void kirim('Page.handleJavaScriptDialog', { accept: true }, m.sessionId);
  }
};
function kirim(method, params = {}, sessionId) {
  return new Promise((resolve) => {
    const id = ++seq;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
}
const STUB_TURNSTILE = `window.turnstile = {
  render(el, opsi) { el.textContent = '[verifikasi anti-bot]';
    setTimeout(() => opsi.callback('token-smoke'), 30); return 'w1'; },
  reset() {}, remove() {},
};`;
async function buatKonteks(lebar, tinggi) {
  const { result: { browserContextId } } = await kirim('Target.createBrowserContext');
  const { result: { targetId } } = await kirim('Target.createTarget',
    { url: 'about:blank', browserContextId });
  const { result: { sessionId } } = await kirim('Target.attachToTarget',
    { targetId, flatten: true });
  const send = (method, params) => kirim(method, params, sessionId);
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride',
    { width: lebar, height: tinggi, deviceScaleFactor: 2, mobile: lebar < 600 });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STUB_TURNSTILE });
  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate',
      { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) {
      throw new Error('eval: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 500));
    }
    return r.result?.result?.value;
  };
  return {
    send, evalJs,
    async buka(path) {
      await send('Page.navigate', { url: BASE + path });
      await tunggu(this, `document.readyState === 'complete'`, 10000, 'muat ' + path);
    },
    async shot(nama) {
      const cap = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(SHOTS, nama), Buffer.from(cap.result.data, 'base64'));
      console.log('screenshot', nama);
    },
  };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function tunggu(konteks, expr, maksMs = 9000, label = expr) {
  const mulai = Date.now();
  while (Date.now() - mulai < maksMs) {
    if (await konteks.evalJs(`Boolean(${expr})`)) return;
    await sleep(150);
  }
  const isiPanel = await konteks.evalJs(
    `document.querySelector('.gn-sync')?.textContent.slice(0, 400) ?? document.body.textContent.slice(0, 400)`)
    .catch(() => '?');
  throw new Error('timeout menunggu: ' + label + ' | panel: ' + isiPanel);
}
const klikTeks = (konteks, teks) => konteks.evalJs(
  `[...document.querySelectorAll('button')].find(b => b.textContent.includes(${JSON.stringify(teks)}) && !b.disabled)?.click(), true`);
let lolos = 0;
function cek(nama, kondisi) {
  if (!kondisi) throw new Error('GAGAL: ' + nama);
  lolos++;
  console.log('ok -', nama);
}

try {
  const A = await buatKonteks(1280, 1000);
  const B = await buatKonteks(390, 844);

  // A: buat akun dari panel game.
  await A.buka('/tools/ular-klasik/');
  await tunggu(A, `document.querySelector('.gn-sync')`, 9000, 'panel sync A');
  // Progres bermakna dulu: main sebentar lalu jeda (run tersimpan).
  await klikTeks(A, '▶ Main');
  await sleep(1500);
  await klikTeks(A, 'Jeda');
  await sleep(400);
  await A.evalJs(`[...document.querySelectorAll('button')]
    .find(b => b.textContent.trim() === 'Lanjut')?.click()`);
  await sleep(300);
  await A.evalJs(`document.querySelector('.gn-sync').scrollIntoView({block:'center'})`);
  await sleep(400);
  await klikTeks(A, 'Buat kode sinkronisasi');
  await tunggu(A, `[...document.querySelectorAll('button')].some(b => b.textContent.includes('Buat akun anonim'))`);
  await sleep(300);
  await klikTeks(A, 'Buat akun anonim');
  await tunggu(A, `document.querySelector('.gn-sync-kode strong')`, 9000, 'kode tampil');
  const kode = await A.evalJs(`document.querySelector('.gn-sync-kode strong').textContent`);
  cek('kode sinkronisasi tampil tergrup', /^([0-9A-Z]{4}-){7}[0-9A-Z]{4}$/.test(kode));
  await A.evalJs(`document.querySelector('.gn-sync').scrollIntoView({block:'center'})`); await sleep(400);
  await A.shot('01-desktop-kode-baru.png');
  await klikTeks(A, 'Sudah kusimpan, lanjut');
  await tunggu(A, `document.querySelector('.gn-sync-status').textContent.includes('Tersinkron')`,
    9000, 'A tersinkron');
  cek('A tersinkron, save naik ke server',
    db.prepare('SELECT COUNT(*) AS n FROM saves').get().n === 1);
  await A.shot('02-desktop-tersinkron.png');

  // A: kode pairing -> B masuk (mobile).
  await klikTeks(A, 'Hubungkan perangkat lain');
  await sleep(300);
  await klikTeks(A, 'Buat kode pairing');
  await tunggu(A, `document.querySelector('.gn-sync-kode strong')?.textContent.length === 11`,
    9000, 'kode pairing');
  const pair = await A.evalJs(`document.querySelector('.gn-sync-kode strong').textContent`);
  cek('kode pairing 5-5 + hitung mundur',
    /^[0-9A-Z]{5}-[0-9A-Z]{5}$/.test(pair)
    && await A.evalJs(`document.querySelector('.gn-sync-hitung').textContent.includes(':')`));

  await B.buka('/tools/ular-klasik/');
  await tunggu(B, `document.querySelector('.gn-sync')`, 9000, 'panel sync B');
  const overflowB = await B.evalJs(
    `document.documentElement.scrollWidth <= 390`);
  cek('mobile 390 tanpa overflow horizontal', overflowB);
  await B.evalJs(`document.querySelector('.gn-sync').scrollIntoView({block:'center'})`); await sleep(400);
  await B.shot('03-mobile-belum-masuk.png');
  await B.evalJs(`window.scrollTo(0,0)`); await sleep(300);
  await klikTeks(B, 'Punya kode? Masuk');
  await B.evalJs(`document.querySelector('.gn-sync input').value = ${JSON.stringify(pair)}`);
  await sleep(300);
  await klikTeks(B, 'Masuk');
  await tunggu(B, `document.querySelector('.gn-sync-status').textContent.includes('Tersinkron')`,
    9000, 'B tersinkron via pairing');
  cek('B masuk via pairing + tersinkron', true);
  const sentuh = await B.evalJs(
    `[...document.querySelectorAll('.gn-sync button')].filter(b => b.offsetParent)
      .map(b => b.getBoundingClientRect().height)`);
  cek('tombol panel mobile ≥44px', sentuh.length > 0 && sentuh.every((h) => h >= 44));
  await B.evalJs(`document.querySelector('.gn-sync').scrollIntoView({block:'center'})`); await sleep(400);
  await B.shot('04-mobile-tersinkron.png');

  // Konflik: B sync manual (versi naik), A sync manual dari base basi.
  await klikTeks(B, 'Sinkronkan sekarang');
  await sleep(700);
  await klikTeks(A, 'Sinkronkan sekarang');
  await tunggu(A, `document.querySelector('.gn-sync-pilih')`, 9000, 'kartu konflik A');
  cek('konflik tampil dua kartu pilihan',
    await A.evalJs(`document.querySelectorAll('.gn-sync-kartu-pilih').length === 2`));
  await A.evalJs(`[...document.querySelectorAll('button')]
    .find(b => b.textContent.trim() === 'Ganti mode')?.click()`);
  await sleep(400);
  await A.evalJs(`document.querySelector('.gn-sync').scrollIntoView({block:'center'})`); await sleep(400);
  await A.shot('05-desktop-konflik.png');
  await klikTeks(A, 'Pakai yang tersinkron');
  await tunggu(A, `document.querySelector('.gn-sync-status').textContent.includes('Tersinkron')`,
    9000, 'konflik selesai pilihan pemain');
  cek('konflik selesai atas pilihan pemain', true);

  // Antre offline di B, lalu online terkirim.
  await B.send('Network.emulateNetworkConditions',
    { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await klikTeks(B, 'Sinkronkan sekarang');
  await tunggu(B, `document.querySelector('.gn-sync-status').textContent.includes('antre')`,
    9000, 'antre offline B');
  cek('offline: status antre terbaca', true);
  await B.send('Network.emulateNetworkConditions',
    { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await klikTeks(B, 'Sinkronkan sekarang');
  await tunggu(B, `document.querySelector('.gn-sync-status').textContent.includes('Tersinkron')`,
    9000, 'online terkirim B');
  cek('online lagi: antrean terkirim', true);

  // Halaman akun A: daftar save + ekspor ada + hapus berjenjang.
  await A.buka('/akun/');
  await tunggu(A, `document.body.textContent.includes('Save tersinkron')`, 9000, 'halaman akun');
  cek('halaman akun: save Ular terdaftar',
    await A.evalJs(`document.body.textContent.includes('Ular Klasik')`));
  cek('halaman akun: copy retensi jujur',
    await A.evalJs(`document.body.textContent.includes('90 hari')
      && document.body.textContent.includes('Time Travel')`));
  await A.shot('06-desktop-akun.png');
  await klikTeks(A, 'Hapus save ini');
  await tunggu(A, `document.body.textContent.includes('Belum ada save tersinkron')`,
    9000, 'hapus satu save');
  cek('hapus berjenjang 1: satu save', true);
  await klikTeks(A, 'Hapus akun…');
  await A.evalJs(`document.querySelector('.gn-akun input').value = ${JSON.stringify(kode)}`);
  await klikTeks(A, 'Hapus akun permanen');
  await tunggu(A, `document.body.textContent.includes('Belum masuk')`, 9000, 'akun terhapus');
  cek('hapus berjenjang 3: akun + data server musnah',
    db.prepare('SELECT COUNT(*) AS n FROM users').get().n === 0
    && db.prepare('SELECT COUNT(*) AS n FROM saves').get().n === 0);
  await A.shot('07-desktop-akun-terhapus.png');

  cek('nol console exception', consoleErrors.length === 0);
  console.log(`\nSMOKE GAM-3 LULUS ${lolos} cek; screenshot di ${SHOTS}`);
} finally {
  ws.close();
  proc.kill();
  server.close();
}
