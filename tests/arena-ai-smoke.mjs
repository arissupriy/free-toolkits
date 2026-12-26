// Smoke CDP Arena AI: attempt nyata lewat fungsi WebMCP (hook __arenaAi
// memakai jalur executeArena yang sama), solve dari state, replay
// terverifikasi, screenshot desktop+mobile. Jalankan sesudah build:
//   node tests/arena-ai-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/arena-ai-20261226');
mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.mjs': 'text/javascript', '.txt': 'text/plain', '.xml': 'application/xml' };
const server = createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = join(DIST, normalize(path));
  if (!file.startsWith(DIST) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const port = 9600 + Math.floor(Math.random() * 300);
const proc = spawn(CHROME, ['--no-sandbox', '--use-angle=swiftshader', `--remote-debugging-port=${port}`, '--window-size=1440,900', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('devtools timeout')), 20000);
  proc.stderr.on('data', (d) => { if (String(d).includes('DevTools listening')) { clearTimeout(to); res(); } });
});
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0; const pending = new Map(); const events = []; const consoleErrors = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  else if (msg.method) {
    events.push(msg.method);
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(msg.params.exceptionDetails?.exception?.description ?? 'exception');
    }
  }
};
const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
const evalJs = async (expression) => {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) throw new Error(JSON.stringify(res.result.exceptionDetails).slice(0, 500));
  return res.result?.result?.value;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function shot(name) {
  const res = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, name), Buffer.from(res.result.data, 'base64'));
  console.log('screenshot', name);
}
let failures = 0;
const check = (label, ok, extra = '') => { console.log(`${ok ? 'OK' : 'FAIL'} ${label} ${extra}`); if (!ok) failures++; };

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${BASE}/tools/arena-ai/` });
let hookReady = false;
for (let i = 0; i < 60 && !hookReady; i++) { await sleep(500); hookReady = await evalJs(`!!window.__arenaAi`).catch(() => false); }
check('hook arena siap', hookReady);
await sleep(2500);
await shot('desktop-id-awal.png');
// Attempt + solve: baca state, selesaikan dengan solver sederhana di halaman
// memakai urutan dari replay tidak tersedia — jadi uji jalur fungsi dengan
// langkah legal lalu finish DNF, plus attempt kedua diselesaikan via
// tempel invers tidak mungkin tanpa scramble. Sebagai gantinya: mainkan
// sequence legal, verifikasi state berubah, finish, replay terverifikasi.
const flow = await evalJs(`(async () => {
  const ex = window.__arenaAi.execute;
  await window.__arenaAi.newAttempt();
  const s0 = await ex('arena_get_state', {});
  const moves = await ex('arena_list_moves', {});
  const s1 = await ex('arena_make_move', { move: 'R' });
  const s2 = await ex('arena_make_move', { moves: ['U', "R'", "U'"] });
  let illegal = '';
  try { await ex('arena_make_move', { move: 'X' }); } catch (e) { illegal = String(e.message); }
  const result = await ex('arena_finish', {});
  const got = await ex('arena_get_result', {});
  return { s0, moves: moves.legal_moves.length, s1moves: s1.moves_used, s2moves: s2.moves_used,
    illegal, result, attempts: got.attempts,
    commitment: document.querySelector('[data-commitment]').textContent,
    resultText: document.querySelector('[data-result]').textContent };
})()`);
console.log(JSON.stringify(flow, null, 1).slice(0, 1600));
check('state facelets 54', flow.s0.facelets?.length === 54);
check('fase inspeksi', flow.s0.phase === 'inspect');
check('18 langkah legal', flow.moves === 18);
check('langkah tercatat', flow.s1moves === 1 && flow.s2moves === 4);
check('ilegal ditolak', flow.illegal.includes('Illegal'));
check('komitmen hash tampil', /^[0-9a-f]{64}$/.test(flow.commitment));
check('hasil attempt ada', !!flow.result && flow.attempts === 1);
await evalJs(`document.querySelector('[data-tab-btn="replay"]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-verify-replay]').click()`);
await sleep(500);
const verifyText = await evalJs(`document.querySelector('[data-verify-result]').textContent`);
check('replay terverifikasi', /cocok/.test(verifyText), verifyText);
await shot('desktop-id-hasil.png');
// Panel manual: attempt baru lalu klik tombol langkah.
await evalJs(`window.__arenaAi.newAttempt()`);
await sleep(1500);
await evalJs(`document.querySelector('[data-tab-btn="match"]').click(); document.querySelector('[data-move="U"]').click()`);
await sleep(600);
const phase = await evalJs(`document.querySelector('[data-phase]').textContent`);
check('panel manual memulai timer', /Menyelesaikan/.test(phase), phase);
// Mobile + EN.
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: `${BASE}/en/tools/arena-ai/` });
for (let i = 0; i < 60; i++) { await sleep(500); if (await evalJs(`!!document.body && !!window.__arenaAi`).catch(() => false)) break; }
await sleep(2500);
const overflow = await evalJs(`Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)`);
check('mobile EN tanpa meluber', overflow <= 390, `scrollWidth=${overflow}`);
const enText = await evalJs(`document.querySelector('[data-arena-ai]').textContent.includes('New attempt')`);
check('EN tampil', enText);
await shot('mobile-en.png');
console.log('console errors:', consoleErrors.slice(0, 5));
check('0 console error', consoleErrors.length === 0);
ws.close(); proc.kill(); server.close();
process.exit(failures ? 1 : 0);
