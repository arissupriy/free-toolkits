// Smoke Arena agent-first 2026-12-28 (dist lokal, sesudah build):
// Demo Agent menyelesaikan attempt live + feed, banner WebMCP jujur,
// executeTool langsung arena_new_attempt sesudah Hubungkan Agent Saya.
//   node tests/arena-agent-first-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/arena-agent-first-20261228');
mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.wasm': 'application/wasm', '.txt': 'text/plain', '.xml': 'application/xml', '.webmanifest': 'application/manifest+json' };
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const check = (label, ok, extra = '') => {
  console.log(`${ok ? 'OK' : 'FAIL'} ${label} ${extra}`);
  if (!ok) failures++;
};

const port = 9800 + Math.floor(Math.random() * 150);
const proc = spawn(CHROME, ['--no-sandbox', '--use-angle=swiftshader', '--enable-features=WebMCP',
  '--disable-frame-rate-limit', `--remote-debugging-port=${port}`, '--window-size=1024,640', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] });
await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('devtools timeout')), 20000);
  proc.stderr.on('data', (d) => { if (String(d).includes('DevTools listening')) { clearTimeout(to); res(); } });
});
const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0;
const pending = new Map();
const consoleErrors = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return; }
  if (msg.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(msg.params.exceptionDetails?.exception?.description ?? 'exception');
  }
};
const send = (method, params = {}, sessionId) => new Promise((resolve) => {
  const id = ++seq; pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
});
async function openPage(url, width = 1024, height = 640, mobile = false) {
  const { result } = await send('Target.createTarget', { url: 'about:blank' });
  const targetId = result.targetId;
  const attach = await send('Target.attachToTarget', { targetId, flatten: true });
  const sessionId = attach.result.sessionId;
  const page = {
    send: (m, p = {}) => send(m, p, sessionId),
    async eval(expression) {
      const res = await page.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (res.result?.exceptionDetails) throw new Error(JSON.stringify(res.result.exceptionDetails).slice(0, 500));
      return res.result?.result?.value;
    },
    async waitFor(expression, timeoutMs = 30000) {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        if (await page.eval(expression).catch(() => false)) return true;
        await sleep(300);
      }
      return false;
    },
    async shot(name) { if (process.env.NO_SHOTS === '1') return;
      const vp = await page.eval(`({x:0,y:0,width:innerWidth,height:innerHeight})`);
      const res = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 72, clip: { ...vp, scale: 0.65 } });
      writeFileSync(join(SHOTS, name), Buffer.from(res.result.data, 'base64'));
      console.log('screenshot', name);
    },
    async close() { await send('Target.closeTarget', { targetId }); },
  };
  await page.send('Page.enable');
  await page.send('Runtime.enable');
  await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
  await page.send('Page.navigate', { url });
  return page;
}


const page = await openPage(`${BASE}/tools/arena-ai/`, 1440, 900);
check('hook siap', await page.waitFor(`!!window.__arenaAi`));
await sleep(2500);
const initial = await page.eval(`({
  demo: !!document.querySelector('[data-demo]'),
  connect: !!document.querySelector('[data-connect]'),
  manualInDetails: !!document.querySelector('details [data-move]'),
  manualVisible: document.querySelector('[data-move]').checkVisibility(),
  connection: document.querySelector('[data-agent-connection]').textContent,
  hud: document.querySelector('[data-hud-name]').textContent,
})`);
check('wajah agent-first: demo + hubungkan tampil', initial.demo && initial.connect, JSON.stringify(initial));
check('manual terlipat, bukan wajah utama', initial.manualInDetails && !initial.manualVisible);
check('banner jujur menunggu agent, bukan terhubung', /WebMCP siap — menunggu agent memanggil/.test(initial.connection), initial.connection);
await page.shot('desktop-awal.jpg');

// Demo Agent bermain live sampai solved; feed harus bergerak.
await page.eval(`document.querySelector('[data-demo]').click()`);
const feedMoving = await page.waitFor(`document.querySelectorAll('[data-feed] li').length >= 5`, 60000);
check('feed langkah demo bergerak live', feedMoving);
await page.shot('desktop-demo-live.jpg');
const demoDone = await page.waitFor(
  `/✓/.test(document.querySelector('[data-result]').textContent)`, 90000);
const demoState = await page.eval(`({
  status: document.querySelector('[data-status]').textContent,
  result: document.querySelector('[data-result]').textContent,
  hudName: document.querySelector('[data-hud-name]').textContent,
  hudMeta: document.querySelector('[data-hud-meta]').textContent,
  feed: document.querySelectorAll('[data-feed] li').length,
  model: document.querySelector('[data-model-name]').value,
})`);
check('Demo Agent menyelesaikan attempt live', demoDone, JSON.stringify(demoState));
check('HUD demo + solved 100%', /Demo Agent/.test(demoState.hudName) && /100%/.test(demoState.hudMeta), JSON.stringify(demoState));
await page.shot('desktop-demo-selesai.jpg');

// Hubungkan Agent Saya -> executeTool langsung arena_new_attempt + move.
await page.eval(`document.querySelector('[data-connect]').click()`);
await sleep(400);
const direct = await page.eval(`(async () => {
  const api = document.modelContext;
  const tools = await api.getTools();
  const call = async (name, input) => JSON.parse(await api.executeTool(tools.find(t => t.name === name), input));
  const started = await call('arena_new_attempt', {});
  const after = await call('arena_make_move', { move: 'R' });
  return { names: tools.map(t => t.name), phase: started.phase, facelets: started.facelets?.length,
    moves: after.moves_used,
    connection: document.querySelector('[data-agent-connection]').textContent,
    feed: document.querySelectorAll('[data-feed] li').length };
})()`);
check('WebMCP langsung: 6 fungsi, new_attempt + make_move',
  direct.names.length === 6 && direct.facelets === 54 && direct.moves === 1, JSON.stringify(direct));
check('banner berubah agent aktif pada panggilan pertama',
  /Agent aktif — memanggil/.test(direct.connection), direct.connection);

// Mobile EN.
const mobile = await openPage(`${BASE}/en/tools/arena-ai/`, 390, 844, true);
check('hook mobile EN siap', await mobile.waitFor(`!!window.__arenaAi`));
await sleep(2500);
const m = await mobile.eval(`({
  overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
  demo: document.querySelector('[data-demo]').textContent.includes('Demo Agent plays'),
  connect: document.querySelector('[data-connect]').textContent.includes('Connect My Agent'),
})`);
check('mobile EN tanpa meluber, demo+connect EN', m.overflow <= 390 && m.demo && m.connect, JSON.stringify(m));
await mobile.shot('mobile-en-awal.jpg');
console.log('console errors:', consoleErrors.slice(0, 5));
check('0 console error', consoleErrors.length === 0);
ws.close(); proc.kill(); server.close();
process.exit(failures ? 1 : 0);
