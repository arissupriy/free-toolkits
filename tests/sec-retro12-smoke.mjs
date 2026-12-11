// Smoke CDP RETRO-12 AppSec B (390px terisi + screenshot desktop/mobile).
// Pakai sesudah build: node tests/sec-retro12-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/retro-12');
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
const TOUCH = `(() => { const root=document.querySelector('[data-sec-tool]'); const bad=[];
  root.querySelectorAll('button,select,input[type=text],input[type=search]').forEach(el=>{
    const r=el.getBoundingClientRect(); if(!r.width&&!r.height)return;
    if(r.height<43.5)bad.push((el.id||el.className||el.tagName)+' '+Math.round(r.width)+'x'+Math.round(r.height));});
  const prim=[...root.querySelectorAll('.btn-primary')].filter(e=>e.getBoundingClientRect().height>0);
  return {bad, overflow:document.documentElement.scrollWidth-390,
    primaryH: prim.length?Math.min(...prim.map(e=>Math.round(e.getBoundingClientRect().height))):0}; })()`;
async function audit(slug) { const a = await evalJs(TOUCH); check(`${slug}: sentuh≥44 primer≥52 overflow0`, a.bad.length === 0 && a.overflow <= 0 && (a.primaryH === 0 || a.primaryH >= 52), JSON.stringify(a)); }
async function shots(slug, focusSel) {
  await evalJs(`(document.querySelector('${focusSel}')||document.querySelector('[data-sec-tool]')).scrollIntoView({block:'center'})`); await sleep(550);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('[data-sec-tool]').scrollIntoView()`); await sleep(600);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${slug}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}
const setInput = (text) => evalJs(`(() => { const ta=document.querySelector('[data-sec-tool] textarea');
  ta.value=${JSON.stringify(text)}; ta.dispatchEvent(new Event('input',{bubbles:true})); return ta.value.length; })()`);

// ---------- CVSS ----------
await goto('cvss-v4-calculator');
await waitFor(`document.querySelector('[data-gauge-needle]')`, 60000, 'gauge cvss');
await sleep(700);
let cv = await evalJs(`(() => ({ selects: document.querySelectorAll('#cvss-metric-groups select').length,
  chips: document.querySelectorAll('.r12-cvss-chip').length,
  pressed: document.querySelectorAll('.r12-cvss-chip[aria-pressed="true"]').length,
  vector: document.querySelector('#cvss-vector-out').value,
  needle: document.querySelector('[data-gauge-needle]').style.left,
  score: document.querySelector('.sec-score-num')?.textContent }))()`);
check('cvss: chip mengganti select, gauge terisi', cv.selects === 0 && cv.chips >= 30 && cv.pressed >= 11 && cv.vector.startsWith('CVSS:4.0/AV:N') && parseFloat(cv.needle) > 50, JSON.stringify(cv));
await evalJs(`document.querySelector('[data-metric="AV"][data-value="P"].r12-cvss-chip').click()`);
await waitFor(`document.querySelector('#cvss-vector-out').value.includes('AV:P')`, 20000, 'vektor AV:P');
await sleep(800);
cv = await evalJs(`(() => ({ vector: document.querySelector('#cvss-vector-out').value,
  score: document.querySelector('.sec-score-num')?.textContent,
  hint: document.querySelector('[data-metric="AV"] .r12-cvss-hint')?.textContent }))()`);
check('cvss: ketuk chip AV:P mengubah vektor+skor+petunjuk', cv.vector.includes('AV:P') && /akses fisik/i.test(cv.hint || ''), JSON.stringify(cv));
// Grup opsional terlipat -> buka Threat, atur E:A.
await evalJs(`document.querySelector('[data-cvss-group="threat"]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-metric="E"][data-value="A"].r12-cvss-chip')?.click()`);
await waitFor(`document.querySelector('#cvss-vector-out').value.includes('/E:A')`, 20000, 'vektor E:A');
check('cvss: grup Threat dibuka, chip E:A masuk vektor', true);
// Tempel vektor -> chip tersinkron.
await evalJs(`document.querySelector('#cvss-mode-paste').click()`);
await evalJs(`(() => { const i=document.querySelector('#cvss-vector-input');
  i.value='CVSS:4.0/AV:L/AC:H/AT:P/PR:H/UI:A/VC:L/VI:L/VA:N/SC:N/SI:N/SA:N';
  document.querySelector('#cvss-apply-vector').click(); })()`);
await waitFor(`document.querySelector('#cvss-vector-out').value.includes('AV:L')`, 20000, 'tempel vektor');
const sync = await evalJs(`document.querySelector('[data-metric="AV"][data-value="L"].r12-cvss-chip').getAttribute('aria-pressed')`);
check('cvss: tempel vektor menyinkronkan chip', sync === 'true');
await evalJs(`document.querySelector('#cvss-mode-build').click()`);
await audit('cvss-v4-calculator');
await shots('cvss-v4-calculator', '[data-cvss-gauge]');

// ---------- HAR ----------
const harEntry = (method, url, status, extra = {}) => ({
  startedDateTime: '2026-12-06T09:00:00.000+07:00', time: 42,
  request: { method, url, httpVersion: 'HTTP/1.1', headers: extra.reqHeaders || [], cookies: [], queryString: [] },
  response: { status, statusText: '', headers: extra.resHeaders || [{ name: 'Content-Type', value: 'text/html' }], cookies: [], content: { size: 1234, mimeType: 'text/html' } },
  timings: { wait: 30 },
});
const HAR = JSON.stringify({ log: { version: '1.2', creator: { name: 'uji', version: '1' }, entries: [
  harEntry('GET', 'https://api.contoh.com/profil?token=RAHASIA-TOKEN-123', 200, {
    reqHeaders: [{ name: 'Authorization', value: 'Bearer RAHASIA-TOKEN-123' }],
    resHeaders: [{ name: 'Set-Cookie', value: 'sid=RAHASIA-COOKIE; Path=/' }, { name: 'Content-Type', value: 'application/json' }],
  }),
  harEntry('POST', 'http://api.contoh.com/login', 401, { reqHeaders: [{ name: 'Authorization', value: 'Bearer RAHASIA-TOKEN-123' }] }),
  harEntry('GET', 'https://cdn.pihak3.net/app.js', 304),
  harEntry('DELETE', 'https://api.contoh.com/item/9', 500),
  harEntry('GET', 'https://api.contoh.com/daftar', 200),
] } });
await goto('har-security-auditor');
await setInput(HAR);
await evalJs(`document.querySelector('#har-run').click()`);
await waitFor(`document.querySelectorAll('[data-har-entries] tbody tr').length===5`, 60000, 'tabel HAR');
let har = await evalJs(`(() => ({ rows: document.querySelectorAll('[data-har-entries] tbody tr').length,
  text: document.querySelector('[data-har-entries]').innerText }))()`);
check('har: 5 entri, token mentah tak tampil (R-06)', har.rows === 5 && !har.text.includes('RAHASIA-TOKEN-123') && !har.text.includes('RAHASIA-COOKIE'));
const harFilter = async (chip, expect, label) => {
  await evalJs(`document.querySelector('[data-filter-chip="${chip}"]').click()`); await sleep(350);
  const n = await evalJs(`document.querySelectorAll('[data-har-entries] tbody tr').length`);
  check(`har: filter ${label}`, n === expect, `${n} baris`);
};
await harFilter('har-method-GET', 3, 'metode GET');
await harFilter('har-method-all', 5, 'metode semua');
await harFilter('har-status-4xx', 1, 'kelas 4xx');
await harFilter('har-status-all', 5, 'kelas semua');
await harFilter('har-party-ketiga', 1, 'pihak ketiga');
await harFilter('har-party-all', 5, 'pihak semua');
await harFilter('har-http', 1, 'HTTP saja');
await harFilter('har-http', 5, 'HTTP mati');
// Detail sheet entri #2 (POST http + auth).
await evalJs(`document.querySelector('[data-har-index="2"] .r12-row-btn').click()`);
await sleep(600);
har = await evalJs(`(() => { const sheet=document.querySelector('.r12-sheet-wrap');
  return { open: sheet.dataset.open, hidden: sheet.hidden, text: sheet.innerText }; })()`);
check('har: sheet detail entri #2 + temuan terkait termasking',
  har.open === '1' && !har.hidden && /Entri #2/.test(har.text) && /Temuan terkait \([1-9]/.test(har.text) && !har.text.includes('RAHASIA-TOKEN-123'),
  har.text.slice(0, 220).replace(/\n/g, ' | '));
await audit('har-security-auditor');
await shots('har-security-auditor', '[data-har-entries]');
await evalJs(`document.querySelector('.r12-sheet-close').click()`); await sleep(300);
// Jalur berkas (regresi lastBytes): set file input via CDP.
const harPath = join(SHOTS, 'uji.har');
writeFileSync(harPath, HAR);
const doc = await send('DOM.getDocument', {});
const fileNode = await send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: '#har-file' });
await send('DOM.setFileInputFiles', { nodeId: fileNode.result.nodeId, files: [harPath] });
await sleep(600);
await evalJs(`document.querySelector('#har-run').click()`);
await waitFor(`document.querySelectorAll('[data-har-entries] tbody tr').length===5`, 60000, 'HAR dari berkas');
check('har: jalur berkas .har jalan (lastBytes utuh)', true);

// ---------- SAML ----------
await goto('saml-xml-inspector');
await evalJs(`document.querySelector('[data-sec-tool] [data-action="sample"]').click()`);
await waitFor(`document.querySelectorAll('[data-saml-live] .r12-pipe-step').length>=5`, 20000, 'pipa hidup SAML');
let saml = await evalJs(`(() => ({ steps: document.querySelectorAll('[data-saml-live] .r12-pipe-step').length,
  text: document.querySelector('[data-saml-live]').innerText }))()`);
check('saml: pipa hidup sebelum Periksa', saml.steps >= 5 && /XML mentah/.test(saml.text) && !saml.text.includes('user-contoh-12345'), saml.text.replace(/\n/g, ' | ').slice(0, 200));
await evalJs(`document.querySelector('#saml-run').click()`);
await waitFor(`document.querySelector('[data-saml-summary] .r12-verdicts')`, 60000, 'vonis SAML');
saml = await evalJs(`(() => { const box=document.querySelector('[data-saml-summary]');
  return { steps: box.querySelectorAll('.r12-pipe-step').length,
    verdicts: [...box.querySelectorAll('.r12-verdict-title')].map(e=>e.textContent),
    snippetLines: box.querySelectorAll('.sec-snippet-line').length,
    text: box.innerText }; })()`);
check('saml: pipa 7 langkah + vonis tanda tangan/enkripsi + snippet tersamar',
  saml.steps === 7 && saml.verdicts.includes('Tanda tangan ada') && saml.verdicts.includes('Assertion plaintext')
  && saml.snippetLines > 10 && !saml.text.includes('user-contoh-12345') && !saml.text.includes('user@contoh.dev'),
  JSON.stringify(saml.verdicts));
const jumpCount = await evalJs(`document.querySelectorAll('[data-sec-findings] .sec-finding-jump').length`);
check('saml: tombol Lihat di XML pada temuan', jumpCount >= 1, `${jumpCount} tombol`);
await evalJs(`document.querySelector('[data-sec-findings] .sec-finding-jump').click()`);
await sleep(800);
const hl = await evalJs(`(() => { const l=document.querySelector('[data-saml-summary] .sec-snippet-hl');
  return l ? l.innerText : ''; })()`);
check('saml: ketuk temuan menyorot baris XML', hl.length > 0, hl.slice(0, 90));
await audit('saml-xml-inspector');
await shots('saml-xml-inspector', '[data-saml-summary]');

// ---------- SBOM ----------
const SBOM = JSON.stringify({ bomFormat: 'CycloneDX', specVersion: '1.6', version: 1, components: [
  { type: 'library', name: 'lodash', version: '4.17.21', purl: 'pkg:npm/lodash@4.17.21', licenses: [{ license: { id: 'MIT' } }], hashes: [{ alg: 'SHA-256', content: 'a'.repeat(64) }] },
  { type: 'library', name: 'gpl-lib', version: '1.0.0', purl: 'pkg:npm/gpl-lib@1.0.0', licenses: [{ license: { id: 'GPL-3.0-only' } }], hashes: [{ alg: 'MD5', content: 'd41d8cd98f00b204e9800998ecf8427e' }] },
  { type: 'library', name: 'vue', version: '3.4.0', purl: 'pkg:npm/vue@3.4.0' },
  { type: 'library', name: 'react', version: '18.2.0', purl: 'pkg:npm/react@18.2.0', licenses: [{ license: { id: 'MIT' } }], hashes: [{ alg: 'SHA-512', content: 'b'.repeat(128) }] },
] });
await goto('sbom-hygiene-auditor');
await setInput(SBOM);
await evalJs(`document.querySelector('#sbom-run').click()`);
await waitFor(`document.querySelectorAll('[data-sbom-tree] tbody tr').length===4`, 60000, 'tabel SBOM');
const sbomRows = () => evalJs(`document.querySelectorAll('[data-sbom-tree] tbody tr').length`);
await evalJs(`(() => { const i=document.querySelector('.r12-search'); i.value='vue';
  i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(350);
check('sbom: cari komponen vue', (await sbomRows()) === 1);
await evalJs(`(() => { const i=document.querySelector('.r12-search'); i.value='';
  i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(350);
await evalJs(`document.querySelector('[data-filter-chip="sbom-lic-MIT"]').click()`); await sleep(350);
check('sbom: chip lisensi MIT', (await sbomRows()) === 2);
await evalJs(`document.querySelector('[data-filter-chip="sbom-lic-all"]').click()`); await sleep(350);
await evalJs(`document.querySelector('[data-filter-chip="sbom-flag-copyleft"]').click()`); await sleep(350);
check('sbom: chip copyleft', (await sbomRows()) === 1);
await evalJs(`document.querySelector('[data-sbom-tree] tbody tr .r12-row-btn').click()`);
await sleep(600);
const sbomSheet = await evalJs(`(() => { const s=document.querySelector('.r12-sheet-wrap');
  return { open: s.dataset.open, text: s.innerText }; })()`);
check('sbom: sheet detail gpl-lib + temuan copyleft/hash lemah',
  sbomSheet.open === '1' && /gpl-lib/.test(sbomSheet.text) && /Copyleft/.test(sbomSheet.text) && /Temuan terkait \([1-9]/.test(sbomSheet.text),
  sbomSheet.text.slice(0, 200).replace(/\n/g, ' | '));
await audit('sbom-hygiene-auditor');
await shots('sbom-hygiene-auditor', '[data-sbom-tree]');
await evalJs(`document.querySelector('.r12-sheet-close').click()`); await sleep(300);

// ---------- Lockfile ----------
await goto('lockfile-hygiene-inspector');
await evalJs(`document.querySelector('[data-sec-tool] [data-action="sample"]').click()`);
await sleep(300);
await evalJs(`document.querySelector('#lockfile-run').click()`);
await waitFor(`document.querySelectorAll('[data-lockfile-table] tbody tr').length>=4`, 60000, 'tabel lockfile');
const lockRows = () => evalJs(`document.querySelectorAll('[data-lockfile-table] tbody tr').length`);
const allRows = await lockRows();
await evalJs(`document.querySelector('[data-filter-chip="lock-issue-duplikat"]').click()`); await sleep(350);
check('lockfile: chip duplikat versi -> 2 baris vue', (await lockRows()) === 2, `semua ${allRows}`);
await evalJs(`document.querySelector('[data-lock-key="vue@3.4.0"] .r12-row-btn').click()`);
await sleep(900);
let lock = await evalJs(`(() => { const f=document.querySelector('[data-sec-findings] .r12-finding-flash');
  return { flash: f ? f.innerText.slice(0,80) : '', readout: document.querySelector('[data-lockfile-table] .r12-readout')?.textContent }; })()`);
check('lockfile: ketuk baris menyorot temuan duplikat', /Duplikasi versi/.test(lock.flash), JSON.stringify(lock));
await evalJs(`document.querySelector('[data-filter-chip="lock-issue-http"]').click()`); await sleep(350);
check('lockfile: chip URL HTTP -> left-pad', (await lockRows()) === 1);
await evalJs(`document.querySelector('[data-filter-chip="lock-issue-all"]').click()`); await sleep(350);
await audit('lockfile-hygiene-inspector');
await shots('lockfile-hygiene-inspector', '[data-lockfile-table]');

console.log(`\n${results.filter(Boolean).length}/${results.length} lolos · screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
