// Smoke CDP RETRO-10 kripto B (390px terisi + screenshot desktop/mobile).
// Pakai sesudah build: node tests/crypto-retro9-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || '/tmp/retro10-shots';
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
const port = 9900 + Math.floor(Math.random() * 200);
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
  if (res.result?.exceptionDetails) throw new Error('eval: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 600));
  return res.result?.result?.value;
}
async function waitFor(expr, timeout = 60000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if (await evalJs(`Boolean(${expr})`)) return true; await sleep(250); }
  throw new Error('timeout: ' + label + ' :: ' + await evalJs(`document.body.innerText.slice(0,400)`).catch(() => '?'));
}
await send('Page.enable'); await send('Runtime.enable');
async function setViewport(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: w < 600 ? 2 : 1, mobile: w < 600 }); await sleep(450); }
await setViewport(390, 844);
const results = [];
function check(name, ok, detail = '') { results.push(ok); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`); if (!ok) process.exitCode = 1; }
async function goto(slug) { await send('Page.navigate', { url: `${BASE}/tools/${slug}/` }); await waitFor(`document.readyState==='complete'`, 20000, slug); await sleep(800); }
const TOUCH = `(() => { const root=document.querySelector('[data-text-tool]'); const bad=[];
  root.querySelectorAll('button,select,input[type=text],input[type=number],input[type=range]').forEach(el=>{
    if(el.type==='hidden'||el.type==='file')return; const r=el.getBoundingClientRect();
    if(!r.width&&!r.height)return; if(r.height<43.5)bad.push((el.id||el.className||el.tagName)+' '+Math.round(r.width)+'x'+Math.round(r.height));});
  const prim=[...root.querySelectorAll('.btn-primary')].filter(e=>e.getBoundingClientRect().height>0);
  return {bad, overflow:document.documentElement.scrollWidth-innerWidth,
    primaryH: prim.length?Math.min(...prim.map(e=>Math.round(e.getBoundingClientRect().height))):0}; })()`;
async function audit(slug) { const a = await evalJs(TOUCH); check(`${slug}: sentuh≥44 primer≥52 overflow0`, a.bad.length === 0 && a.overflow <= 0 && (a.primaryH===0||a.primaryH>=52), JSON.stringify(a)); }
async function shots(slug) {
  await evalJs(`(document.querySelector('[data-preview],[data-dup-panel],[data-flip-stage],[data-lorem-result],[data-token-bar]')||document.querySelector('[data-result]')).scrollIntoView({block:'center'})`); await sleep(400);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('[data-text-tool]').scrollIntoView()`); await sleep(500);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}
const setVal = (sel, v) => `(() => { const el=document.querySelector('${sel}'); el.value=${JSON.stringify(v)}; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); return el.value; })()`;
const click = (sel) => `document.querySelector('${sel}').click()`;
const setPane = (v) => `(() => { const ta=document.querySelector('[data-text-tool] textarea'); ta.value=${JSON.stringify(v)}; ta.dispatchEvent(new Event('input',{bubbles:true})); return ta.value.length; })()`;

