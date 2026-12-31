// Smoke regresi perbaikan demo Arena 2026-12-27 (dist lokal, sesudah build):
// isolasi mode, kontrol DNF, kamera, publish opt-in, tautan, WebMCP langsung.
//   node tests/arena-perbaikan-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/arena-perbaikan-20261227');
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

const page = await openPage(`${BASE}/tools/arena-ai/`);
check('hook siap', await page.waitFor(`!!window.__arenaAi`));
await sleep(2500);

// Status awal bukan "State tersalin", kontrol terkunci, publish opt-in.
const initial = await page.eval(`({
  status: document.querySelector('[data-status]').textContent,
  movesDisabled: [...document.querySelectorAll('[data-move]')].every(b => b.disabled),
  publishChecked: document.querySelector('[data-battle-publish]').checked,
})`);
check('status awal jujur', !/tersalin/i.test(initial.status), initial.status);
check('tombol gerakan terkunci sebelum attempt', initial.movesDisabled);
check('publish ranking default mati (opt-in)', initial.publishChecked === false);

// WebMCP langsung sebagai agent lewat document.modelContext.
await page.eval(`window.__arenaAi.newAttempt()`);
await sleep(700);
const direct = await page.eval(`(async () => {
  const api = document.modelContext;
  const tools = await api.getTools();
  const call = async (name, input) => JSON.parse(await api.executeTool(tools.find(t => t.name === name), input));
  const state = await call('arena_get_state', {});
  const after = await call('arena_make_move', { move: 'R' });
  const fin = await call('arena_finish', {});
  const res = await call('arena_get_result', {});
  return { names: tools.map(t => t.name), facelets: state.facelets?.length,
    moves: after.moves_used, penalty: fin.penalty, attempts: res.attempts };
})()`);
check('WebMCP langsung get_state/make_move/finish/result',
  direct.names.length === 6 && direct.facelets === 54 && direct.moves === 1 && direct.penalty === 'DNF',
  JSON.stringify(direct));
await sleep(1200);
await page.shot('sesudah-single-dnf.jpg');
const afterDnf = await page.eval(`({
  movesDisabled: [...document.querySelectorAll('[data-move]')].every(b => b.disabled),
  finishDisabled: document.querySelector('[data-finish]').disabled,
  connection: document.querySelector('[data-agent-connection]').textContent,
  agentStatus: document.querySelector('[data-agent-status]').textContent,
})`);
check('sesudah DNF tombol gerakan terkunci', afterDnf.movesDisabled && afterDnf.finishDisabled);
check('banner koneksi agent persisten sesudah gerakan+DNF',
  /WebMCP siap|Agent aktif/.test(afterDnf.connection), afterDnf.connection);
check('status agent sesudah DNF tidak basi',
  /DNF/.test(afterDnf.agentStatus), afterDnf.agentStatus);

// Drop baru + kamera drag ekstrem tidak top-down (screenshot sesudah).
await page.eval(`document.querySelector('[data-paste]').value = "R U"`);
await page.eval(`window.__arenaAi.newAttempt()`);
await sleep(300);
const pasteCleared = await page.eval(`document.querySelector('[data-paste]').value`);
check('kotak tempel dibersihkan attempt baru', pasteCleared === '', JSON.stringify(pasteCleared));
const timerA = await page.eval(`document.querySelector('[data-timer]').textContent`);
await sleep(450);
const timerB = await page.eval(`document.querySelector('[data-timer]').textContent`);
check('teks timer DOM bergerak mengikuti inspeksi', timerA !== timerB, `${timerA} -> ${timerB}`);
await sleep(3800);
await page.shot('sesudah-drop-mendarat.jpg');
const rect = await page.eval(`(() => { const r = document.querySelector('[data-stage]').getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`);
const cx = rect.x + rect.width / 2;
const cy = rect.y + rect.height / 2;
await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'left', clickCount: 1 });
for (let i = 1; i <= 12; i++) {
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx, y: cy - i * 40, button: 'left' });
  await sleep(30);
}
await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx, y: cy - 480, button: 'left', clickCount: 1 });
await sleep(700);
await page.shot('sesudah-kamera-drag-ekstrem.jpg');

