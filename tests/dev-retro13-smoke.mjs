// Smoke CDP RETRO-13 developer B sisa (390px terisi + screenshot desktop/mobile).
// Pakai sesudah build: node tests/sec-retro12-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/retro-13');
mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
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
const port = 10100 + Math.floor(Math.random() * 200);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, '--window-size=1280,900', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('devtools timeout')), 20000);
  proc.stderr.on('data', (d) => { if (String(d).includes('DevTools listening')) { clearTimeout(to); res(); } });
});
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function evalJs(expr) {
  const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) throw new Error('eval: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 700));
  return res.result?.result?.value;
}
async function waitFor(expr, timeout = 60000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if (await evalJs(`Boolean(${expr})`)) return true; await sleep(250); }
  throw new Error('timeout: ' + label + ' :: ' + await evalJs(`document.body.innerText.slice(0,600)`).catch(() => '?'));
}
await send('Page.enable'); await send('Runtime.enable'); await send('DOM.enable');
async function setViewport(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: w < 600 ? 2 : 1, mobile: w < 600 }); await sleep(450); }
await setViewport(390, 844);
const results = [];
function check(name, ok, detail = '') { results.push(ok); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`); if (!ok) process.exitCode = 1; }
async function goto(slug) { await send('Page.navigate', { url: `${BASE}/tools/${slug}/` }); await waitFor(`document.readyState==='complete'`, 20000, slug); await sleep(800); }
const TOUCH = `(() => { const root=document.querySelector('[data-dev-tool]'); const bad=[];
  root.querySelectorAll('button,select,input[type=text],input[type=search]').forEach(el=>{
    const r=el.getBoundingClientRect(); if(!r.width&&!r.height)return;
    if(r.height<43.5)bad.push((el.id||el.className||el.tagName)+' '+Math.round(r.width)+'x'+Math.round(r.height));});
  const prim=[...root.querySelectorAll('.btn-primary')].filter(e=>e.getBoundingClientRect().height>0);
  return {bad, overflow:document.documentElement.scrollWidth-390,
    primaryH: prim.length?Math.min(...prim.map(e=>Math.round(e.getBoundingClientRect().height))):0}; })()`;
async function audit(slug) { const a = await evalJs(TOUCH); check(`${slug}: sentuh≥44 primer≥52 overflow0`, a.bad.length === 0 && a.overflow <= 0 && (a.primaryH === 0 || a.primaryH >= 52), JSON.stringify(a)); }
async function shots(slug, focusSel) {
  await evalJs(`(document.querySelector('${focusSel}')||document.querySelector('[data-dev-tool]')).scrollIntoView({block:'center'})`); await sleep(550);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('[data-dev-tool]').scrollIntoView()`); await sleep(600);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}
const setPane = (text) => evalJs(`(() => { const ta=document.querySelector('[data-dev-tool] textarea.dev-textarea');
  ta.value=${JSON.stringify(text)}; ta.dispatchEvent(new Event('input',{bubbles:true})); return ta.value.length; })()`);

// ---------- code-minifier-beautifier ----------
await goto('code-minifier-beautifier');
await waitFor(`!document.querySelector('#fmt-ratio').hidden`, 60000, 'batang rasio minifier');
await sleep(800);
let fmt = await evalJs(`(() => ({ badge: document.querySelector('#fmt-ratio-badge').textContent,
  inW: document.querySelector('#fmt-ratio-in').style.width,
  outW: document.querySelector('#fmt-ratio-out').style.width,
  inVal: document.querySelector('#fmt-ratio-in-val').textContent,
  outVal: document.querySelector('#fmt-ratio-out-val').textContent }))()`);
check('minifier: batang rasio terisi + badge delta', fmt.badge.length > 0 && parseFloat(fmt.inW) > 0 && parseFloat(fmt.outW) > 0, JSON.stringify(fmt));
await evalJs(`document.querySelector('[data-mode="minify"]').click()`);
await waitFor(`document.querySelector('#fmt-status').textContent.includes('minify')`, 60000, 'minify jalan');
await sleep(800);
fmt = await evalJs(`(() => ({ badge: document.querySelector('#fmt-ratio-badge').textContent,
  outW: parseFloat(document.querySelector('#fmt-ratio-out').style.width) }))()`);
