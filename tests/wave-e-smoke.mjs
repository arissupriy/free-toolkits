// Smoke CDP Wave E (Jellykit putaran 2): 12 tool — desktop 1280 +
// mobile 390 + fullscreen editor, overflow 0, sentuh >=44px,
// console error 0, interaksi tiap tool terbukti pada contoh lokal.
// Screenshot ke ~/workspace/design-screenshots/jellykit-wave-e/.
// Screenshot ke ~/workspace/design-screenshots/jellykit-wave-e/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/jellykit-wave-e');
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

const TOOLS = ['html-css-js-playground', 'audio-inspector-spectrogram',
  'green-screen-signature', 'text-studio', 'markdown-suite',
  'dev-helper-bundle', 'kalkulator-hidup-indonesia',
  'social-character-counter', 'passphrase-diceware-indonesia',
  'video-suite-lanjutan', 'dokumen-ke-pdf-lanjutan', 'design-css-bundle'];
const EDITOR = new Set(TOOLS);
const INTERAKSI = {
  'html-css-js-playground': `(async () => {
    await new Promise(r => setTimeout(r, 1200));
    const konsol = document.querySelector('[data-pg-konsol]').textContent;
    const sandbox = document.querySelector('[data-pg-frame]').getAttribute('sandbox');
    document.querySelector('[data-pg-panel="js"]').click();
    await new Promise(r => setTimeout(r, 300));
    const kode = document.querySelector('[data-pg-kode]').value.slice(0, 40);
    document.querySelector('[data-pg-lebar="390"]').click();
    return { konsol: konsol.slice(0, 80), sandbox, kode };
  })()`,
  'audio-inspector-spectrogram': `(async () => {
    for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 300));
      if (document.querySelector('[data-au-stat]').textContent.includes('Puncak')) break; }
    return { stat: document.querySelector('[data-au-stat]').textContent.slice(0, 110),
      durasi: document.querySelector('[data-au-durasi]').textContent };
  })()`,
  'green-screen-signature': `(async () => {
    await new Promise(r => setTimeout(r, 800));
    const info = document.querySelector('[data-gs-info]').textContent;
    document.querySelector('[data-gs-mode="tanda"]').click();
    await new Promise(r => setTimeout(r, 800));
    return { info, tanda: document.querySelector('[data-gs-info]').textContent,
      status: document.querySelector('[data-gs-status]').textContent.slice(0, 80) };
  })()`,
  'text-studio': `(async () => {
    document.querySelector('[data-tx-mode="ekstrak"]').click();
    await new Promise(r => setTimeout(r, 300));
    const hasil = document.querySelector('[data-tx-hasil]').textContent;
    return { adaHashtag: hasil.includes('#promo'), adaTelepon: hasil.includes('0812'),
      chips: document.querySelectorAll('.tx-hasil-chip').length };
  })()`,
  'markdown-suite': `(async () => {
    await new Promise(r => setTimeout(r, 600));
    const toc = document.querySelector('[data-ms-hasil]').textContent;
    document.querySelector('[data-ms-mode="diff"]').click();
    await new Promise(r => setTimeout(r, 400));
    return { toc: toc.slice(0, 90), diffJudul: document.querySelector('[data-ms-judul]').textContent };
  })()`,
  'dev-helper-bundle': `(async () => {
    const commit = document.querySelector('[data-dh-hasil]').textContent;
    document.querySelector('[data-dh-mode="sql"]').click();
    await new Promise(r => setTimeout(r, 300));
    const sql = document.querySelector('[data-dh-hasil]').textContent;
    document.querySelector('[data-dh-mode="jaringan"]').click();
    await new Promise(r => setTimeout(r, 300));
    return { commit: commit.slice(0, 80), sql: sql.slice(0, 80),
      subnet: document.querySelectorAll('[data-dh-subnet-hasil] tr').length };
  })()`,
  'kalkulator-hidup-indonesia': `(async () => {
    const diskon = document.querySelector('[data-kh-besar]').textContent;
    document.querySelector('[data-kh-mode="investasi"]').click();
    await new Promise(r => setTimeout(r, 400));
    return { diskon, investasi: document.querySelector('[data-kh-besar]').textContent,
      stat: document.querySelector('[data-kh-stat]').textContent.slice(0, 90) };
  })()`,
  'social-character-counter': `(async () => {
    return { besar: document.querySelector('[data-sc-besar]').textContent,
      kartu: document.querySelectorAll('.sc-kartu').length,
      ringkas: document.querySelector('[data-sc-ringkas]').textContent };
  })()`,
  'passphrase-diceware-indonesia': `(async () => {
    const frasa = document.querySelector('[data-pp-hasil]').textContent;
    document.querySelector('[data-pp-lima]').click();
    await new Promise(r => setTimeout(r, 300));
    return { frasa, kandidat: document.querySelectorAll('[data-pp-kandidat] button').length,
      stat: document.querySelector('[data-pp-stat]').textContent.slice(0, 80) };
  })()`,
  'video-suite-lanjutan': `(async () => {
    for (let i = 0; i < 60; i++) { await new Promise(r => setTimeout(r, 400));
      if (document.querySelector('[data-vs-info]').textContent.includes('×')) break; }
    return { info: document.querySelector('[data-vs-info]').textContent,
      ringkas: document.querySelector('[data-vs-ringkasan]').textContent.slice(0, 110),
      status: document.querySelector('[data-vs-status]').textContent.slice(0, 80) };
  })()`,
  'dokumen-ke-pdf-lanjutan': `(async () => {
    document.querySelector('[data-dk-mode="office"]').click();
    await new Promise(r => setTimeout(r, 300));
    const peringatan = document.querySelector('.dk-peringatan').textContent.includes('sebagian');
    document.querySelector('[data-dk-mode="teks"]').click();
    return { peringatan, aksi: document.querySelector('[data-dk-aksi-utama]').textContent };
  })()`,
  'design-css-bundle': `(async () => {
    const skala = document.querySelector('[data-ds-css]').textContent;
    document.querySelector('[data-ds-mode="svg"]').click();
    await new Promise(r => setTimeout(r, 400));
    return { skala: skala.slice(0, 70),
      svgStat: document.querySelector('[data-ds-stat]').textContent.slice(0, 90) };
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
