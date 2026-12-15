// Smoke CDP TAM-7: ekstrak-7z-rar + epub-reader di dist.
// Contoh RAR pohon/cari/pratinjau/unduh/ZIP, traversal
// ditolak, password salah/benar, EPUB contoh tema/slider/
// TOC/tepi/ekstrak, EPUB terskrip sandbox tak mengeksekusi,
// DRM+MOBI ditolak berpesan, sentuh >=44/primer >=52,
// overflow 390, 0 console error, 0 request eksternal.
// Screenshot ke ~/workspace/design-screenshots/ekspansi-fase6-tam7/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { buatRar4 } from '../src/lib/tambahan-pipeline/arsip.ts';
import { zipSync, strToU8 } from 'fflate';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase6-tam7');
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
       + ' ${rootSel} label.tw-unggah, ${rootSel} label.qr-unggah, ${rootSel} label.ex-pilih, ${rootSel} label.ep-pilih,'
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
  const r = await fetch(window.__unduh.href);
  const b = await r.blob();
  const buf = new Uint8Array(await b.arrayBuffer());
  return { nama: window.__unduh.nama, ukuran: b.size, tipe: b.type,
    awal: String.fromCharCode(...buf.slice(0, 8)) };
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
function buatEpub({ jahat = false, drm = false } = {}) {
  const babIsi = jahat
    ? '<h1>Bab Jahat</h1><script>window.__jahat=1;parent.__jahat=1</script>'
      + '<img src="https://evil.example/x.png" onerror="window.__jahat=2"><p>teks aman bab</p>'
    : '<h1>Bab Uji</h1><p>Isi bab uji yang aman.</p>';
  const berkas = {
    mimetype: [strToU8('application/epub+zip'), { level: 0 }],
    'META-INF/container.xml': strToU8('<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'),
    'OEBPS/content.opf': strToU8('<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Buku Uji Smoke</dc:title><dc:creator>Penguji</dc:creator><dc:language>id</dc:language></metadata><manifest><item id="b1" href="bab1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="b1"/></spine></package>'),
    'OEBPS/bab1.xhtml': strToU8(`<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Bab Uji</title></head><body>${babIsi}</body></html>`),
  };
  if (drm) berkas['META-INF/encryption.xml'] = strToU8(
    '<encryption xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><EncryptedData xmlns="http://www.w3.org/2001/04/xmlenc#"><EncryptionMethod Algorithm="http://ns.adobe.com/adept"/></EncryptedData></encryption>');
  return zipSync(berkas);
}

