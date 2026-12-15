// Smoke CDP Sprint TAM-4 (Fase 6): email-header-analyzer +
// shamir-secret di dist hasil build. Header: contoh verdict
// pass x4, linimasa hop+jeda, anomali fixture jahat, bukan-
// header ditolak, salin+unduh .md/.json. Shamir: kartu 5
// ber-QR, slider/stepper ambang, k pulih + k-1 gagal di UI,
// bagian rusak ditolak, salin per bagian, unduh .txt, hapus
// membersihkan, nol penyimpanan. Sentuh >=44/primer >=52,
// overflow 390, 0 console error, 0 request eksternal.
// Screenshot desktop+mobile berinteraksi ke
// ~/workspace/design-screenshots/ekspansi-fase6-tam4/.
// Safari/Firefox/perangkat nyata UNVERIFIED headless.
// Jalankan sesudah build: node tests/tam-tam4-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase6-tam4');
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
const port = 12100 + Math.floor(Math.random() * 200);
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
    await sleep(200);
  }
  throw new Error('timeout: ' + label);
}
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__salin = null; window.__unduh = null;
  try {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: (t) => { window.__salin = t; return Promise.resolve(); } },
    });
  } catch { /* clipboard asli */ }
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
const aturNilai = (sel, nilai) => evalJs(`(() => {
  const e = document.querySelector('${sel}');
  e.value = ${JSON.stringify(nilai)};
  e.dispatchEvent(new Event('input', { bubbles: true }));
  return e.value;
})()`);
const overflow390 = () => evalJs(`document.documentElement.scrollWidth <= 391`);
async function sentuhAudit(rootSel, primerAwal) {
  const daftar = await evalJs(
    `[...document.querySelectorAll(
       '${rootSel} button, ${rootSel} select, ${rootSel} input[type="range"],'
       + ' ${rootSel} label.tw-unggah, ${rootSel} label.qr-unggah,'
       + ' ${rootSel} input[type="number"], ${rootSel} input[type="text"]')]
       .filter((b) => !b.hidden && b.getBoundingClientRect().height > 0
         && b.offsetParent !== null)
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
  const buf = new Uint8Array(await (await fetch(window.__unduh.href)).arrayBuffer());
  return { nama: window.__unduh.nama, bytes: buf.length,
    magic: [...buf.slice(0, 4)],
    teks: new TextDecoder().decode(buf.slice(0, 400)) };
})()`);
const unduhDimensi = () => evalJs(`(async () => {
  if (!window.__unduh) return null;
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej;
    img.src = window.__unduh.href; });
  return { nama: window.__unduh.nama, w: img.naturalWidth, h: img.naturalHeight };
})()`);

// ---------- Email header ----------
const EH = '[data-file-tool="email-header-analyzer"]';
await setViewport(390, 844);
await goto('/tools/email-header-analyzer/', EH);
check('header contoh verdict pass x4 tercatat',
  await evalJs(`document.querySelectorAll('${EH} .eh-kartu-baik').length === 4`),
  await teks(`${EH} [data-eh-status]`));
check('header linimasa 3 hop + jeda antar-hop',
  await evalJs(`document.querySelectorAll('${EH} .eh-hop').length === 3`)
  && (await teks(`${EH} [data-eh-hops]`)).includes('jeda dari hop sebelumnya: 1 mnt 48 dtk')
  && (await teks(`${EH} [data-eh-total]`)).includes('2 mnt 12 dtk'));
check('header subjek encoded-word terdekode + tanpa anomali contoh',
  (await teks(`${EH} [data-eh-ringkas]`)).includes('Tagihan kartu kredit')
  && (await teks(`${EH} [data-eh-anomali]`)).includes('Tidak ada anomali'));
check('header petunjuk Gmail/Outlook + label bukan live',
  (await teks(`${EH}`)).includes('Tampilkan asli')
  && (await teks(`${EH}`)).includes('bukan verifikasi live'));
await shots('email-header-analyzer', EH, '[data-eh-verdict]');
const sentuhEh = await sentuhAudit(EH, ['Unduh laporan']);
check('header sentuh >=44 primer >=52', sentuhEh.ok,
  JSON.stringify(sentuhEh.kecil));
check('header overflow 390 nol', await overflow390());
await klik(`${EH} [data-eh-salin]`);
await sleep(300);
check('header salin laporan jujur bukan DNS live',
  await evalJs(`window.__salin?.includes('bukan verifikasi DNS live')`));
await evalJs(`window.__unduh = null`);
await klik(`${EH} [data-eh-unduh-md]`);
await sleep(500);
const unduhEh = await unduhInfo();
check('header unduh laporan .md', unduhEh?.nama === 'laporan-header-email.md'
  && unduhEh.teks.includes('Laporan Analisis Header Email'));
await evalJs(`window.__unduh = null`);
await klik(`${EH} [data-eh-unduh-json]`);
await sleep(500);
const unduhEhJson = await unduhInfo();
check('header unduh .json', unduhEhJson?.nama === 'laporan-header-email.json'
  && unduhEhJson.teks.includes('bukan verifikasi DNS live'));
await aturNilai(`${EH} [data-eh-teks]`, [
  'Received: by mx.korban.example with ESMTPS id a; Tue, 08 Dec 2026 09:00:00 +0700',
  'Received: from palsu.example by mx.korban.example with SMTP id b; Tue, 08 Dec 2026 10:00:00 +0700',
  'Authentication-Results: mx.korban.example; spf=fail smtp.mailfrom=x@palsu.example; dmarc=fail header.from=bank.example',
  'From: Bank <info@bank.example>', 'Reply-To: <balas@palsu.example>',
  'To: korban@korban.example', 'Subject: Verifikasi',
  'Date: Tue, 08 Dec 2026 09:59:00 +0700', 'Message-ID: <x@palsu.example>',
].join('\n'));
await sleep(500);
check('header fixture jahat: verdict buruk + anomali jam mundur/Reply-To',
  await evalJs(`document.querySelectorAll('${EH} .eh-kartu-buruk').length >= 2`)
  && (await teks(`${EH} [data-eh-anomali]`)).includes('Jam mundur')
  && (await teks(`${EH} [data-eh-anomali]`)).includes('Reply-To'));
await aturNilai(`${EH} [data-eh-teks]`, 'halo dunia ini bukan header');
await sleep(400);
check('header bukan-header ditolak berpetunjuk',
  (await teks(`${EH} [data-eh-status]`)).includes('belum terlihat seperti header'));
await klik(`${EH} [data-eh-contoh]`);
await sleep(400);
check('header contoh dimuat lagi', (await teks(`${EH} [data-eh-status]`)).includes('17 header'));

// ---------- Shamir ----------
const SS = '[data-file-tool="shamir-secret"]';
await goto('/tools/shamir-secret/', SS);
await waitFor(`document.querySelectorAll('${SS} .ss-kartu').length === 5`,
  20000, 'kartu shamir contoh');
check('shamir contoh 5 kartu bernomor + QR per bagian',
  await evalJs(`document.querySelectorAll('${SS} .ss-qr').length === 5
    && document.querySelector('${SS} .ss-kartu-judul').textContent.includes('Bagian 1 dari 5')`));
check('shamir visualisasi ambang 3-dari-5 menyala',
  await evalJs(`document.querySelectorAll('${SS} .ss-titik-nyala').length === 3`)
  && (await teks(`${SS} [data-ss-ambang-teks]`)).includes('3 dari 5'));
await shots('shamir-secret', SS, '[data-ss-kartu]');
const sentuhSs = await sentuhAudit(SS, ['Pecah jadi', 'Unduh 5 bagian', 'Pulihkan rahasia']);
check('shamir sentuh >=44 primer >=52', sentuhSs.ok,
  JSON.stringify(sentuhSs.kecil.slice(0, 5)));
check('shamir overflow 390 nol', await overflow390());
// Simulator: k pulih, k-1 gagal (bukti UI).
await klik(`${SS} [data-ss-sim-k]`);
await klik(`${SS} [data-ss-pulih]`);
await sleep(400);
check('shamir simulator k bagian pulih persis',
  await evalJs(`document.querySelector('${SS} [data-ss-hasil]').value
    === 'contoh-rahasia-jangan-dipakai-untuk-asli-1234'`),
  await teks(`${SS} [data-ss-sim-status]`));
await klik(`${SS} [data-ss-sim-km1]`);
await klik(`${SS} [data-ss-pulih]`);
await sleep(400);
check('shamir simulator k-1 gagal, hasil kosong',
  await evalJs(`document.querySelector('${SS} [data-ss-hasil]').value === ''`)
  && (await teks(`${SS} [data-ss-sim-status]`)).includes('2 dari 3'));
// Bagian rusak ditolak.
await evalJs(`(() => {
  const sim = document.querySelector('${SS} [data-ss-sim]');
  const kartu = document.querySelector('${SS} .ss-bagian-teks').textContent;
  sim.value = kartu.slice(0, -1) + (kartu.endsWith('0') ? '1' : '0');
})()`);
await klik(`${SS} [data-ss-pulih]`);
await sleep(300);
check('shamir bagian checksum rusak ditolak',
  (await teks(`${SS} [data-ss-sim-status]`)).includes('checksum'));
// Slider/stepper non-gesture + peringatan k=1.
await klik(`${SS} [data-ss-n-tambah]`);
await klik(`${SS} [data-ss-k-kurang]`);
await klik(`${SS} [data-ss-k-kurang]`);
await sleep(300);
check('shamir stepper n/k + peringatan k=1 tampil',
  (await teks(`${SS} [data-ss-n-angka]`)) === '6'
  && (await teks(`${SS} [data-ss-k-angka]`)) === '1'
  && await evalJs(`!document.querySelector('${SS} [data-ss-k1]').hidden`));
await aturNilai(`${SS} [data-ss-n]`, '5');
await aturNilai(`${SS} [data-ss-k]`, '3');
await aturNilai(`${SS} [data-ss-rahasia]`, 'rahasia-uji-smoke-987');
await klik(`${SS} [data-ss-pecah]`);
await waitFor(`document.querySelectorAll('${SS} .ss-kartu').length === 5`,
  20000, 'kartu shamir uji');
await klik(`${SS} [data-ss-sim-k]`);
await klik(`${SS} [data-ss-pulih]`);
await sleep(400);
check('shamir rahasia kustom pulih dari k bagian',
  await evalJs(`document.querySelector('${SS} [data-ss-hasil]').value
    === 'rahasia-uji-smoke-987'`));
// Salin per bagian + unduh semua.
await evalJs(`window.__salin = null`);
await evalJs(`document.querySelector('${SS} .ss-salin').click()`);
await sleep(300);
check('shamir salin per bagian FTKS1',
  await evalJs(`window.__salin?.startsWith('FTKS1.3.5.1.')`));
await evalJs(`window.__unduh = null`);
await klik(`${SS} [data-ss-unduh]`);
await sleep(500);
const unduhSs = await unduhInfo();
check('shamir unduh semua bagian .txt berlabel pisahkan',
  /^bagian-shamir-set-[0-9a-f]{8}\.txt$/.test(unduhSs?.nama ?? '')
  && unduhSs.teks.includes('Simpan tiap bagian terpisah'),
  unduhSs?.nama);
check('shamir nol penyimpanan rahasia (hanya kunci shell free.*)',
  await evalJs(`(() => {
    const semua = [...Object.keys(localStorage), ...Object.keys(sessionStorage)];
    const isi = semua.map((k) => localStorage.getItem(k) ?? sessionStorage.getItem(k) ?? '').join(' ');
    return semua.every((k) => k.startsWith('free.'))
      && !isi.includes('rahasia-uji-smoke-987') && !isi.includes('FTKS1');
  })()`));
await klik(`${SS} [data-ss-hapus]`);
await sleep(500);
check('shamir hapus membersihkan rahasia+kartu+simulator',
  await evalJs(`document.querySelector('${SS} [data-ss-rahasia]').value === ''
    && document.querySelectorAll('${SS} .ss-kartu').length === 0
    && document.querySelector('${SS} [data-ss-sim]').value === ''`));

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
console.log(`\n${results.filter(Boolean).length}/${results.length} smoke TAM-4 lolos; screenshot di ${SHOTS}`);
ws.close();
proc.kill();
server.close();