// Battle lokal: tautan tidak meluber, lalu Attempt baru keluar battle.
await page.eval(`document.querySelector('[data-tab-btn="battle"]').click();
  document.querySelector('[data-battle-bestof]').value = '1';
  window.__arenaAi.createLocalBattle()`);
await sleep(900);
const links = await page.eval(`[...document.querySelectorAll('[data-battle-link]')].map(i => i.value)`);
check('tautan battle lokal dibuat', links.length === 3);
const linkOverflow = await page.eval(`(() => {
  const rows = [...document.querySelectorAll('.aa-link-row')];
  return rows.map(r => ({ scroll: r.scrollWidth, client: r.clientWidth,
    btnRight: r.querySelector('button').getBoundingClientRect().right,
    panelRight: document.querySelector('[data-panel="battle"]').getBoundingClientRect().right }));
})()`);
check('baris tautan tidak meluber, tombol salin di dalam panel',
  linkOverflow.every((r) => r.scroll <= r.client + 1 && r.btnRight <= r.panelRight + 1),
  JSON.stringify(linkOverflow));
const praRonde = await page.eval(`({
  phase: document.querySelector('[data-score-phase]').textContent,
  status: document.querySelector('[data-battle-status]').textContent,
})`);
check('kubus battle pra-ronde dilabeli belum diacak',
  /Pra-ronde/.test(praRonde.phase) && /scramble dibuat saat ronde dimulai/.test(praRonde.status),
  JSON.stringify(praRonde));
await page.shot('sesudah-battle-host.jpg');
const pA = await openPage(links[0], 640, 480);
const pB = await openPage(links[1], 640, 480);
check('pemain lokal gabung',
  await pA.waitFor(`window.__arenaAi?.battle()?.view?.role === 'A'`, 60000)
  && await pB.waitFor(`window.__arenaAi?.battle()?.view?.role === 'B'`, 60000));
await pA.eval(`document.querySelector('[data-battle-ready]').click()`);
await pB.eval(`document.querySelector('[data-battle-ready]').click()`);
await sleep(600);
await page.eval(`document.querySelector('[data-battle-start]').click()`);
check('battle inspeksi, scoreboard tampil', await page.waitFor(
  `window.__arenaAi.battle().view.phase === 'inspect' && !document.querySelector('[data-scoreboard]').hidden`, 60000));
await sleep(2500);
await page.shot('sesudah-battle-siaran.jpg');
// Attempt baru dari host: keluar battle, satu kubus, scoreboard mati.
await page.eval(`document.querySelector('[data-new]').click()`);
await sleep(1500);
const exited = await page.eval(`({
  battle: window.__arenaAi.battle(),
  scoreboardHidden: document.querySelector('[data-scoreboard]').hidden,
  phase: document.querySelector('[data-phase]').textContent,
  roomHidden: document.querySelector('[data-battle-room]').hidden,
  matchTab: document.querySelector('.aa-tabs [data-tab-btn="match"]').getAttribute('aria-selected'),
  matchPanelHidden: document.querySelector('[data-panel="match"]').hidden,
  battlePanelHidden: document.querySelector('[data-panel="battle"]').hidden,
})`);
check('Attempt baru keluar battle ke single bersih',
  exited.battle === null && exited.scoreboardHidden && exited.roomHidden,
  JSON.stringify(exited));
check('keluar battle panel kembali tab Pertandingan',
  exited.matchTab === 'true' && !exited.matchPanelHidden && exited.battlePanelHidden,
  JSON.stringify(exited));
await sleep(3000);
await page.shot('sesudah-keluar-battle-single.jpg');
await pA.close(); await pB.close();

// EN mobile. Halaman utama ditutup dulu: konteks WebGL swiftshader
// bertumpuk membuat EN sangat lambat di headless.
await page.close();
const en = await openPage(`${BASE}/en/tools/arena-ai/`, 390, 844, true);
check('EN hook siap', await en.waitFor(`!!window.__arenaAi`));
await sleep(2200);
await en.eval(`window.__arenaAi.newAttempt()`);
await sleep(3400);
const enOverflow = await en.eval(`Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)`);
check('EN mobile tanpa meluber', enOverflow <= 390, `scrollWidth=${enOverflow}`);
await en.shot('sesudah-en-mobile.jpg');
await en.close();

check('0 console error', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
ws.close(); proc.kill(); server.close();
process.exit(failures ? 1 : 0);
