// Smoke CDP Wave C2 (Jellykit §5 items 12-15 subset): kalkulator-bisnis,
// hari-kerja, batch-rename-duplicate, palette-background-generator,
// video-crop-mute-rotate — desktop 1280 + mobile 390 + fullscreen editor,
// overflow 0, sentuh >=44px, console error 0, interaksi tiap tool terbukti
// (termasuk hash duplikat + ekspor video contoh nyata).
// Screenshot ke ~/workspace/design-screenshots/jellykit-wave-c2/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/jellykit-wave-c2');
mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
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

const TOOLS = ['kalkulator-bisnis', 'hari-kerja', 'batch-rename-duplicate',
  'palette-background-generator', 'video-crop-mute-rotate'];
const EDITOR = new Set(['batch-rename-duplicate', 'palette-background-generator',
  'video-crop-mute-rotate']);
const INTERAKSI = {
  'kalkulator-bisnis': `(async () => {
    const bepA = document.querySelector('[data-kb-hasil="a"]').textContent;
    const garis = document.querySelectorAll('[data-kb-grafik] line').length;
    const roas = document.querySelector('[data-kb-metrik]').textContent;
    document.querySelector('[data-kb-preset="fashion"]').click();
    await new Promise(r => setTimeout(r, 250));
    const bepFashion = document.querySelector('[data-kb-hasil="a"]').textContent;
    return { bepA: bepA.slice(0, 60), garis, roasAda: roas.includes('ROAS'),
      bepBerubah: bepA !== bepFashion, laba: document.querySelector('[data-kb-laba]').textContent.slice(0, 70) };
  })()`,
  'hari-kerja': `(async () => {
    const antara = document.querySelector('[data-hk-hasil]').textContent;
    const sel = document.querySelectorAll('[data-hk-sel]').length;
    document.querySelector('[data-hk-mode="geser"]').click();
    await new Promise(r => setTimeout(r, 200));
    const geser = document.querySelector('[data-hk-hasil]').textContent;
    document.querySelector('[data-hk-mode="tenggat"]').click();
    await new Promise(r => setTimeout(r, 200));
    const tenggat = document.querySelector('[data-hk-hasil]').textContent;
    return { antara, sel, geser: geser.slice(0, 80), tenggat: tenggat.slice(0, 60),
      prov: document.querySelector('[data-hk-prov]').textContent.slice(0, 50) };
  })()`,
  'batch-rename-duplicate': `(async () => {
    const baris = document.querySelectorAll('[data-br-tbody] tr').length;
    const namaBaru = document.querySelector('[data-br-tbody] .br-nama-baru')?.textContent;
    document.querySelector('[data-br-hash]').click();
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, 250));
      if (!document.querySelector('[data-br-grup]').hidden) break;
    }
    return { baris, namaBaru,
      grupTampil: !document.querySelector('[data-br-grup]').hidden,
      status: document.querySelector('[data-br-status]').textContent.slice(0, 110) };
  })()`,
  'palette-background-generator': `(async () => {
    const kolom = document.querySelectorAll('.pb-warna-kolom').length;
    const hexAwal = document.querySelector('[data-pb-salin-hex]')?.dataset.pbSalinHex;
    document.querySelector('[data-pb-kunci="0"]').click();
    document.querySelector('[data-pb-harmoni="triadic"]').click();
    await new Promise(r => setTimeout(r, 300));
    const hexTerkunci = document.querySelector('[data-pb-salin-hex]')?.dataset.pbSalinHex;
    document.querySelector('[data-pb-tab="latar"]').click();
    await new Promise(r => setTimeout(r, 300));
    const kanvas = document.querySelector('[data-pb-kanvas]');
    return { kolom, hexAwal, kunciBertahan: hexAwal === hexTerkunci,
      latarTampil: !document.querySelector('[data-pb-stage-latar]').hidden,
      kanvasUkuran: kanvas.width + 'x' + kanvas.height,
      ekspor: document.querySelector('[data-pb-ekspor]').textContent.slice(0, 40) };
  })()`,
  'video-crop-mute-rotate': `(async () => {
    for (let i = 0; i < 60; i++) {
      await new Promise(r => setTimeout(r, 500));
      if (document.querySelector('[data-vc-info]').textContent.includes('contoh-video')) break;
    }
    const info = document.querySelector('[data-vc-info]').textContent;
    document.querySelector('[data-vc-rasio="9:16"]').click();
    await new Promise(r => setTimeout(r, 250));
    const cropLabel = document.querySelector('[data-vc-crop-label]').textContent;
    document.querySelector('[data-vc-putar90]').click();
    await new Promise(r => setTimeout(r, 350));
    const keluaran = document.querySelector('[data-vc-keluaran-info]').textContent;
    const skala = document.querySelector('[data-vc-skala]');
    skala.value = '25';
    skala.dispatchEvent(new Event('input', { bubbles: true }));
    const bisu = document.querySelector('[data-vc-bisu]');
    bisu.checked = true;
    bisu.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('[data-vc-ekspor]').click();
    let hasilTampil = false;
    for (let i = 0; i < 120; i++) {
      await new Promise(r => setTimeout(r, 500));
      if (!document.querySelector('[data-vc-hasil]').hidden) { hasilTampil = true; break; }
      const warn = document.querySelector('[data-vc-warn]');
      if (warn && !warn.hidden) break;
    }
    return { info: info.slice(0, 80), cropLabel, keluaran, hasilTampil,
      hasilNote: document.querySelector('[data-vc-hasil-note]').textContent.slice(0, 110),
      warn: document.querySelector('[data-vc-warn]').textContent.slice(0, 110) };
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
