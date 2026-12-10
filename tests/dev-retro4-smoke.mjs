// Smoke CDP RETRO-4: pohon JSON bersama + tokenizer di 8 tool dev (390px terisi).
// Pakai sesudah build: node tests/dev-retro4-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.mjs': 'text/javascript' };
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

const port = 9600 + Math.floor(Math.random() * 300);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, '--window-size=1280,900', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('devtools timeout')), 20000);
  proc.stderr.on('data', (d) => { if (String(d).includes('DevTools listening')) { clearTimeout(to); res(); } });
});
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0; const pending = new Map();
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
};
const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function evalJs(expr) {
  const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) throw new Error('eval: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 500));
  return res.result?.result?.value;
}
async function waitFor(expr, timeout = 40000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await evalJs(`Boolean(${expr})`)) return true;
    await sleep(250);
  }
  throw new Error('timeout menunggu: ' + label);
}
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) process.exitCode = 1;
}
async function goto(path) {
  await send('Page.navigate', { url: BASE + path });
  await waitFor(`document.readyState === 'complete'`, 20000, 'load ' + path);
  await sleep(700);
}
// Audit sentuh kontrol BARU RETRO-4 + overflow halaman terisi.
const TOUCH = `(() => {
  const bad = [];
  document.querySelectorAll('button.dev-tree-row, [data-tree-mode], [data-tree-all], button.dev-field-row, .dev-clause-chip, .dev-seg-btn').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return;
    if (r.height < 43.5) bad.push(el.className + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
  });
  return { bad, overflow: document.documentElement.scrollWidth - 390 };
})()`;
async function auditTouch(slug) {
  const a = await evalJs(TOUCH);
  check(`${slug}: sentuh ≥44 + overflow 0`, a.bad.length === 0 && a.overflow <= 0, JSON.stringify(a));
}
const clickSample = () => evalJs(`document.querySelector('[data-action="sample"]').click()`);

// ---------- json-format: pohon lipat/buka + toggle Mentah ----------
await goto('/tools/json-format/');
await clickSample();
await waitFor(`document.querySelectorAll('#json-tree .dev-tree-node').length > 5`, 40000, 'pohon json-format');
await evalJs(`document.querySelector('#json-tree .dev-tree-node[data-path="/pengguna"] > .dev-tree-row').click()`);
let folded = await evalJs(`document.querySelector('#json-tree .dev-tree-node[data-path="/pengguna"] > .dev-tree-kids').hidden`);
check('json-format: node terlipat saat diketuk', folded === true);
await evalJs(`document.querySelector('#json-tree .dev-tree-node[data-path="/pengguna"] > .dev-tree-row').click()`);
folded = await evalJs(`document.querySelector('#json-tree .dev-tree-node[data-path="/pengguna"] > .dev-tree-kids').hidden`);
check('json-format: node terbuka lagi', folded === false);
await evalJs(`document.querySelector('[data-tree-all="close"]').click()`);
let rootKidsHidden = await evalJs(`document.querySelector('#json-tree .dev-tree-node[data-path=""] > .dev-tree-kids').hidden`);
check('json-format: Lipat semua', rootKidsHidden === true);
await evalJs(`document.querySelector('[data-tree-all="open"]').click()`);
await evalJs(`document.querySelector('[data-tree-mode="raw"]').click()`);
let rawVisible = await evalJs(`!document.querySelector('[data-tree-raw]').hidden && document.querySelector('#json-result .tok-key') !== null`);
check('json-format: toggle Mentah menampilkan kode terwarnai', rawVisible === true);
await evalJs(`document.querySelector('[data-tree-mode="tree"]').click()`);
await auditTouch('json-format');

// ---------- json-schema-validator: anotasi error + diagnostik fallback ----------
await goto('/tools/json-schema-validator/');
await waitFor(`document.querySelectorAll('#schema-tree .dev-tree-err').length >= 2`, 40000, 'anotasi error pohon');
const errPaths = await evalJs(`[...document.querySelectorAll('#schema-tree .dev-tree-err')].map(e => e.closest('.dev-tree-node').dataset.path).join(',')`);
check('schema: error menyorot node /email + /umur', errPaths.includes('/email') && errPaths.includes('/umur'), errPaths);
const diagCount = await evalJs(`document.querySelectorAll('#schema-diag .dev-diag').length`);
check('schema: diagnostik lama tetap ada (fallback)', diagCount >= 2, String(diagCount));
await evalJs(`document.querySelector('#schema-diag .dev-diag').click()`);
await sleep(400);
const flashed = await evalJs(`document.querySelector('#schema-tree .dev-tree-flash') !== null`);
check('schema: klik diagnostik menyorot node pohon', flashed === true);
await auditTouch('json-schema-validator');

// ---------- json-to-go: tabel field→tipe tersinkron ----------
await goto('/tools/json-to-go/');
await clickSample();
await waitFor(`document.querySelectorAll('#jtg-fields button.dev-field-row').length >= 5`, 40000, 'tabel field go');
const goRows = await evalJs(`[...document.querySelectorAll('#jtg-fields button.dev-field-row')].map(e => e.textContent.replace(/\\s+/g,' ')).join(' | ')`);
check('json-to-go: tabel field→tipe dari kode hasil', goRows.includes('nama') && goRows.includes('string') && goRows.includes('int64'), goRows);
await evalJs(`[...document.querySelectorAll('#jtg-fields button.dev-field-row')].find(e => e.textContent.includes('nama')).click()`);
const goLine = await evalJs(`document.querySelector('#jtg-result .dev-line-on')?.textContent ?? ''`);
check('json-to-go: ketuk baris menyorot baris kode', /Nama/.test(goLine) && /string/.test(goLine), goLine.trim());
await auditTouch('json-to-go');

