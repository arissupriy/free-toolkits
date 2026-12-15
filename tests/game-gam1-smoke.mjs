// Smoke CDP GAM-1: harness shell (bukan halaman terbit) dibundle
// esbuild, disajikan lokal, dibuktikan ter-render: 0 AudioContext
// sebelum gesture -> 1 sesudah klik Main, HUD hidup, panel
// jeda/pengaturan/hasil + kartu skor, sentuh >=44/primer >=52
// terukur rendered, overflow 390 nol, 0 console error.
// Screenshot: ~/workspace/design-screenshots/game-gam1/
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/game-gam1');
mkdirSync(SHOTS, { recursive: true });
execFileSync(join(ROOT, 'node_modules/.bin/esbuild'), [
  join(ROOT, 'tests/fixtures/game-shell-harness.ts'),
  '--bundle', '--format=iife', '--target=es2022',
  `--outfile=${join(SHOTS, 'harness.js')}`,
], { stdio: 'inherit' });
writeFileSync(join(SHOTS, 'harness.html'), `<!doctype html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Harness Shell Game Nusantara</title>
<style>body{margin:0;padding:18px;background:#1c0a06;font-family:system-ui,sans-serif}
#app{max-width:880px;margin:0 auto}</style></head>
<body><main id="app"></main><script src="harness.js"></script></body></html>`);

const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const server = createServer((req, res) => {
  const name = new URL(req.url, 'http://x').pathname.slice(1) || 'harness.html';
  const file = join(SHOTS, name);
  if (!existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': name.endsWith('.js') ? 'text/javascript' : 'text/html' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const port = 12300 + Math.floor(Math.random() * 200);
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
let seq = 0; const pending = new Map(); const consoleErrors = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    consoleErrors.push(JSON.stringify(m.params.args).slice(0, 300));
  }
  if (m.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 300));
  }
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
async function shot(name) {
  const cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, name), Buffer.from(cap.result.data, 'base64'));
  console.log('screenshot', name);
}
const hasil = {};
try {
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.__audioCtxCount = 0;
    const Asli = window.AudioContext;
    window.AudioContext = class extends Asli {
      constructor(...a) { super(...a); window.__audioCtxCount++; }
    };` });
  await send('Page.navigate', { url: `${BASE}/harness.html` });
  await sleep(900);
  hasil.audioSebelumGesture = await evalJs('window.__audioCtxCount');
  hasil.konteksLahir = await evalJs('window.__gn.audio.konteksLahir');
  await shot('shell-desktop.png');
  // Klik Main = gesture asli.
  await evalJs(`document.getElementById('btn-main').click()`);
  await sleep(1600);
  hasil.audioSesudahGesture = await evalJs('window.__audioCtxCount');
  hasil.keadaanKonteks = await evalJs('window.__gn.audio.keadaanKonteks');
  hasil.hudSkor = await evalJs(`document.querySelector('.gn-chip strong').textContent`);
  hasil.frame = await evalJs('window.__gn.statistik()');
  await evalJs(`const b=document.getElementById('btn-jeda'); b.focus(); b.click()`);
  await sleep(350);
  hasil.fokusDiPanel = await evalJs(
    `document.querySelector('.gn-layar').contains(document.activeElement)`);
  await shot('shell-jeda-desktop.png');
  // Pengaturan dari panel jeda.
  await evalJs(`[...document.querySelectorAll('.gn-layar button')]
    .find(b => b.textContent === 'Pengaturan').click()`);
  await sleep(350);
  hasil.slider = await evalJs(`document.querySelectorAll('.gn-slider input').length`);
  await shot('shell-pengaturan-desktop.png');
  await evalJs(`[...document.querySelectorAll('.gn-layar button')]
    .find(b => b.textContent === 'Selesai').click()`);
  await sleep(200);
  await evalJs(`[...document.querySelectorAll('.gn-layar button')]
    .find(b => b.textContent === 'Lanjut').click()`);
  await sleep(200);
  hasil.fokusKembali = await evalJs(`document.activeElement.id`);
  await evalJs(`document.getElementById('btn-hasil').click()`);
  await sleep(500);
  hasil.kartu = await evalJs(`(() => { const i = document.querySelector('.gn-kartu-pratinjau');
    return i ? { alt: i.alt, lebar: i.naturalWidth, tinggi: i.naturalHeight } : null; })()`);
  await shot('shell-hasil-desktop.png');
  hasil.sentuh = await evalJs(`[...document.querySelectorAll('.gn-tombol')]
    .filter(b => b.offsetParent !== null)
    .map(b => ({ teks: b.textContent.trim(), h: Math.round(b.getBoundingClientRect().height),
      primer: b.classList.contains('gn-primer') }))`);
  // Mobile 390.
  await send('Emulation.setDeviceMetricsOverride',
    { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(500);
  hasil.overflow390 = await evalJs(
    'document.documentElement.scrollWidth - 390');
  await shot('shell-hasil-mobile.png');
  await evalJs(`[...document.querySelectorAll('.gn-layar button')]
    .find(b => b.textContent === 'Main lagi').click()`);
  await sleep(400);
  await shot('shell-mobile.png');
  hasil.sentuhMobile = await evalJs(`[...document.querySelectorAll('#panggung > .gn-isi .gn-tombol')]
    .map(b => ({ teks: b.textContent.trim(), h: Math.round(b.getBoundingClientRect().height),
      primer: b.classList.contains('gn-primer') }))`);
} finally {
  proc.kill(); server.close();
}
console.log(JSON.stringify({ ...hasil, consoleErrors }, null, 1));
const gagal = [];
if (hasil.audioSebelumGesture !== 0) gagal.push('AudioContext lahir sebelum gesture');
if (hasil.audioSesudahGesture !== 1) gagal.push('AudioContext tidak lahir sesudah gesture');
if (!hasil.fokusDiPanel) gagal.push('fokus tidak masuk panel');
if (hasil.fokusKembali !== 'btn-jeda') gagal.push('fokus tidak kembali ke pemicu: ' + hasil.fokusKembali);
if (!hasil.kartu || hasil.kartu.lebar !== 1200 || hasil.kartu.tinggi !== 630) gagal.push('kartu bukan 1200x630');
if (hasil.overflow390 > 0) gagal.push('overflow 390: ' + hasil.overflow390);
for (const t of [...(hasil.sentuh ?? []), ...(hasil.sentuhMobile ?? [])]) {
  if (t.h < (t.primer ? 52 : 44)) gagal.push(`sentuh ${t.teks} ${t.h}px`);
}
if (consoleErrors.length) gagal.push('console error: ' + consoleErrors.join('; '));
if (gagal.length) { console.error('GAGAL:', gagal.join(' | ')); process.exit(1); }
console.log('SMOKE GAM-1 LULUS');