try {
  // ---- Ekstrak 7z/RAR ----
  await goto('/tools/ekstrak-7z-rar/', '[data-file-tool="ekstrak-7z-rar"]');
  await klik('[data-ex-contoh]');
  await waitFor(`document.querySelectorAll('[data-ex-pohon] .ex-baris').length >= 4`, 60000, 'pohon contoh');
  check('arsip contoh RAR pohon tampil', (await teks('[data-ex-ringkas]')).includes('entri'), await teks('[data-ex-ringkas]'));
  check('arsip unduh ZIP berlabel jumlah+ukuran', /Unduh 3 berkas terpilih sebagai ZIP/.test(await teks('[data-ex-zip]')), await teks('[data-ex-zip]'));
  await aturNilai('[data-ex-cari]', 'catatan');
  await sleep(400);
  check('arsip cari hidup menyaring', (await evalJs(`document.querySelector('[data-ex-pohon]').textContent.includes('catatan.md') && !document.querySelector('[data-ex-pohon]').textContent.includes('baca-dulu')`)));
  await aturNilai('[data-ex-cari]', '');
  await sleep(300);
  await evalJs(`[...document.querySelectorAll('[data-ex-pohon] .ex-nama')].find(b=>b.textContent.includes('halo.txt')).click()`);
  await waitFor(`document.querySelector('[data-ex-pratinjau-isi]').textContent.includes('Halo dari arsip RAR')`, 30000, 'pratinjau');
  check('arsip pratinjau teks', true);
  await evalJs(`window.__unduh=null`);
  await evalJs(`[...document.querySelectorAll('[data-ex-pohon] .ex-unduh')][0].click()`);
  await sleep(1200);
  let u = await unduhInfo();
  check('arsip unduh per berkas', Boolean(u?.nama) && u.ukuran > 0, JSON.stringify(u));
  await evalJs(`window.__unduh=null`); await klik('[data-ex-zip]'); await sleep(2000);
  u = await unduhInfo();
  check('arsip unduh ZIP terpilih asli', u?.nama === 'contoh-terpilih.zip' && u.awal.startsWith('PK'), JSON.stringify(u));
  // Traversal ditolak beralasan.
  await unggah('[data-ex-file]', 'jahat.rar',
    buatRar4([{ nama: '../evil.txt', isi: 'jahat' }, { nama: 'aman.txt', isi: 'aman' }]),
    'application/vnd.rar');
  await waitFor(`document.querySelector('[data-ex-pohon]').textContent.includes('ditolak')`, 30000, 'traversal');
  check('arsip traversal ditolak + aman tetap tampil',
    await evalJs(`document.querySelector('[data-ex-pohon]').textContent.includes('aman.txt')`));
  // Password: salah lalu benar.
  const dir = mkdtempSync(join(tmpdir(), 'tam7-smoke-'));
  writeFileSync(join(dir, 'rahasia.txt'), 'terkunci rapat');
  execFileSync('zip', ['-q', '-P', 'sandi123', join(dir, 'terkunci.zip'), 'rahasia.txt'], { cwd: dir });
  await unggah('[data-ex-file]', 'terkunci.zip', readFileSync(join(dir, 'terkunci.zip')), 'application/zip');
  await waitFor(`!document.querySelector('[data-ex-password]').hidden`, 30000, 'panel password');
  check('arsip terenkripsi meminta password lokal', true);
  await aturNilai('[data-ex-pw]', 'salah');
  await evalJs(`document.querySelector('[data-ex-password]').requestSubmit()`);
  await sleep(1500);
  check('arsip password salah berpesan jujur',
    (await teks('[data-ex-warn]')).includes('Password salah'), await teks('[data-ex-warn]'));
  await aturNilai('[data-ex-pw]', 'sandi123');
  await evalJs(`document.querySelector('[data-ex-password]').requestSubmit()`);
  await waitFor(`document.querySelector('[data-ex-pohon]').textContent.includes('rahasia.txt')`, 30000, 'password benar');
  check('arsip password benar membuka isi', true);
  let audit = await sentuhAudit('[data-file-tool="ekstrak-7z-rar"]', ['Pilih arsip', 'Unduh 1 berkas']);
  check('arsip sentuh >=44 primer >=52', audit.ok, JSON.stringify(audit.kecil));
  await setViewport(390, 844);
  check('arsip overflow 390 nol', await overflow390());
  await klik('[data-ex-contoh]');
  await waitFor(`document.querySelectorAll('[data-ex-pohon] .ex-baris').length >= 4`, 60000, 'pohon lagi');
  await shots('ekstrak-7z-rar', '[data-file-tool="ekstrak-7z-rar"]', '[data-ex-pohon]');

  // ---- EPUB reader ----
  await goto('/tools/epub-reader/', '[data-file-tool="epub-reader"]');
  await klik('[data-ep-contoh]');
  await waitFor(`!document.querySelector('[data-ep-baca]').hidden`, 30000, 'buku contoh');
  await sleep(800);
  check('epub contoh terbuka', (await teks('[data-ep-judul]')).includes('Buku Contoh'), await teks('[data-ep-meta]'));
  check('epub iframe sandbox tanpa allow-scripts',
    await evalJs(`(() => { const s = document.querySelector('[data-ep-frame]').getAttribute('sandbox') || '';
      return !s.includes('allow-scripts'); })()`));
  check('epub progres bab', (await teks('[data-ep-progres-teks]')).includes('bab 1 dari 3'));
  await klik('[data-ep-sesudah-tepi]'); await sleep(600);
  check('epub ketuk tepi kanan bab berikut', (await teks('[data-ep-bab-label]')).includes('2/3'), await teks('[data-ep-bab-label]'));
  await klik('[data-ep-sebelum]'); await sleep(600);
  check('epub tombol sebelum', (await teks('[data-ep-bab-label]')).includes('1/3'));
  await klik('[data-ep-tema="sepia"]'); await sleep(500);
  await aturNilai('[data-ep-huruf]', '130'); await sleep(500);
  check('epub tema+slider huruf', (await teks('[data-ep-huruf-nilai]')) === '130%');
  await klik('[data-ep-toc-toggle]'); await sleep(300);
  check('epub daftar isi lipat tampil',
    await evalJs(`!document.querySelector('[data-ep-toc]').hidden && document.querySelectorAll('.ep-toc-item').length === 3`));
  await evalJs(`document.querySelectorAll('.ep-toc-item')[2].click()`); await sleep(600);
  check('epub TOC lompat bab', (await teks('[data-ep-bab-label]')).includes('3/3'));
  check('epub ekstrak berlabel bab+ukuran', /Unduh .*\.txt · 3 bab · /.test(await teks('[data-ep-unduh]')), await teks('[data-ep-unduh]'));
  await evalJs(`window.__unduh=null`); await klik('[data-ep-unduh]'); await sleep(800);
  u = await unduhInfo();
  check('epub unduh TXT asli', u?.nama.endsWith('.txt') && u.ukuran > 200, JSON.stringify(u));
  await klik('[data-ep-format="html"]'); await sleep(300);
  check('epub format HTML label', (await teks('[data-ep-unduh]')).includes('.html'));
  audit = await sentuhAudit('[data-file-tool="epub-reader"]', ['Pilih EPUB', 'Unduh ']);
  check('epub sentuh >=44 primer >=52', audit.ok, JSON.stringify(audit.kecil));
  await setViewport(390, 844);
  check('epub overflow 390 nol', await overflow390());
  await klik('[data-ep-tema="terang"]'); await aturNilai('[data-ep-huruf]', '100'); await sleep(500);
  await evalJs(`document.querySelectorAll('.ep-toc-item')[0].click()`); await sleep(600);
  await shots('epub-reader', '[data-file-tool="epub-reader"]', '[data-ep-panggung]');
  // EPUB terskrip: script tidak mengeksekusi, eksternal tidak dimuat.
  await unggah('[data-ep-file]', 'jahat.epub', buatEpub({ jahat: true }), 'application/epub+zip');
  await waitFor(`document.querySelector('[data-ep-judul]').textContent.includes('Buku Uji')`, 30000, 'epub jahat');
  await sleep(1200);
  check('epub terskrip tidak mengeksekusi',
    await evalJs(`window.__jahat === undefined`));
  check('epub jahat teks aman tetap tampil di sandbox',
    await evalJs(`(document.querySelector('[data-ep-frame]').srcdoc || '').includes('teks aman bab')
      && !(document.querySelector('[data-ep-frame]').srcdoc || '').includes('evil.example')`));
  // DRM + MOBI ditolak berpesan.
  await unggah('[data-ep-file]', 'drm.epub', buatEpub({ drm: true }), 'application/epub+zip');
  await waitFor(`document.querySelector('[data-ep-warn]').textContent.includes('ber-DRM')`, 30000, 'drm');
  check('epub DRM ditolak berpesan', true);
  const mobi = new Uint8Array(80); mobi.set(new TextEncoder().encode('BOOKMOBI'), 60);
  await unggah('[data-ep-file]', 'buku.mobi', mobi, 'application/octet-stream');
  await waitFor(`document.querySelector('[data-ep-warn]').textContent.includes('MOBI/AZW3')`, 30000, 'mobi');
  check('epub MOBI dinyatakan tidak didukung', true);

  check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
  check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
} finally {
  console.log(`\n${results.filter(Boolean).length}/${results.length} smoke lolos`);
  try { ws.close(); } catch {}
  proc.kill(); server.close();
}
