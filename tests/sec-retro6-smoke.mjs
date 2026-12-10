// Smoke CDP RETRO-6 (R-13): renderFindings berfilter + lipat-ke-judul di
// headers-audit (matriks cakupan), cookie-audit, dockerfile-audit
// (tombol lompat baris), dan secret-scan (R-06: nilai termasking tak
// terbuka oleh filter/lipat). 390px terisi. Pakai sesudah build:
//   node tests/sec-retro6-smoke.mjs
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
const SNAP = `(() => {
  const box = document.querySelector('[data-sec-findings]');
  const chips = [...box.querySelectorAll('.sec-filter-chip')];
  const arts = [...box.querySelectorAll('.sec-finding')];
  return {
    chips: chips.map((c) => ({ f: c.dataset.filter, label: c.textContent, pressed: c.getAttribute('aria-pressed'), h: c.getBoundingClientRect().height })),
    total: arts.length,
    sevs: arts.map((a) => a.className.match(/sec-finding-(\\w+)/)[1]),
    expanded: arts.map((a) => a.querySelector('.sec-finding-toggle').getAttribute('aria-expanded')),
    bodyHidden: arts.map((a) => a.querySelector('.sec-finding-body').hidden),
    toggleH: arts.map((a) => a.querySelector('.sec-finding-toggle').getBoundingClientRect().height),
    notice: box.querySelector('.sec-filter-notice').hidden ? '' : box.querySelector('.sec-filter-notice').textContent,
    head: box.querySelector('.sec-findings-head').textContent,
    overflow: document.documentElement.scrollWidth - 390,
  };
})()`;
async function loadSample(slug) {
  await goto(`/tools/${slug}/`);
  await evalJs(`document.querySelector('[data-action="sample"]').click()`);
  await waitFor(`document.querySelectorAll('[data-sec-findings] .sec-finding').length > 0`, 40000, slug + ' temuan');
  await sleep(300);
}

// ---------- headers-audit: matriks + filter + lipat ----------
await loadSample('headers-audit');
let s = await evalJs(SNAP);
check('headers: chip Semua + per keparahan berhitungan, ≥44px',
  s.chips[0].f === 'all' && s.chips.length >= 4 && s.chips.every((c) => c.h >= 43.5),
  s.chips.map((c) => `${c.label}@${Math.round(c.h)}`).join(' '));
const chipSum = s.chips.slice(1).reduce((n, c) => n + Number(c.label.match(/\((\d+)\)/)[1]), 0);
check('headers: jumlah hitungan chip = total temuan', chipSum === s.total, `${chipSum}=${s.total}`);
check('headers: kritis/tinggi terbuka, sisanya terlipat ke judul',
  s.sevs.every((sev, i) => (sev === 'critical' || sev === 'high') === (s.expanded[i] === 'true')
    && (s.expanded[i] === 'true') === !s.bodyHidden[i]),
  s.sevs.map((v, i) => `${v}:${s.expanded[i]}`).join(' '));
check('headers: area ketuk judul ≥44 + overflow 0',
  s.toggleH.every((h) => h >= 43.5) && s.overflow <= 0,
  `minToggle=${Math.round(Math.min(...s.toggleH))} overflow=${s.overflow}`);
const matrix = await evalJs(`(() => {
  const box = document.querySelector('[data-hdr-matrix]');
  const rows = [...box.querySelectorAll('tr[data-header-field]')];
  const by = Object.fromEntries(rows.map((r) => [r.dataset.headerField, r.dataset.headerStatus]));
  const findings = document.querySelector('[data-sec-findings]');
  return { n: rows.length, by, wrapped: Boolean(box.querySelector('.sec-matrix-wrap table')),
    above: box.compareDocumentPosition(findings) & Node.DOCUMENT_POSITION_FOLLOWING ? true : false,
    head: box.querySelector('.sec-findings-head').textContent };
})()`);
check('headers: matriks 12 baris di atas temuan, terbungkus sec-matrix-wrap',
  matrix.n === 12 && matrix.wrapped && matrix.above, `${matrix.head}`);
check('headers: status matriks contoh (CSP lemah, HSTS kuat, PP hilang, XXS absen-benar)',
  matrix.by['content-security-policy'] === 'ada-lemah'
    && matrix.by['strict-transport-security'] === 'ada-kuat'
    && matrix.by['permissions-policy'] === 'hilang'
    && matrix.by['x-xss-protection'] === 'absen-benar'
    && matrix.by['server'] === 'ada-lemah',
  JSON.stringify(matrix.by));
