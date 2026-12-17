// Smoke CDP Wave C1 (Jellykit §5.11 subset): jwt-signer, url-cleaner-utm,
// semver-calculator, json-flatten-schema — desktop 1280 + mobile 390,
// overflow 0, sentuh >=44px, console error 0, interaksi tiap tool terbukti.
// Screenshot ke ~/workspace/design-screenshots/jellykit-wave-c1/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/jellykit-wave-c1');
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

const TOOLS = ['jwt-signer', 'url-cleaner-utm', 'semver-calculator', 'json-flatten-schema'];
const INTERAKSI = {
  'jwt-signer': `(async () => {
    await new Promise(r => setTimeout(r, 900));
    const token = document.querySelector('[data-jw-token]').textContent;
    const segmen = document.querySelectorAll('[data-jw-token] span[class^="jw-seg"]').length;
    document.querySelector('[data-jw-alg="none"]').click();
    await new Promise(r => setTimeout(r, 300));
    const noneTampil = !document.querySelector('[data-jw-none]').hidden;
    document.querySelector('[data-jw-alg="HS256"]').click();
    await new Promise(r => setTimeout(r, 600));
    return { tokenPanjang: token.length, segmen, noneTampil,
      klaim: document.querySelector('[data-jw-klaim]').textContent };
  })()`,
  'url-cleaner-utm': `(async () => {
    const sebelum = document.querySelector('[data-uc-hasil]').textContent;
    const chip = document.querySelector('.uc-chip-buang');
    chip.click();
    await new Promise(r => setTimeout(r, 200));
    const sesudah = document.querySelector('[data-uc-hasil]').textContent;
    document.querySelector('[data-uc-tab="utm"]').click();
    await new Promise(r => setTimeout(r, 200));
    return { sebelum, sesudahBerbeda: sebelum !== sesudah,
      utm: document.querySelector('[data-utm-hasil]').textContent };
  })()`,
  'semver-calculator': `(async () => {
    const anatomi = document.querySelectorAll('.sv-bagian').length;
    const lolos = document.querySelector('[data-sv-lolos]').textContent;
    const rentang = document.querySelector('[data-sv-rentang]');
    rentang.value = '~1.4.0';
    rentang.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(r => setTimeout(r, 200));
    return { anatomi, lolosAwal: lolos,
      jelas: document.querySelector('[data-sv-jelas]').textContent,
      urutPertama: document.querySelector('[data-sv-urut] li')?.textContent };
  })()`,
  'json-flatten-schema': `(async () => {
    const paths = document.querySelectorAll('.jf-baris').length;
    document.querySelector('[data-jf-tab="skema"]').click();
    await new Promise(r => setTimeout(r, 200));
    const skema = document.querySelector('[data-jf-pre]').textContent;
    document.querySelector('[data-jf-tab="balik"]').click();
    await new Promise(r => setTimeout(r, 200));
    return { paths, skema2020: skema.includes('2020-12'),
      skemaEmail: skema.includes('"format": "email"'),
      balik: document.querySelector('[data-jf-pre]').textContent.includes('Budi Santoso') };
  })()`,
};

let gagal = 0;
for (const slug of TOOLS) {
  for (const [label, lebar, tinggi] of [['desktop', 1280, 1000], ['mobile', 390, 844]]) {
    await send('Emulation.setDeviceMetricsOverride',
      { width: lebar, height: tinggi, deviceScaleFactor: 1, mobile: label === 'mobile' });
    await send('Page.navigate', { url: `${BASE}/tools/${slug}/` });
    await sleep(1400);
    const audit = await evalJs(`(() => {
      const kecil = [...document.querySelectorAll('button, a.uc-sekunder, summary, label:has(> input[type="checkbox"])')]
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
  }
}
console.log('console errors:', consoleErrors.length, consoleErrors.slice(0, 3));
if (consoleErrors.length) gagal++;
ws.close(); proc.kill(); server.close();
console.log(gagal ? `SMOKE GAGAL (${gagal})` : 'SMOKE LOLOS');
process.exit(gagal ? 1 : 0);
