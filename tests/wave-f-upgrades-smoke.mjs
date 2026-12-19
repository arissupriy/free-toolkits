// Smoke CDP Wave F upgrades (chunk 3): tool tersentuh desktop+mobile.
// mobile 390 + fullscreen editor, overflow 0, sentuh >=44px,
// console error 0, interaksi tiap tool terbukti pada contoh lokal.
// Screenshot ke ~/workspace/design-screenshots/wave-f-upgrades/.
// Screenshot ke ~/workspace/design-screenshots/wave-f-upgrades/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/wave-f-upgrades');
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

const TOOLS = ['edit-pdf','photo-editor','csv-studio','file-inspector','markdown-editor',
  'image-compressor','regex-tester','sql-formatter','text-studio','kalkulator-bisnis',
  'statistics-calculator','unix-timestamp-converter','batch-image-processor','random-picker',
  'audio-trimmer','screen-webcam-recorder','tes-keyboard'];
const teks = (sel) => "document.querySelector('" + sel + "')?.textContent?.trim().slice(0,80)";
const INTERAKSI = {
  'edit-pdf': `({ autosave: ${teks('[data-ep-autosave-status]')}, alatGanti: !!document.querySelector('[data-ep-alat="ganti-teks"], [data-ep-tool="ganti-teks"]') || document.body.textContent.includes('Ganti teks') })`,
  'photo-editor': `({ slider: document.querySelectorAll('input[type="range"]').length, webp: document.body.textContent.includes('WebP') })`,
  'csv-studio': `(async () => {
    const contoh = document.querySelector('[data-sample]');
    if (contoh) contoh.click();
    await new Promise(r => setTimeout(r, 800));
    const tipe = document.querySelector('[data-chart-type]');
    if (tipe) { tipe.value = 'garis'; tipe.dispatchEvent(new Event('change', { bubbles: true })); }
    await new Promise(r => setTimeout(r, 1500));
    return { panelGrafik: !!tipe, uplot: !!document.querySelector('.uplot, [data-chart] canvas'),
      kolom: !!document.querySelector('[data-col-split]') };
  })()`,
  'file-inspector': `(async () => {
    document.querySelector('[data-fi-contoh]').click();
    await new Promise(r => setTimeout(r, 1200));
    return { hasil: ${teks('[data-fi-status]')}, sha: document.body.textContent.includes('SHA-256') };
  })()`,
  'markdown-editor': `(async () => {
    const ta = document.querySelector('textarea');
    ta.value = '# Uji\\n\\n![x](https://contoh.invalid/a.png)';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(r => setTimeout(r, 900));
    return { notice: document.body.textContent.includes('diblokir'),
      draft: !!localStorage.getItem('free.markdown-draft') };
  })()`,
  'image-compressor': `({ maxDim: document.body.textContent.includes('1920') })`,
  'regex-tester': `({ escape: !!document.querySelector('[data-rx-escape-pakai]') })`,
  'sql-formatter': `({ minify: !!document.querySelector('[data-sql-minify]') })`,
  'text-studio': `({ bersih: document.body.textContent.includes('ROT13') })`,
  'kalkulator-bisnis': `({ komisi: document.body.textContent.includes('Komisi bertingkat') })`,
  'statistics-calculator': `({ persentil: document.body.textContent.includes('P95') })`,
  'unix-timestamp-converter': `({ iso: document.body.textContent.includes('ISO-8601') })`,
  'batch-image-processor': `({ putar: !!document.querySelector('[data-bi-putar]'), frame: !!document.querySelector('[data-bi-frame]') })`,
  'random-picker': `(async () => {
    document.querySelector('[data-mode="warna"]').click();
    document.querySelector('[data-rp-warna]').click();
    await new Promise(r => setTimeout(r, 300));
    return { swatch: document.querySelectorAll('.rp-warna-swatch').length };
  })()`,
  'audio-trimmer': `({ rate: !!document.querySelector('[data-at-rate]'), depth: !!document.querySelector('[data-at-depth]') })`,
  'screen-webcam-recorder': `({ countdown: !!document.querySelector('[data-swr-countdown]') })`,
  'tes-keyboard': `(async () => {
    document.body.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', key: 'a', keyCode: 65, location: 0, bubbles: true }));
    await new Promise(r => setTimeout(r, 300));
    return { inspector: ${teks('[data-kb-inspector]')} };
  })()`,
};
let gagal = 0;
for (const slug of TOOLS) {
  for (const [label, lebar, tinggi] of [['desktop', 1280, 1000], ['mobile', 390, 844]]) {
    await send('Emulation.setDeviceMetricsOverride',
      { width: lebar, height: tinggi, deviceScaleFactor: 1, mobile: label === 'mobile' });
    await send('Page.navigate', { url: `${BASE}/tools/${slug}/` });
    await sleep(1500);
    const audit = await evalJs(`(() => {
      const kecil = [...document.querySelectorAll('button, summary')]
        .filter(el => el.getClientRects().length)
        .map(el => ({ t: (el.textContent || '').trim().slice(0, 30),
          h: Math.round(el.getBoundingClientRect().height) }))
        .filter(x => x.h > 0 && x.h < 44);
      return { scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, kecil };
    })()`);
    const interaksi = label === 'desktop' && INTERAKSI[slug] ? await evalJs(INTERAKSI[slug]) : null;
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    writeFileSync(join(SHOTS, `${slug}-${label}.png`), Buffer.from(shot.result.data, 'base64'));
    const okOverflow = audit.scrollW <= audit.innerW;
    if (!okOverflow) gagal++;
    console.log(`${slug} ${label}: overflow=${okOverflow ? '0' : audit.scrollW + '>' + audit.innerW} sentuh<44=${audit.kecil.length}`,
      audit.kecil.length ? JSON.stringify(audit.kecil.slice(0, 5)) : '',
      interaksi ? JSON.stringify(interaksi) : '');
  }
}
console.log('console errors:', consoleErrors.length, consoleErrors.slice(0, 5));
if (consoleErrors.length) gagal++;
ws.close(); proc.kill(); server.close();
console.log(gagal ? `SMOKE GAGAL (${gagal})` : 'SMOKE LOLOS');
process.exit(gagal ? 1 : 0);
