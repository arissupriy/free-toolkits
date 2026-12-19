// Smoke CDP Wave E (Jellykit putaran 2): 12 tool — desktop 1280 +
// mobile 390 + fullscreen editor, overflow 0, sentuh >=44px,
// console error 0, interaksi tiap tool terbukti pada contoh lokal.
// Screenshot ke ~/workspace/design-screenshots/wave-f-flagship/.
// Screenshot ke ~/workspace/design-screenshots/wave-f-flagship/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/wave-f-flagship');
mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.mjs': 'text/javascript' };
const server = createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = normalize(join(DIST, pathname));
  if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self' blob: data:; font-src 'self' data:; frame-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'" });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const port = 11800 + Math.floor(Math.random() * 200);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu',
  `--remote-debugging-port=${port}`, '--window-size=1280,1000', 'about:blank'],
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
let seq = 0; const pending = new Map(); const consoleErrors = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    consoleErrors.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
  }
  if (m.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(m.params.exceptionDetails?.exception?.description ?? 'exception');
  }
};
const send = (method, params = {}) => new Promise((resolve) => {
  const id = ++seq; pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params }));
});
const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails));
  return r.result?.result?.value;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send('Page.enable'); await send('Runtime.enable');

const TOOLS = (process.env.TOOLS || 'pdf-reader-annotator,foto-profil-frame-caption,math-sekolah-suite').split(',');
const EDITOR = new Set(['pdf-reader-annotator', 'foto-profil-frame-caption']);
const INTERAKSI = {
  'pdf-reader-annotator': `(async () => {
    for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 300));
      if (document.querySelector('[data-pra-nama]').textContent.includes('halaman')) break; }
    const layer = document.querySelector('[data-pra-layer]');
    const r = layer.getBoundingClientRect();
    const seret = (alat, x1, y1, x2, y2) => {
      document.querySelector('[data-pra-alat="' + alat + '"]').click();
      const ev = (type, x, y) => layer.dispatchEvent(new PointerEvent(type,
        { bubbles: true, pointerId: 1, clientX: r.left + x * r.width, clientY: r.top + y * r.height }));
      ev('pointerdown', x1, y1); ev('pointermove', (x1 + x2) / 2, (y1 + y2) / 2); ev('pointerup', x2, y2);
    };
    document.querySelector('[data-pra-isi]').value = 'angka kunci';
    seret('sorot', 0.1, 0.2, 0.7, 0.23);
    seret('garis-bawah', 0.1, 0.27, 0.6, 0.3);
    document.querySelector('[data-pra-isi]').value = 'periksa lagi';
    seret('catatan', 0.85, 0.35, 0.85, 0.35);
    document.querySelector('[data-pra-isi]').value = 'Teks bebas uji';
    seret('teks', 0.12, 0.42, 0.12, 0.42);
    seret('tinta', 0.15, 0.55, 0.6, 0.62);
    await new Promise(r2 => setTimeout(r2, 400));
    const daftar = document.querySelector('[data-pra-jumlah]').textContent;
    const lama = document.querySelector('[data-pra-lama]').textContent.slice(0, 60);
    document.querySelector('[data-pra-cari]').value = 'laporan';
    document.querySelector('[data-pra-cari-btn]').click();
    await new Promise(r2 => setTimeout(r2, 1200));
    const cari = document.querySelector('[data-pra-status]').textContent;
    return { daftar, lama, cari };
  })()`,
  'foto-profil-frame-caption': `(async () => {
    await new Promise(r => setTimeout(r, 600));
    document.querySelector('[data-fpf-bingkai="polaroid"]').click();
    document.querySelector('[data-fpf-preset="ig"]').click();
    const zoom = document.querySelector('[data-fpf-zoom]');
    zoom.value = '160'; zoom.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('[data-fpf-caption]').value = 'Nama Uji';
    document.querySelector('[data-fpf-caption]').dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(r => setTimeout(r, 400));
    const kanvas = document.querySelector('[data-fpf-kanvas]');
    return { kanvas: kanvas.width + 'x' + kanvas.height,
      info: document.querySelector('[data-fpf-info-ekspor]').textContent,
      status: document.querySelector('[data-fpf-status]').textContent.slice(0, 60) };
  })()`,
  'math-sekolah-suite': `(async () => {
    await new Promise(r => setTimeout(r, 500));
    const hasilAwal = document.querySelector('[data-msk-hasil]').textContent;
    document.querySelector('[data-msk-topik="kuadrat"]').click();
    await new Promise(r => setTimeout(r, 300));
    document.querySelector('[data-msk-semua]').click();
    const kuadrat = document.querySelector('[data-msk-hasil]').textContent;
    const langkah = document.querySelectorAll('[data-msk-langkah] li[data-tampil="true"]').length;
    const grafik = !!document.querySelector('[data-msk-visual] svg');
    document.querySelector('[data-msk-topik="fpb-kpk"]').click();
    document.querySelector('[data-msk-soal-baru]').click();
    const soal = document.querySelector('[data-msk-soal]').textContent;
    return { hasilAwal, kuadrat, langkah, grafik, soal };
  })()`,
};
let gagal = 0;
for (const slug of TOOLS) {
  for (const [label, lebar, tinggi] of [['desktop', 1280, 1000], ['mobile', 390, 844]]) {
    await send('Emulation.setDeviceMetricsOverride',
      { width: lebar, height: tinggi, deviceScaleFactor: 1, mobile: label === 'mobile' });
    await send('Page.navigate', { url: `${BASE}/tools/${slug}/` });
    await sleep(1600);
    const audit = await evalJs(`(() => {
      const kecil = [...document.querySelectorAll('button, summary, label:has(> input[type="checkbox"])')]
        .filter(el => el.offsetParent !== null || el.getClientRects().length)
        .map(el => ({ t: (el.textContent || el.type || '').trim().slice(0, 30),
          h: Math.round(el.getBoundingClientRect().height),
          w: Math.round(el.getBoundingClientRect().width) }))
        .filter(x => x.h > 0 && x.h < 44);
      return { scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, kecil };
    })()`);
    const interaksi = label === 'desktop' ? await evalJs(INTERAKSI[slug]) : null;
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    writeFileSync(join(SHOTS, `${slug}-${label}.png`), Buffer.from(shot.result.data, 'base64'));
    const okOverflow = audit.scrollW <= audit.innerW;
    const okSentuh = audit.kecil.length === 0;
    if (!okOverflow || !okSentuh) gagal++;
    console.log(`${slug} ${label}: overflow=${okOverflow ? '0' : audit.scrollW + '>' + audit.innerW} sentuh<44=${audit.kecil.length}`,
      audit.kecil.length ? JSON.stringify(audit.kecil) : '',
      interaksi ? JSON.stringify(interaksi) : '');
    if (label === 'desktop' && EDITOR.has(slug)) {
      await evalJs(`document.querySelector('[data-ed-fullscreen]').click()`);
      await sleep(700);
      const fs = await evalJs(`(() => ({
        fullscreen: document.fullscreenElement !== null,
        expanded: document.querySelector('[data-editor-root]').classList.contains('ed-expanded'),
      }))()`);
      const shotFs = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      writeFileSync(join(SHOTS, `${slug}-fullscreen.png`), Buffer.from(shotFs.result.data, 'base64'));
      console.log(`${slug} fullscreen:`, JSON.stringify(fs));
      if (!fs.fullscreen && !fs.expanded) gagal++;
      await evalJs(`document.querySelector('[data-ed-fullscreen]').click()`);
      await sleep(400);
    }
  }
}
console.log('console errors:', consoleErrors.length, consoleErrors.slice(0, 3));
if (consoleErrors.length) gagal++;
ws.close(); proc.kill(); server.close();
console.log(gagal ? `SMOKE GAGAL (${gagal})` : 'SMOKE LOLOS');
process.exit(gagal ? 1 : 0);