// ---------- json-to-ts-zod: tabel + kolom batasan, mode Zod ----------
await goto('/tools/json-to-ts-zod/');
await clickSample();
await waitFor(`document.querySelectorAll('#jtt-fields button.dev-field-row').length >= 5`, 40000, 'tabel field ts');
const head = await evalJs(`document.querySelector('#jtt-fields .dev-field-head').textContent`);
check('json-to-ts-zod: kolom Batasan ada', head.includes('Batasan'), head.replace(/\s+/g, ' '));
await evalJs(`document.querySelector('[data-mode="zod"]').click()`);
await waitFor(`[...document.querySelectorAll('#jtt-fields button.dev-field-row')].some(e => e.textContent.includes('z.'))`, 40000, 'tabel zod');
const zodRows = await evalJs(`[...document.querySelectorAll('#jtt-fields button.dev-field-row')].map(e => e.textContent.replace(/\\s+/g,' ')).join(' | ')`);
check('json-to-ts-zod: tabel sinkron mode Zod', zodRows.includes('z.string()'), zodRows);
await evalJs(`[...document.querySelectorAll('#jtt-fields button.dev-field-row')].find(e => e.textContent.includes('nama')).click()`);
const tsLine = await evalJs(`document.querySelector('#jtt-result .dev-line-on')?.textContent ?? ''`);
check('json-to-ts-zod: ketuk baris menyorot baris kode', tsLine.includes('nama'), tsLine.trim());
await auditTouch('json-to-ts-zod');

// ---------- json-xml: badge atribut/teks ----------
await goto('/tools/json-xml/');
await clickSample();
await waitFor(`document.querySelectorAll('#jsonxml-tree .dev-tree-badge').length >= 2`, 40000, 'badge xml');
const badges = await evalJs(`[...document.querySelectorAll('#jsonxml-tree .dev-tree-badge')].map(e => e.textContent).join(',')`);
check('json-xml: badge atribut + teks', badges.includes('atribut') && badges.includes('teks'), badges);
await evalJs(`document.querySelector('#jsonxml-tree [data-tree-mode="raw"]').click()`);
const xmlTok = await evalJs(`document.querySelector('#jsonxml-result .tok-key') !== null`);
check('json-xml: mentah XML terwarnai', xmlTok === true);
await auditTouch('json-xml');

// ---------- json-yaml: pewarnaan YAML + pohon sisi JSON ----------
await goto('/tools/json-yaml/');
await waitFor(`document.querySelectorAll('#yaml-tree .dev-tree-node').length > 3`, 40000, 'pohon yaml');
await evalJs(`document.querySelector('#yaml-tree [data-tree-mode="raw"]').click()`);
const yamlTok = await evalJs(`[...document.querySelectorAll('#yaml-result .tok-key')].map(e => e.textContent).join(',')`);
check('json-yaml: YAML terwarnai (kunci)', yamlTok.includes('nama'), yamlTok);
await auditTouch('json-yaml');

// ---------- json-toml: pewarnaan TOML + pohon ----------
await goto('/tools/json-toml/');
await waitFor(`document.querySelectorAll('#toml-tree .dev-tree-node').length > 3`, 40000, 'pohon toml');
await evalJs(`document.querySelector('#toml-tree [data-tree-mode="raw"]').click()`);
const tomlTok = await evalJs(`[...document.querySelectorAll('#toml-result .tok-key')].map(e => e.textContent).join(',')`);
check('json-toml: TOML terwarnai (kunci/tabel)', tomlTok.includes('judul') && tomlTok.includes('[server]'), tomlTok);
await auditTouch('json-toml');

// ---------- sql-formatter: tokenizer + chip klausa ----------
await goto('/tools/sql-formatter/');
await waitFor(`document.querySelectorAll('#sql-clauses .dev-clause-chip').length >= 5`, 40000, 'chip klausa sql');
const chips = await evalJs(`[...document.querySelectorAll('#sql-clauses .dev-clause-chip')].map(e => e.textContent).join(',')`);
check('sql: chip rincian klausa', chips.includes('SELECT') && chips.includes('FROM') && chips.includes('WHERE') && chips.includes('ORDER BY'), chips);
const sqlTok = await evalJs(`document.querySelectorAll('#sql-result .tok-kw').length`);
check('sql: keyword terwarnai', sqlTok >= 5, String(sqlTok));
await evalJs(`[...document.querySelectorAll('#sql-clauses .dev-clause-chip')].find(e => e.textContent === 'WHERE').click()`);
const sqlLine = await evalJs(`document.querySelector('#sql-result .dev-line-on')?.textContent ?? ''`);
check('sql: ketuk chip WHERE menyorot baris klausa', /WHERE/i.test(sqlLine), sqlLine.trim());
await auditTouch('sql-formatter');

const failed = results.filter((r) => !r.ok).length;
console.log(`\nRETRO-4 smoke: ${results.length - failed}/${results.length} lolos`);
ws.close(); proc.kill(); server.close();