check('minifier: mode minify hemat, batang keluar menyusut', /hemat/.test(fmt.badge) && fmt.outW < 100, JSON.stringify(fmt));
await evalJs(`document.querySelector('[data-view="diff"]').click()`);
await sleep(400);
fmt = await evalJs(`(() => ({ del: document.querySelectorAll('#fmt-diff .r13-diff-del').length,
  ins: document.querySelectorAll('#fmt-diff .r13-diff-ins').length,
  resultHidden: document.querySelector('#fmt-result').hidden }))()`);
check('minifier: toggle diff menampilkan hapus+tambah', fmt.del >= 1 && fmt.ins >= 1 && fmt.resultHidden, JSON.stringify(fmt));
await audit('code-minifier-beautifier');
await shots('code-minifier-beautifier', '#fmt-ratio');

// ---------- cron-parser ----------
await goto('cron-parser');
await waitFor(`document.querySelectorAll('#cron-strip .r13-cron-day').length===7`, 60000, 'linimasa cron');
await sleep(600);
let cron = await evalJs(`(() => ({ days: document.querySelectorAll('#cron-strip .r13-cron-day').length,
  dots: document.querySelectorAll('#cron-strip .r13-cron-dot').length,
  runs: document.querySelectorAll('#cron-runs li').length,
  chips: document.querySelectorAll('[data-chips] [data-chip]').length,
  pressed: document.querySelector('[data-chips] [data-chip][aria-pressed="true"]')?.textContent.trim(),
  readout: document.querySelector('#cron-readout').textContent }))()`);
check('cron: strip 7 hari + titik dari next-runs + PresetChips aktif',
  cron.days === 7 && cron.dots >= 1 && cron.dots <= cron.runs && cron.chips === 9 && /Hari kerja/.test(cron.pressed || ''),
  JSON.stringify(cron).slice(0, 260));
await evalJs(`[...document.querySelectorAll('[data-chips] [data-chip]')].find(b=>b.value==='*/15 * * * *').click()`);
await waitFor(`document.querySelector('#cron-expr').value==='*/15 * * * *' && document.querySelectorAll('#cron-strip .r13-cron-dot').length>=5`, 60000, 'preset 15 menit');
await sleep(600);
cron = await evalJs(`(() => ({ dots: document.querySelectorAll('#cron-strip .r13-cron-dot').length,
  today: document.querySelectorAll('#cron-strip .r13-cron-day')[0].querySelectorAll('.r13-cron-dot').length,
  readout: document.querySelector('#cron-readout').textContent }))()`);
check('cron: preset tiap 15 menit -> titik menumpuk hari ini', cron.today >= 5, JSON.stringify(cron).slice(0, 220));
await evalJs(`document.querySelectorAll('#cron-strip .r13-cron-day')[2].click()`);
await sleep(300);
cron = await evalJs(`document.querySelector('#cron-readout').textContent`);
check('cron: ketuk hari mengubah readout', cron.length > 10, cron.slice(0, 120));
await audit('cron-parser');
await shots('cron-parser', '#cron-timeline');

// ---------- curl-converter ----------
await goto('curl-converter');
await evalJs(`document.querySelector('[data-dev-tool] [data-action="sample"]').click()`);
await waitFor(`document.querySelectorAll('#curl-kv .r13-kv-row').length>=2`, 60000, 'inspektor curl');
await sleep(500);
let curl = await evalJs(`(() => ({ method: document.querySelector('#curl-method').value,
  url: document.querySelector('#curl-url').value,
  rows: document.querySelectorAll('#curl-kv .r13-kv-row').length,
  code: document.querySelector('#curl-result').innerText }))()`);
check('curl: inspektor terisi dari mesin', curl.method === 'POST' && curl.url.includes('api.contoh.id') && curl.rows === 2 && curl.code.includes('fetch('), JSON.stringify({ ...curl, code: curl.code.slice(0, 80) }));
await evalJs(`(() => { const v=document.querySelectorAll('#curl-kv [data-kv-value]')[0];
  v.value='text/plain'; v.dispatchEvent(new Event('input',{bubbles:true}));
  const m=document.querySelector('#curl-method'); m.value='PUT'; m.dispatchEvent(new Event('change',{bubbles:true})); })()`);