// find-and-replace: mark di tempat hasil + sumber
await goto('find-and-replace');
await evalJs(setPane('Total belanja 150000 rupiah, diskon 25000 rupiah, pajak 11000 rupiah.'));
await evalJs(setVal('[data-pattern]', '(\\d+)'));
await evalJs(setVal('[data-replacement]', '<$1>'));
await waitFor(`document.querySelectorAll('[data-preview] mark.r10-mark-repl').length===3`, 30000, 'fr marks');
let info = await evalJs(`[...document.querySelectorAll('[data-preview] mark')].map(m=>m.textContent).join(' ')`);
check('find-replace: 3 mark penggantian di teks penuh', info === '<150000> <25000> <11000>', info);
await evalJs(click('[data-preview-view="source"]')); await sleep(300);
info = await evalJs(`[...document.querySelectorAll('[data-preview] mark.r10-mark-match')].map(m=>m.textContent).join(' ')`);
check('find-replace: toggle sumber sorot match', info === '150000 25000 11000', info);
await audit('find-and-replace'); await shots('find-and-replace');
// >2MB: manual, tidak auto
await evalJs(`(() => { const ta=document.querySelector('[data-text-tool] textarea'); ta.value='angka 123 '.repeat(260000); ta.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(600);
info = await evalJs(`({manual:!document.querySelector('[data-run-manual]').hidden, status:document.querySelector('[data-status-text]').textContent})`);
check('find-replace >2MB: tombol manual muncul, tidak jalan otomatis', info.manual && /2 MB/.test(info.status), JSON.stringify(info));
await evalJs(click('[data-run-manual]'));
await waitFor(`/match/.test(document.querySelector('[data-status-text]').textContent) && !/klik/.test(document.querySelector('[data-status-text]').textContent)`, 60000, 'fr manual run');
check('find-replace >2MB: klik manual menjalankan', true, await evalJs(`document.querySelector('[data-status-text]').textContent`));

// remove-duplicate-lines
await goto('remove-duplicate-lines');
await evalJs(setPane('apel\njeruk\napel\nmangga\njeruk\napel'));
await waitFor(`document.querySelectorAll('[data-dup-panel] .r10-row-dup').length===2`, 30000, 'dup panel');
info = await evalJs(`document.querySelector('[data-dup-panel]').innerText.replace(/\\n/g,' | ')`);
check('dup: panel ×3/×2 + posisi disimpan', /apel/.test(info) && /×3/.test(info) && /disimpan baris 1/.test(info), info);
info = await evalJs(`document.querySelector('[data-result]').innerText.replace(/\\n/g,' | ')`);
check('dup: baris hasil + lencana muncul ×3', /muncul ×3/.test(info), info);
await audit('remove-duplicate-lines'); await shots('remove-duplicate-lines');
await evalJs(`(() => { const ta=document.querySelector('[data-text-tool] textarea'); ta.value=('baris\\n').repeat(400000); ta.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(600);
info = await evalJs(`({manual:!document.querySelector('[data-run-manual]').hidden, status:document.querySelector('[data-status-text]').textContent})`);
check('dup >2MB: manual ditahan', info.manual && /2 MB/.test(info.status), JSON.stringify(info));

// prefix-suffix
await goto('prefix-suffix-adder');
await evalJs(setPane('apel\njeruk\nmangga'));
await evalJs(`document.querySelector('[data-wrap-chips] [data-chip][value="double"]').click()`);
await sleep(500);
info = await evalJs(`document.querySelector('[data-result]').innerText.replace(/\\n/g,' | ')`);
check('prefix: PresetChips bungkus + baris diff beraksen', /"apel"/.test(info) && await evalJs(`document.querySelectorAll('.r10-row-changed .r10-affix').length`) >= 6, info);
info = await evalJs(`({toggle:!!document.querySelector('[data-sheet-toggle]'), toggleH:document.querySelector('[data-sheet-toggle]').getBoundingClientRect().height})`);
check('prefix: penomoran BottomSheet (toggle mobile ≥44)', info.toggle && info.toggleH >= 44, JSON.stringify(info));
await evalJs(click('[data-sheet-toggle]')); await sleep(500);
await evalJs(`(() => { const c=document.querySelector('[data-num-enabled]'); c.checked=true; c.dispatchEvent(new Event('change',{bubbles:true})); })()`);
await sleep(400);
info = await evalJs(`document.querySelector('[data-result]').innerText.replace(/\\n/g,' | ')`);
check('prefix: penomoran dari sheet diterapkan', /1\. "apel"/.test(info), info);
await evalJs(click('[data-sheet-close]')); await sleep(400);
await audit('prefix-suffix-adder'); await shots('prefix-suffix-adder');

// string-escape
await goto('string-escape-unescape');
await evalJs(`document.querySelector('[data-examples] [data-chip][value="0"]').click()`);
await waitFor(`document.querySelectorAll('[data-result] .r10-tok-esc').length>=3`, 30000, 'escape tokens');
info = await evalJs(`document.querySelector('[data-token-bar]').innerText.replace(/\\n/g,' ') + ' || ' + document.querySelector('[data-result]').innerText`);
check('escape: token berwarna + hitungan token', /Token escape/.test(info) && /\\n ×1/.test(info), info);
await audit('string-escape-unescape'); await shots('string-escape-unescape');
await evalJs(`(() => { const ta=document.querySelector('[data-text-tool] textarea'); ta.value='x"y\\n'.repeat(600000); ta.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(700);
info = await evalJs(`({manual:!document.querySelector('[data-run-manual]').hidden})`);
check('escape >2MB: tombol manual (preserve R-07 utuh)', info.manual, JSON.stringify(info));

// text-reverser
await goto('text-reverser');
await evalJs(setPane('Keluarga 👨‍👩‍👧‍👦 café 🇮🇩'));
await waitFor(`document.querySelectorAll('.r10-gchip-out').length>5`, 20000, 'flip chips');
info = await evalJs(`({inn:document.querySelectorAll('.r10-flipstage .r10-chips')[0].children.length, out:[...document.querySelectorAll('.r10-gchip-out')].map(c=>c.textContent).join('')})`);
check('reverser: chip grafem input→output flip (ZWJ utuh)', info.out.includes('👨‍👩‍👧‍👦') && info.out.includes('🇮🇩'), JSON.stringify(info));
await audit('text-reverser'); await shots('text-reverser');

// lorem: hidup + slider + preset + seed deterministik
await goto('lorem-ipsum-generator');
await waitFor(`document.querySelectorAll('[data-lorem-result] p').length===3`, 20000, 'lorem awal');
const before = await evalJs(`document.querySelector('[data-lorem-result]').innerText`);
await evalJs(`(() => { const r=document.querySelector('[data-lorem-paras-wrap] [data-range]'); r.value='5'; r.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await waitFor(`document.querySelectorAll('[data-lorem-result] p').length===5`, 10000, 'lorem slider hidup');
check('lorem: ThumbSlider regenerasi hidup tanpa klik Buat', true);
await evalJs(`document.querySelector('[data-lorem-presets] [data-chip][value="ringkas"]').click()`);
await waitFor(`document.querySelectorAll('[data-lorem-result] p').length===1`, 10000, 'lorem preset');
await evalJs(`document.querySelector('[data-lorem-presets] [data-chip][value="standar"]').click()`);
await waitFor(`document.querySelectorAll('[data-lorem-result] p').length===3`, 10000, 'lorem standar');
await sleep(400);
info = await evalJs(`document.querySelector('[data-lorem-result]').innerText`);
check('lorem: seed sama kembali ke teks persis sama (deterministik)', info === before, info.slice(0, 60));
await evalJs(`document.querySelector('[data-lorem-opener] [data-chip][value="acak"]').click()`);
await sleep(600);
info = await evalJs(`document.querySelector('[data-lorem-result]').innerText.slice(0,50)`);
check('lorem: chip pembuka tanpa klasik', !info.startsWith('Lorem ipsum dolor sit amet, consectetur'), info);
await audit('lorem-ipsum-generator'); await shots('lorem-ipsum-generator');

console.log(`\nRETRO-10 smoke: ${results.filter(Boolean).length}/${results.length} lolos · shots ${SHOTS}`);
ws.close(); proc.kill(); server.close();
