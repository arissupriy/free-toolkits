// Smoke CDP Wave D (Jellykit putaran 2): 8 tool — desktop 1280 +
// mobile 390 + fullscreen editor, overflow 0, sentuh >=44px,
// console error 0, interaksi tiap tool terbukti pada contoh lokal.
// Screenshot ke ~/workspace/design-screenshots/jellykit-wave-d/.
// Screenshot ke ~/workspace/design-screenshots/jellykit-wave-d/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/jellykit-wave-d');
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
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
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

const TOOLS = ['batch-image-processor', 'image-compare', 'gabung-gambar-pro',
  'efek-gambar-suite', 'pdf-inspector-pro', 'json-studio',
  'folder-archive-analyzer', 'app-icon-letter-favicon'];
const EDITOR = new Set(TOOLS);
const INTERAKSI = {
  'batch-image-processor': `(async () => {
    await new Promise(r => setTimeout(r, 800));
    const kartu = document.querySelectorAll('.bi-kartu').length;
    document.querySelector('[data-bi-preset="marketplace"]').click();
    await new Promise(r => setTimeout(r, 300));
    const nama = document.querySelector('.bi-kartu b')?.textContent;
    document.querySelector('[data-bi-proses]').click();
    for (let i = 0; i < 60; i++) { await new Promise(r => setTimeout(r, 300));
      if (!document.querySelector('[data-bi-zip]').disabled) break; }
    return { kartu, nama, zipAktif: !document.querySelector('[data-bi-zip]').disabled,
      stat: document.querySelector('[data-bi-stat]').textContent.slice(0, 90) };
  })()`,
  'image-compare': `(async () => {
    await new Promise(r => setTimeout(r, 800));
    const persen = document.querySelector('[data-ic-persen]').textContent;
    const label = document.querySelector('[data-ic-label]').textContent;
    document.querySelector('[data-ic-mode="diff"]').click();
    await new Promise(r => setTimeout(r, 300));
    return { persen, label, stat: document.querySelector('[data-ic-stat]').textContent.slice(0, 110) };
  })()`,
  'gabung-gambar-pro': `(async () => {
    await new Promise(r => setTimeout(r, 800));
    const kontak = document.querySelector('[data-gg-ukuran]').textContent;
    document.querySelector('[data-gg-mode="vertikal"]').click();
    await new Promise(r => setTimeout(r, 900));
    document.querySelector('[data-gg-deteksi]').click();
    await new Promise(r => setTimeout(r, 600));
    return { kontak, stitch: document.querySelector('[data-gg-ukuran]').textContent,
      overlap: document.querySelector('[data-gg-overlap-info]').textContent.slice(0, 140) };
  })()`,
  'efek-gambar-suite': `(async () => {
    await new Promise(r => setTimeout(r, 800));
    const judul = document.querySelector('[data-eg-judul]').textContent;
    document.querySelector('[data-eg-efek="halftone"]').click();
    await new Promise(r => setTimeout(r, 400));
    const kanvas = document.querySelector('[data-eg-kanvas]');
    return { judul, sesudah: document.querySelector('[data-eg-judul]').textContent,
      kanvas: kanvas.width + 'x' + kanvas.height,
      status: document.querySelector('[data-eg-status]').textContent.slice(0, 90) };
  })()`,
  'pdf-inspector-pro': `(async () => {
    for (let i = 0; i < 60; i++) { await new Promise(r => setTimeout(r, 400));
      if (document.querySelector('[data-pi-ringkasan]').textContent.includes('halaman')) break; }
    return { ringkas: document.querySelector('[data-pi-ringkasan]').textContent.slice(0, 160),
      struktur: document.querySelector('[data-pi-struktur]').textContent.slice(0, 160),
      rail: document.querySelectorAll('[data-pi-hal]').length };
  })()`,
  'json-studio': `(async () => {
    const ringkas = document.querySelector('[data-js-ringkas]').textContent;
    document.querySelector('[data-js-mode="diff"]').click();
    await new Promise(r => setTimeout(r, 400));
    const beda = document.querySelectorAll('.js-beda').length;
    return { ringkas, beda, status: document.querySelector('[data-js-status]').textContent.slice(0, 90) };
  })()`,
  'folder-archive-analyzer': `(async () => {
    const ringkas = document.querySelector('[data-fa-ringkas]').textContent;
    const baris = document.querySelectorAll('.fa-bar-baris').length;
    return { ringkas, baris, detail: document.querySelector('[data-fa-detail]').textContent.slice(0, 140) };
  })()`,
  'app-icon-letter-favicon': `(async () => {
    const paket = document.querySelector('[data-ai-isi-paket]').textContent;
    document.querySelector('[data-ai-mode="emoji"]').click();
    await new Promise(r => setTimeout(r, 400));
    const strip = document.querySelectorAll('.ai-strip-item').length;
    return { paket: paket.slice(0, 110), strip,
      status: document.querySelector('[data-ai-status]').textContent.slice(0, 80) };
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
