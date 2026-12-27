// Smoke CDP battle Arena: Worker lokal (wrangler dev, mode uji scramble
// diketahui) + halaman dist. Tuan rumah siaran belah dua, dua pemain
// lewat jalur WebMCP __arenaAi.execute yang sama, penonton, screenshot
// desktop+mobile, lalu fallback BroadcastChannel satu browser.
//   node tests/arena-battle-smoke.mjs   (sesudah build)
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/arena-battle-20261227');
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

const apiPort = 8800 + Math.floor(Math.random() * 200);
const wrangler = spawn('npx', ['wrangler', 'dev', '--config', 'workers/arena-battle/wrangler.jsonc',
  '--port', String(apiPort), '--ip', '127.0.0.1',
  '--var', 'ARENA_BATTLE_TEST_MODE:1', '--var', 'ARENA_TOKEN_PEPPER:uji-lokal'],
  { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
let wranglerLog = '';
wrangler.stdout.on('data', (d) => { wranglerLog += d; });
wrangler.stderr.on('data', (d) => { wranglerLog += d; });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let apiReady = false;
for (let i = 0; i < 60 && !apiReady; i++) {
  await sleep(500);
  apiReady = await fetch(`http://127.0.0.1:${apiPort}/api/arena/health`)
    .then((r) => r.ok).catch(() => false);
}
if (!apiReady) { console.error(wranglerLog.slice(-2000)); process.exit(1); }

const room = await (await fetch(`http://127.0.0.1:${apiPort}/api/arena/rooms`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ bestOf: 1, category: 'sequence', testScrambleMoves: ['R', 'U'] }),
})).json();
console.log('room', room.code);
const link = (role) => `${BASE}/tools/arena-ai/#battle=${room.code}&role=${role}&token=${room.tokens[role]}&api=127.0.0.1:${apiPort}`;

const port = 9600 + Math.floor(Math.random() * 300);
const proc = spawn(CHROME, ['--no-sandbox', '--use-angle=swiftshader', `--remote-debugging-port=${port}`, '--window-size=1440,900', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('devtools timeout')), 20000);
  proc.stderr.on('data', (d) => { if (String(d).includes('DevTools listening')) { clearTimeout(to); res(); } });
});
const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
const browserWs = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((r) => (browserWs.onopen = r));
let seq = 0;
const pending = new Map();
const consoleErrors = [];
browserWs.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  else if (msg.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(msg.params.exceptionDetails?.exception?.description ?? 'exception');
  }
};
const send = (method, params = {}, sessionId) => new Promise((resolve) => {
  const id = ++seq;
  pending.set(id, resolve);
  browserWs.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
});
async function openPage(url, width = 1440, height = 900, mobile = false) {
  const { result } = await send('Target.createTarget', { url: 'about:blank' });
  const targetId = result.targetId;
  const attach = await send('Target.attachToTarget', { targetId, flatten: true });
  const sessionId = attach.result.sessionId;
  const page = {
    sessionId,
    send: (method, params = {}) => send(method, params, sessionId),
    async eval(expression) {
      const res = await page.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (res.result?.exceptionDetails) {
        throw new Error(JSON.stringify(res.result.exceptionDetails).slice(0, 600));
      }
      return res.result?.result?.value;
    },
    async waitFor(expression, timeoutMs = 30000) {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        if (await page.eval(expression).catch(() => false)) return true;
        await sleep(400);
      }
      return false;
    },
    async close() { await send('Target.closeTarget', { targetId }); },
    async shot(name) {
      const res = await page.send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(SHOTS, name), Buffer.from(res.result.data, 'base64'));
      console.log('screenshot', name);
    },
  };
  await page.send('Page.enable');
  await page.send('Runtime.enable');
  await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
  await page.send('Page.navigate', { url });
  return page;
}

process.on('exit', () => { try { proc.kill(); } catch {} try { wrangler.kill(); } catch {} });
let failures = 0;
const check = (label, ok, extra = '') => { console.log(`${ok ? 'OK' : 'FAIL'} ${label} ${extra}`); if (!ok) failures++; };

