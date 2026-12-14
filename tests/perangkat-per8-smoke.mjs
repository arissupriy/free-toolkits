// Smoke CDP Sprint PER-8 (integrasi akhir Fase 4): 10 halaman
// kategori dimuat ulang gabungan — 0 request eksternal, 0 console
// error, overflow 390 nol, audit sentuh tombol terlihat >=44px
// (primer nyalakan mic/kamera >=64, kanal speaker >=52).
// Privasi ulang: getUserMedia 0 saat load mic/webcam (fake
// device), hidup hanya sesudah klik, trek berhenti saat tombol
// Berhenti; AudioContext 0 saat load speaker, lahir dari gestur
// kanal. Screenshot kategori final + spot-check flagship
// (keyboard terisi, typing, mic/webcam hidup, speaker) desktop +
// mobile ke ~/workspace/design-screenshots/perangkat-8/.
// Perangkat nyata (mic/kamera/speaker/keyboard fisik) +
// Safari/Firefox tetap UNVERIFIED headless (U2/U6/U8).
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/perangkat-8');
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
const port = 11600 + Math.floor(Math.random() * 200);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu',
  '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
  '--autoplay-policy=no-user-gesture-required',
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
    await sleep(250);
  }
  throw new Error('timeout: ' + label);
}
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
// Instrumentasi privasi sejak sebelum skrip halaman: hitung
// getUserMedia, track.stop, dan konstruksi AudioContext.
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__gum = 0; window.__stop = 0; window.__ctx = 0;
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = (...a) => { window.__gum++; return orig(...a); };
  }
  const origStop = MediaStreamTrack.prototype.stop;
  MediaStreamTrack.prototype.stop = function () {
    window.__stop++; return origStop.call(this);
  };
  const OrigCtx = window.AudioContext;
  if (OrigCtx) {
    window.AudioContext = function (...a) { window.__ctx++; return new OrigCtx(...a); };
    window.AudioContext.prototype = OrigCtx.prototype;
  }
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
  await sleep(900);
}
async function shot(name) {
  const cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(cap.result.data, 'base64'));
}
async function shotsDua(name, rootSel) {
  await setViewport(390, 844);
  await evalJs(`document.querySelector('${rootSel}')
    .scrollIntoView({ block: 'start' }); window.scrollBy(0, -110);`);
  await sleep(500);
  await shot(`${name}-mobile`);
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('${rootSel}')
    .scrollIntoView({ block: 'start' }); window.scrollBy(0, -110);`);
  await sleep(500);
  await shot(`${name}-desktop`);
  await setViewport(390, 844);
}
const TOOLS = ['tes-keyboard', 'typing-test', 'tes-reaksi', 'tes-mouse',
  'tes-layar', 'tes-refresh-rate', 'tes-mic', 'tes-webcam',
  'tes-speaker', 'tes-gamepad'];
const root = (slug) => `[data-file-tool="${slug}"]`;

// ---------- Halaman kategori final ----------
await setViewport(390, 844);
await goto('/kategori/tes-perangkat-ketik/', 'main');
const kartuKat = await evalJs(
  `[...new Set([...document.querySelectorAll('a[href^="/tools/"]')]
     .map((a) => a.getAttribute('href')))].length`);
check('kategori: 10 kartu tool', kartuKat === 10, `${kartuKat} tautan tool unik`);
await shotsDua('kategori', 'main');

// ---------- 10 halaman: load bersih + sentuh ----------
for (const slug of TOOLS) {
  await setViewport(390, 844);
  await goto(`/tools/${slug}/`, root(slug));
  const ukur = await evalJs(`(() => {
    const tombol = [...document.querySelectorAll('${root(slug)} button')]
      .filter((b) => b.tabIndex !== -1 && !b.hidden
        && b.getBoundingClientRect().height > 0
        && b.getBoundingClientRect().width > 0)
      .map((b) => ({ teks: b.textContent.trim().slice(0, 28),
        tinggi: Math.round(b.getBoundingClientRect().height) }));
    return {
      overflow: document.documentElement.scrollWidth - 390,
      gum: window.__gum, ctx: window.__ctx,
      kecil: tombol.filter((b) => b.tinggi < 44),
      jumlah: tombol.length,
      minTinggi: Math.min(...tombol.map((b) => b.tinggi)),
    };
  })()`);
  check(`${slug}: overflow 390 nol`, ukur.overflow <= 0, `+${ukur.overflow}px`);
  check(`${slug}: sentuh tombol terlihat >=44px`, ukur.kecil.length === 0,
    `${ukur.jumlah} tombol, min ${ukur.minTinggi}px` +
    (ukur.kecil.length ? ` kecil: ${JSON.stringify(ukur.kecil)}` : ''));
  if (slug === 'tes-mic' || slug === 'tes-webcam') {
    check(`${slug}: getUserMedia 0 saat load`, ukur.gum === 0, `gum=${ukur.gum}`);
  }
  if (slug === 'tes-speaker') {
    check('tes-speaker: AudioContext 0 saat load', ukur.ctx === 0, `ctx=${ukur.ctx}`);
  }
}

// ---------- Privasi mic: klik -> hidup -> Berhenti -> trek mati ----------
await goto('/tools/tes-mic/', root('tes-mic'));
const tinggiMic = await evalJs(
  `document.querySelector('${root('tes-mic')} [data-mc-nyalakan]')
     .getBoundingClientRect().height`);
check('mic: Nyalakan mic >=64px', tinggiMic >= 64, `${Math.round(tinggiMic)}px`);
await evalJs(`document.querySelector('${root('tes-mic')} [data-mc-nyalakan]').click()`);
await waitFor(`!document.querySelector('${root('tes-mic')} [data-mc-hidup]').hidden`,
  15000, 'mic hidup');
await sleep(1500);
let priv = await evalJs(`({ gum: window.__gum, stop: window.__stop })`);
check('mic: getUserMedia tepat 1 sesudah klik', priv.gum === 1, `gum=${priv.gum}`);
await shotsDua('tes-mic-hidup', root('tes-mic'));
await evalJs(`document.querySelector('${root('tes-mic')} [data-mc-berhenti]').click()`);
await sleep(600);
priv = await evalJs(`({ gum: window.__gum, stop: window.__stop })`);
check('mic: trek berhenti saat Berhenti', priv.stop >= 1, `stop=${priv.stop}`);

// ---------- Privasi webcam ----------
await goto('/tools/tes-webcam/', root('tes-webcam'));
const tinggiCam = await evalJs(
  `document.querySelector('${root('tes-webcam')} [data-wc-nyalakan]')
     .getBoundingClientRect().height`);
check('webcam: Nyalakan kamera >=64px', tinggiCam >= 64, `${Math.round(tinggiCam)}px`);
await evalJs(`document.querySelector('${root('tes-webcam')} [data-wc-nyalakan]').click()`);
await waitFor(`!document.querySelector('${root('tes-webcam')} [data-wc-hidup]').hidden`,
  15000, 'webcam hidup');
await sleep(1500);
priv = await evalJs(`({ gum: window.__gum, stop: window.__stop })`);
check('webcam: getUserMedia tepat 1 sesudah klik', priv.gum === 1, `gum=${priv.gum}`);
await shotsDua('tes-webcam-hidup', root('tes-webcam'));
await evalJs(`document.querySelector('${root('tes-webcam')} [data-wc-berhenti]').click()`);
await sleep(600);
priv = await evalJs(`({ gum: window.__gum, stop: window.__stop })`);
check('webcam: trek berhenti saat Berhenti', priv.stop >= 1, `stop=${priv.stop}`);

// ---------- Speaker: AudioContext hanya dari gestur ----------
await goto('/tools/tes-speaker/', root('tes-speaker'));
check('speaker: AudioContext 0 sebelum gestur',
  await evalJs(`window.__ctx === 0`));
const tinggiKanal = await evalJs(
  `Math.min(...[...document.querySelectorAll('${root('tes-speaker')} [data-sp-main]')]
     .map((b) => b.getBoundingClientRect().height))`);
check('speaker: tombol kanal >=52px', tinggiKanal >= 52,
  `${Math.round(tinggiKanal)}px`);
await evalJs(`document.querySelector('${root('tes-speaker')} [data-sp-main="kiri"]').click()`);
await sleep(800);
check('speaker: AudioContext lahir dari gestur kanal',
  await evalJs(`window.__ctx >= 1`), await evalJs(`'ctx=' + window.__ctx`));
await shotsDua('tes-speaker', root('tes-speaker'));

// ---------- Flagship: keyboard terisi + typing ----------
await goto('/tools/tes-keyboard/', root('tes-keyboard'));
await evalJs(`(() => {
  for (const code of ['KeyA','KeyS','KeyD','KeyF','Space','Enter','ShiftLeft']) {
    document.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true }));
  }
})()`);
await sleep(600);
await shotsDua('tes-keyboard', root('tes-keyboard'));
await goto('/tools/typing-test/', root('typing-test'));
await shotsDua('typing-test', root('typing-test'));

// ---------- Bersih gabungan ----------
check('0 request eksternal di kategori + 10 halaman + flagship',
  externalReqs.length === 0, externalReqs.slice(0, 3).join(', '));
check('0 console error gabungan', consoleErrors.length === 0,
  consoleErrors.slice(0, 3).join(' | '));
console.log(`\nPER-8 smoke: ${results.filter(Boolean).length}/${results.length} lolos`);
ws.close(); proc.kill(); server.close();
