// Benchmark bertanggal ber-perangkat: mengukur operasi nyata di Chromium
// headless pada mesin ini, menulis src/data/benchmark.json untuk halaman
// /benchmark/. Jalankan manual: node scripts/benchmark.mjs
// Hasil adalah potret SATU perangkat pada SATU tanggal — bukan klaim
// kecepatan umum dan bukan perbandingan dengan situs lain.
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cpus, totalmem, platform, arch } from 'node:os';
import { createServer } from 'node:http';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
if (!existsSync(CHROME)) { console.error('Chromium headless tidak ditemukan: ' + CHROME); process.exit(2); }
const chromeVersion = execFileSync(CHROME, ['--version'], { encoding: 'utf8' }).trim();

// Operasi diukur di dalam halaman: median dari N jalan sesudah 1 pemanasan.
// pdf-lib disuntikkan dari node_modules (versi sama dengan yang dipakai situs).
const pdfLib = readFileSync(join(root, 'node_modules/pdf-lib/dist/pdf-lib.min.js'), 'utf8');
const pdfLibVersion = JSON.parse(readFileSync(join(root, 'node_modules/pdf-lib/package.json'), 'utf8')).version;

const OPS = `(async () => {
  const median = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
  async function ukur(n, fn) {
    await fn(); // pemanasan, tidak dihitung
    const ts = [];
    for (let i = 0; i < n; i++) { const t0 = performance.now(); await fn(); ts.push(performance.now() - t0); }
    return { medianMs: Math.round(median(ts) * 10) / 10, runs: ts.map((t) => Math.round(t * 10) / 10) };
  }
  const hasil = [];
  // SHA-256 berkas 10 MB (WebCrypto, sama seperti tool hash)
  const data10 = new Uint8Array(10 * 1024 * 1024);
  for (let i = 0; i < data10.length; i += 4096) data10[i] = i % 251;
  hasil.push({ id: 'sha256-10mb', ...(await ukur(5, () => crypto.subtle.digest('SHA-256', data10))) });
  // AES-GCM enkripsi 5 MB (WebCrypto, sama seperti tool enkripsi)
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data5 = data10.subarray(0, 5 * 1024 * 1024);
  hasil.push({ id: 'aesgcm-5mb', ...(await ukur(5, () => crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data5))) });
  // Encode JPEG foto 4000x3000 kualitas 0,8 (canvas, sama seperti kompres gambar)
  const cv = document.createElement('canvas'); cv.width = 4000; cv.height = 3000;
  const ctx = cv.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 4000, 3000);
  grad.addColorStop(0, '#2563eb'); grad.addColorStop(0.5, '#db2777'); grad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 4000, 3000);
  for (let i = 0; i < 400; i++) { ctx.fillStyle = 'hsl(' + (i * 37 % 360) + ',70%,50%)'; ctx.beginPath(); ctx.arc((i * 613) % 4000, (i * 389) % 3000, 40 + (i % 90), 0, 7); ctx.fill(); }
  let jpegBytes = 0;
  hasil.push({ id: 'jpeg-4000x3000', ...(await ukur(5, () => new Promise((res) => cv.toBlob((b) => { jpegBytes = b.size; res(); }, 'image/jpeg', 0.8)))) , jpegBytes });
  // Format JSON ~5 MB (parse + stringify indentasi 2, sama seperti json-format)
  const obj = { items: Array.from({ length: 60000 }, (_, i) => ({ id: i, nama: 'item-' + i, nilai: i * 1.5, aktif: i % 2 === 0 })) };
  const jsonText = JSON.stringify(obj);
  hasil.push({ id: 'json-format', jsonBytes: jsonText.length, ...(await ukur(5, async () => { JSON.stringify(JSON.parse(jsonText), null, 2); })) });
  // Gabung 2 PDF x 50 halaman (pdf-lib, sama seperti merge-pdf)
  const { PDFDocument } = window.PDFLib;
  async function buatPdf(halaman) {
    const doc = await PDFDocument.create();
    for (let i = 0; i < halaman; i++) { const p = doc.addPage([595, 842]); p.drawText('Halaman ' + (i + 1), { x: 50, y: 780, size: 14 }); }
    return doc.save();
  }
  const pdfA = await buatPdf(50), pdfB = await buatPdf(50);
  hasil.push({ id: 'pdf-merge-100', pdfBytes: pdfA.length + pdfB.length, ...(await ukur(3, async () => {
    const a = await PDFDocument.load(pdfA); const b = await PDFDocument.load(pdfB);
    const pages = await a.copyPages(b, b.getPageIndices());
    pages.forEach((p) => a.addPage(p));
    await a.save();
  })) });
  return hasil;
})()`;

// Halaman http://127.0.0.1 = secure context, jadi crypto.subtle tersedia
// (about:blank tidak). Server lokal sesaat, hanya untuk pengukuran ini.
const server = createServer((_req, res) => { res.setHeader('content-type', 'text/html'); res.end('<!doctype html><title>benchmark</title>'); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const pageUrl = `http://127.0.0.1:${server.address().port}/`;
const port = 9500 + Math.floor(Math.random() * 300);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, pageUrl],
  { stdio: ['ignore', 'ignore', 'pipe'] });
try {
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
  const send = (method, params = {}) => new Promise((resolve) => {
    const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 500));
    return r.result.result.value;
  };
  await evaluate(pdfLib + '\n;window.PDFLib = PDFLib; "ok"');
  const userAgent = await evaluate('navigator.userAgent');
  const hardwareConcurrency = await evaluate('navigator.hardwareConcurrency');
  const hasil = await evaluate(OPS);
  ws.close();

  const now = new Date();
  const data = {
    tanggal: now.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }),
    tanggalIso: now.toISOString(),
    perangkat: {
      keterangan: 'Mesin virtual (VM) server pengembangan — bukan ponsel/laptop konsumen',
      cpu: cpus()[0]?.model ?? 'tidak diketahui',
      vcpu: cpus().length,
      ramGb: Math.round(totalmem() / 1024 ** 3 * 10) / 10,
      os: `${platform()} ${arch()}`,
    },
    browser: { versi: chromeVersion, userAgent, hardwareConcurrency },
    pdfLibVersion,
    hasil,
  };
  writeFileSync(join(root, 'src/data/benchmark.json'), JSON.stringify(data, null, 1) + '\n');
  console.log('benchmark.json:', hasil.map((h) => `${h.id}=${h.medianMs}ms`).join(' '));
} finally {
  proc.kill();
  server.close();
}