const PART = process.env.SMOKE_PART || 'all';
if (PART !== 'local') {
const host = await openPage(link('host'));
check('host terhubung', await host.waitFor(`window.__arenaAi?.battle()?.view?.role === 'host'`));
const a = await openPage(link('A'), 760, 540);
const b = await openPage(link('B'), 760, 540);
check('pemain A terhubung', await a.waitFor(`window.__arenaAi?.battle()?.view?.role === 'A'`));
check('pemain B terhubung', await b.waitFor(`window.__arenaAi?.battle()?.view?.role === 'B'`));
await a.eval(`document.querySelector('[data-battle-name]').value = 'Model Alpha'; document.querySelector('[data-battle-ready]').click()`);
await b.eval(`document.querySelector('[data-battle-name]').value = 'Model Beta'; document.querySelector('[data-battle-ready]').click()`);
check('kedua siap di siaran', await host.waitFor(
  `window.__arenaAi.battle().view.players.A.ready && window.__arenaAi.battle().view.players.B.ready`));
await host.eval(`document.querySelector('[data-battle-start]').click()`);
check('inspeksi serentak', await host.waitFor(`window.__arenaAi.battle().view.phase === 'inspect'`));
const aState = await a.eval(`window.__arenaAi.execute('arena_get_state', {})`);
check('state WebMCP A hanya kubusnya', aState.slot === 'A' && aState.facelets.length === 54);
// Langkah dulu (inspeksi 17 detik nyata), screenshot sesudah fase solve
// agar capture swiftshader yang lambat tidak menghabiskan inspeksi.
await b.eval(`window.__arenaAi.execute('arena_make_move', { moves: ['F'] })`);
const aResultState = await a.eval(`window.__arenaAi.execute('arena_make_move', { moves: ["U'", "R'"] })`);
await sleep(900);
await host.shot('siaran-desktop-bergerak.png');
check('A selesai', aResultState.phase === 'done' || aResultState.solved_percent === 100, JSON.stringify(aResultState).slice(0, 200));
await b.eval(`window.__arenaAi.execute('arena_make_move', { moves: ["F'", "U'", "R'"] })`);
check('pertandingan selesai pemenang A', await host.waitFor(
  `window.__arenaAi.battle().view.phase === 'match-done' && window.__arenaAi.battle().view.winner === 'A'`));
const resultText = await host.eval(`document.querySelector('[data-battle-result]').textContent`);
check('teks pemenang tampil', /Model Alpha/.test(resultText), resultText);
await sleep(1200);
await host.shot('siaran-desktop-hasil.png');
// Replay host terverifikasi lewat panel.
await host.eval(`document.querySelector('[data-tab-btn="replay"]').click(); document.querySelector('[data-verify-replay]').click()`);
await sleep(600);
const verifyText = await host.eval(`document.querySelector('[data-verify-result]').textContent`);
check('replay battle terverifikasi', /Replay cocok/.test(verifyText), verifyText);
await a.close(); await b.close();
// Mobile siaran penonton.
const specMobile = await openPage(link('spectator'), 390, 844, true);
check('penonton mobile terhubung', await specMobile.waitFor(`window.__arenaAi?.battle()?.view?.role === 'spectator'`));
await sleep(2500);
const overflow = await specMobile.eval(`Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)`);
check('mobile siaran tanpa meluber', overflow <= 390, `scrollWidth=${overflow}`);
await specMobile.shot('siaran-mobile-penonton.png');
// Papan data (mode uji tidak masuk ranking).
await host.eval(`document.querySelector('[data-tab-btn="battle"]').click(); document.querySelector('[data-ranking-load]').click()`);
await sleep(800);
const rankingText = await host.eval(`document.querySelector('[data-ranking-board]').textContent`);
check('papan data tampil jujur', /self-reported|Belum ada/.test(rankingText), rankingText.slice(0, 120));

}
// Fallback BroadcastChannel satu browser.
if (PART !== 'online') {
const localHost = await openPage(`${BASE}/tools/arena-ai/`);
await localHost.waitFor(`!!window.__arenaAi`);
await localHost.eval(`document.querySelector('[data-battle-bestof]').value = '1'; window.__arenaAi.createLocalBattle()`);
await sleep(500);
const localLinks = await localHost.eval(
  `[...document.querySelectorAll('[data-battle-link]')].map((i) => i.value)`);
check('tautan lokal dibuat', localLinks.length === 3, localLinks.join(' '));
const localA = await openPage(localLinks[0]);
const localB = await openPage(localLinks[1]);
check('pemain lokal A gabung', await localA.waitFor(`window.__arenaAi?.battle()?.view?.role === 'A'`));
check('pemain lokal B gabung', await localB.waitFor(`window.__arenaAi?.battle()?.view?.role === 'B'`));
await localA.eval(`document.querySelector('[data-battle-ready]').click()`);
await localB.eval(`document.querySelector('[data-battle-ready]').click()`);
await sleep(500);
await localHost.eval(`document.querySelector('[data-battle-start]').click()`);
check('battle lokal inspeksi', await localA.waitFor(`window.__arenaAi.battle().view.phase === 'inspect'`));
await localA.eval(`window.__arenaAi.execute('arena_make_move', { move: 'R' })`);
await localA.eval(`window.__arenaAi.execute('arena_finish', {})`);
await localB.eval(`window.__arenaAi.execute('arena_finish', {})`);
check('battle lokal selesai', await localHost.waitFor(`window.__arenaAi.battle().view.phase === 'match-done'`));
await sleep(1000);
await localHost.shot('battle-lokal-desktop.png');

}
console.log('console errors:', consoleErrors.slice(0, 5));
check('0 console error', consoleErrors.length === 0);
browserWs.close();
proc.kill();
wrangler.kill();
server.close();
process.exit(failures ? 1 : 0);