await sleep(400);
curl = await evalJs(`(() => ({ code: document.querySelector('#curl-result').innerText,
  badge: !document.querySelector('#curl-edited').hidden }))()`);
check('curl: edit KV+metode memancarkan ulang Fetch', curl.code.includes('"text/plain"') && curl.code.includes('method: "PUT"') && curl.badge, curl.code.slice(0, 200).replace(/\n/g, ' '));
await evalJs(`document.querySelector('[data-target="go"]').click()`);
await sleep(400);
curl = await evalJs(`document.querySelector('#curl-result').innerText`);
check('curl: suntingan ikut ke Go', curl.includes('http.NewRequest("PUT"') && curl.includes('req.Header.Set("Content-Type", "text/plain")'), curl.slice(0, 160).replace(/\n/g, ' '));
await evalJs(`document.querySelector('#curl-kv-add').click()`);
await sleep(200);
await evalJs(`(() => { const rows=document.querySelectorAll('#curl-kv .r13-kv-row'); const last=rows[rows.length-1];
  const n=last.querySelector('[data-kv-name]'); n.value='X-Jejak'; n.dispatchEvent(new Event('input',{bubbles:true}));
  const v=last.querySelector('[data-kv-value]'); v.value='abc'; v.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(300);
curl = await evalJs(`document.querySelector('#curl-result').innerText`);
check('curl: tambah header muncul di kode Go', curl.includes('req.Header.Set("X-Jejak", "abc")'), '');
await evalJs(`document.querySelector('#curl-reset').click()`);
await sleep(300);
curl = await evalJs(`(() => ({ code: document.querySelector('#curl-result').innerText,
  badge: !document.querySelector('#curl-edited').hidden,
  method: document.querySelector('#curl-method').value }))()`);
check('curl: atur ulang kembali ke hasil mesin', curl.method === 'POST' && !curl.badge && curl.code.includes('"application/json"'), '');
await audit('curl-converter');
await shots('curl-converter', '.r13-insp');

// ---------- html-entities ----------
await goto('html-entities');
await evalJs(`document.querySelector('[data-dev-tool] [data-action="sample"]').click()`);
await waitFor(`document.querySelectorAll('#ent-strip .r13-ent-chip').length>=3`, 60000, 'chip entitas');
await sleep(500);
let ent = await evalJs(`(() => ({ chips: [...document.querySelectorAll('#ent-strip .r13-ent-chip')].map(c=>c.innerText.replace(/\\n/g,' ')),
  result: document.querySelector('#ent-result').innerText.slice(0,120),
  renderedTags: document.querySelectorAll('#ent-result .kartu, #ent-strip .kartu').length }))()`);
check('entities: chip char→entitas, HTML tidak dirender',
  ent.chips.some((c) => c.includes('&lt;')) && ent.chips.some((c) => c.includes('&amp;')) && ent.renderedTags === 0,
  JSON.stringify(ent.chips).slice(0, 240));
await evalJs(`document.querySelector('[data-dir="decode"]').click()`);
await waitFor(`document.querySelector('#ent-result').innerText.includes('café')`, 60000, 'decode jalan');
await sleep(500);
ent = await evalJs(`(() => ({ chips: [...document.querySelectorAll('#ent-strip .r13-ent-chip')].map(c=>c.innerText.replace(/\\n/g,' ')) }))()`);
check('entities: decode chip entitas→char', ent.chips.some((c) => c.includes('&mdash;')) && ent.chips.some((c) => c.includes('&#xE9;')), JSON.stringify(ent.chips).slice(0, 240));
await audit('html-entities');
await shots('html-entities', '#ent-pairs');

console.log(`\nRETRO-13 smoke: ${results.filter(Boolean).length}/${results.length} lolos · screenshot di ${SHOTS}`);
ws.close(); server.close(); proc.kill();
process.exit(process.exitCode || 0);
