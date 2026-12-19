// Smoke CDP Wave F quick: 8 tool — desktop 1280 +
// mobile 390 + fullscreen editor, overflow 0, sentuh >=44px,
// console error 0, interaksi tiap tool terbukti pada contoh lokal.
// Screenshot ke ~/workspace/design-screenshots/wave-f-quick/.
// Screenshot ke ~/workspace/design-screenshots/wave-f-quick/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/wave-f-quick');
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

const TOOLS = (process.env.TOOLS || 'kalkulator-ppn,secret-random-generator,developer-reference-suite,xml-yaml-formatter,image-viewer-dimensions,metronome-dtmf,placeholder-image-generator,gif-frame-extractor').split(',');
const EDITOR = new Set(['image-viewer-dimensions']);
const INTERAKSI = {
  'gif-frame-extractor': `(async () => {
    await new Promise(r => setTimeout(r, 400));
    document.querySelector('[data-gfx-contoh]').click();
    for (let i = 0; i < 30; i++) { await new Promise(r => setTimeout(r, 300));
      if (document.querySelectorAll('.gfx-frame').length >= 12) break; }
    const jumlah = document.querySelectorAll('.gfx-frame').length;
    const info = document.querySelector('[data-gfx-info]').textContent;
    const scrub = document.querySelector('[data-gfx-scrub]');
    scrub.value = '5';
    scrub.dispatchEvent(new Event('input', { bubbles: true }));
    const posisi = document.querySelector('[data-gfx-posisi]').textContent;
    return { jumlah, info, posisi };
  })()`,
  'placeholder-image-generator': `(async () => {
    await new Promise(r => setTimeout(r, 400));
    const info = document.querySelector('[data-ph-info]').textContent;
    document.querySelector('[data-ph-pola="grid"]').click();
    const teks = document.querySelector('[data-ph-teks]');
    teks.value = 'Produk Uji';
    teks.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(r => setTimeout(r, 200));
    const src = document.querySelector('[data-ph-img]').src.slice(0, 40);
    return { info, src, info2: document.querySelector('[data-ph-info]').textContent };
  })()`,
  'metronome-dtmf': `(async () => {
    await new Promise(r => setTimeout(r, 400));
    const keys = document.querySelectorAll('.mdt-key').length;
    const tap = document.querySelector('[data-mdt-tap]');
    tap.click(); await new Promise(r => setTimeout(r, 500)); tap.click();
    await new Promise(r => setTimeout(r, 500)); tap.click();
    const bpm = document.querySelector('[data-mdt-bpm]').textContent;
    document.querySelector('[data-mdt-main]').click();
    await new Promise(r => setTimeout(r, 700));
    const dots = document.querySelectorAll('.mdt-dot').length;
    const aktif = document.querySelectorAll('.mdt-dot[data-aktif="true"]').length;
    document.querySelector('[data-mdt-main]').click();
    const key5 = document.querySelector('[data-md-key="5"]');
    key5.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await new Promise(r => setTimeout(r, 150));
    const layar = document.querySelector('[data-mdt-layar]').textContent;
    key5.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    return { keys, bpm, dots, aktif, layar };
  })()`,
  'image-viewer-dimensions': `(async () => {
    await new Promise(r => setTimeout(r, 900));
    const dimensi = document.querySelector('[data-ivd-dimensi]').textContent;
    const posisi = document.querySelector('[data-ivd-posisi]').textContent;
    document.querySelector('[data-ivd-asli]').click();
    document.querySelector('[data-ivd-pas]').click();
    document.querySelector('[data-ivd-latar="hitam"]').click();
    const rinci = document.querySelector('[data-ivd-rinci]').textContent.replace(/\s+/g, ' ').slice(0, 110);
    return { dimensi, posisi, rinci };
  })()`,
  'xml-yaml-formatter': `(async () => {
    await new Promise(r => setTimeout(r, 400));
    const valid = document.querySelector('[data-xy-valid]').textContent;
    const input = document.querySelector('[data-xy-input]');
    input.value = ['<a>','<b>','</a>'].join(String.fromCharCode(10));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(r => setTimeout(r, 200));
    const error = document.querySelector('[data-xy-valid]').textContent;
    document.querySelector('[data-xy-contoh]').click();
    document.querySelector('[data-xy-konversi]').click();
    await new Promise(r => setTimeout(r, 200));
    const yaml = document.querySelector('[data-xy-hasil]').textContent.slice(0, 60);
    return { valid, error, yaml };
  })()`,
  'developer-reference-suite': `(async () => {
    await new Promise(r => setTimeout(r, 400));
    const gh = document.querySelector('[data-dref-gh-hasil]').textContent.replace(/\s+/g, ' ').slice(0, 90);
    document.querySelector('[data-dref-tab="ascii"]').click();
    const sel = document.querySelectorAll('.dref-sel').length;
    document.querySelector('[data-dref-tab="git"]').click();
    const git = document.querySelectorAll('.dref-git').length;
    document.querySelector('[data-dref-tab="ipv4"]').click();
    const ip = document.querySelector('[data-dref-ip-hasil]').textContent.replace(/\s+/g, ' ').slice(0, 80);
    return { gh, sel, git, ip };
  })()`,
  'secret-random-generator': `(async () => {
    await new Promise(r => setTimeout(r, 400));
    const awal = document.querySelectorAll('.sec-item').length;
    const contoh = document.querySelector('.sec-nilai').textContent.slice(0, 12);
    document.querySelector('[data-sec-jenis="pin"]').click();
    await new Promise(r => setTimeout(r, 200));
    const pin = document.querySelector('.sec-nilai').textContent;
    const entropi = document.querySelector('[data-sec-entropi]').textContent;
    document.querySelector('[data-sec-jenis="uuid"]').click();
    await new Promise(r => setTimeout(r, 200));
    return { awal, contoh, pin, entropi, uuid: document.querySelector('.sec-nilai').textContent };
  })()`,
  'kalkulator-ppn': `(async () => {
    await new Promise(r => setTimeout(r, 400));
    const awal = document.querySelector('[data-ppn-total]').textContent;
    document.querySelector('[data-ppn-kelas="mewah"]').click();
    const mewah = document.querySelector('[data-ppn-total]').textContent;
    document.querySelector('[data-ppn-mode="termasuk"]').click();
    document.querySelector('[data-ppn-nilai]').value = '11.200.000';
    document.querySelector('[data-ppn-nilai]').dispatchEvent(new Event('input', { bubbles: true }));
    return { awal, mewah, harga: document.querySelector('[data-ppn-harga]').textContent,
      ppn: document.querySelector('[data-ppn-ppn]').textContent };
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