// Filter Tinggi saja.
await evalJs(`document.querySelector('.sec-filter-chip[data-filter="high"]').click()`);
s = await evalJs(SNAP);
check('headers: filter Tinggi hanya menampilkan tinggi + pemberitahuan ekspor utuh',
  s.total > 0 && s.sevs.every((v) => v === 'high')
    && /Filter aktif/.test(s.notice) && /ekspor/i.test(s.notice) && /seluruh \d+/.test(s.notice)
    && s.chips.find((c) => c.f === 'high').pressed === 'true'
    && s.chips.find((c) => c.f === 'all').pressed === 'false',
  `${s.head} | ${s.notice}`);
// Lipat/buka temuan terfilter, lalu Semua mengembalikan seluruhnya.
await evalJs(`document.querySelector('[data-sec-findings] .sec-finding-toggle').click()`);
s = await evalJs(SNAP);
check('headers: ketuk judul melipat temuan terbuka', s.expanded[0] === 'false' && s.bodyHidden[0] === true);
await evalJs(`document.querySelector('.sec-filter-chip[data-filter="all"]').click()`);
s = await evalJs(SNAP);
check('headers: Semua mengembalikan seluruh temuan, pemberitahuan hilang, lipatan bertahan',
  s.total === chipSum && s.notice === '' && s.expanded[0] === 'false',
  `${s.total}/${chipSum} head=${s.head}`);

// ---------- cookie-audit ----------
await loadSample('cookie-audit');
s = await evalJs(SNAP);
check('cookie: chip filter + temuan terlipat/terbuka + overflow 0',
  s.chips.length >= 2 && s.total > 0 && s.overflow <= 0
    && s.chips.every((c) => c.h >= 43.5),
  s.chips.map((c) => c.label).join(' ') + ` total=${s.total}`);
const cookieSev = s.chips[1].f;
await evalJs(`document.querySelector('.sec-filter-chip[data-filter="${cookieSev}"]').click()`);
s = await evalJs(SNAP);
check('cookie: filter satu keparahan konsisten',
  s.sevs.every((v) => v === cookieSev) && /Filter aktif/.test(s.notice), `${cookieSev} x${s.total}`);

// ---------- dockerfile-audit: tombol lompat baris ----------
await loadSample('dockerfile-audit');
const jump = await evalJs(`(() => {
  const btns = [...document.querySelectorAll('.sec-finding-jump')];
  return { n: btns.length, labels: btns.slice(0, 3).map((b) => b.textContent),
    minH: btns.length ? Math.min(...btns.map((b) => b.getBoundingClientRect().height)) : 0 };
})()`);
check('dockerfile: tombol Baris N eksplisit ≥44px (pengganti klik-kartu)',
  jump.n > 0 && jump.minH >= 43.5, `${jump.n} tombol ${jump.labels.join(',')} minH=${Math.round(jump.minH)}`);
await evalJs(`document.querySelector('.sec-finding-jump').click()`);
await sleep(300);
const focused = await evalJs(`document.activeElement && document.activeElement.tagName`);
check('dockerfile: klik Baris N memfokuskan editor', focused === 'TEXTAREA', String(focused));

// ---------- secret-scan: R-06 redaksi ----------
await goto('/tools/secret-scan/');
const SECRET = 'AKIA7F3K9Q2M8X4P6R1T';
await evalJs(`(() => {
  const ta = document.querySelector('#secret-input');
  ta.value = 'AWS_ACCESS_KEY_ID=${SECRET}\\nDEBUG=true';
  ta.dispatchEvent(new Event('input', { bubbles: true }));
})()`);
await waitFor(`document.querySelectorAll('[data-sec-findings] .sec-finding').length > 0`, 40000, 'secret temuan');
await sleep(300);
// Buka semua temuan terlipat + nyalakan filter keparahan pertama.
await evalJs(`document.querySelectorAll('[data-sec-findings] .sec-finding-toggle[aria-expanded="false"]').forEach((b) => b.click())`);
s = await evalJs(SNAP);
const leak1 = await evalJs(`document.querySelector('[data-sec-findings]').textContent.includes('${SECRET}')`);
check('secret: temuan terbuka tetap termasking (R-06)', leak1 === false,
  `total=${s.total} chips=${s.chips.map((c) => c.label).join(' ')}`);
if (s.chips.length > 1) {
  await evalJs(`document.querySelectorAll('.sec-filter-chip')[1].click()`);
  await evalJs(`document.querySelectorAll('[data-sec-findings] .sec-finding-toggle[aria-expanded="false"]').forEach((b) => b.click())`);
  const leak2 = await evalJs(`document.querySelector('[data-sec-findings]').textContent.includes('${SECRET}')`);
  s = await evalJs(SNAP);
  check('secret: filter + buka lipatan tidak membuka nilai asli', leak2 === false && /Filter aktif/.test(s.notice),
    s.notice);
}

console.log(`\n${results.filter((r) => r.ok).length}/${results.length} smoke lolos`);
ws.close(); proc.kill(); server.close();
