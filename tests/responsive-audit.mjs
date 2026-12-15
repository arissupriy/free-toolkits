// Audit overflow horizontal mobile — gerbang permanen Definition of Done.
//
// Latar: audit responsive 2026-12-07 menemukan 38 dari 127 halaman melebar
// di mobile karena review screenshot sprint sebelumnya hanya berjalan pada
// lebar desktop. Skrip ini adalah gerbangnya: GAGAL (exit 1) bila ada satu
// halaman pun yang scrollWidth-nya melebihi lebar target.
//
// Cara ukur (penting): pada emulasi mobile Chrome MELEBARKAN layout
// viewport mengikuti konten yang meluber (innerWidth ikut membesar), jadi
// overflow = scrollWidth − lebar TARGET, bukan scrollWidth − innerWidth.
// Pengukuran naif terhadap innerWidth menunjukkan 0 palsu.
//
// Pakai (setelah `npm run build`, dari root repo):
//   node tests/responsive-audit.mjs                 # sensus penuh @390px
//   node tests/responsive-audit.mjs --widths 360,390,768
//   node tests/responsive-audit.mjs --sample 24     # sampel merata (per sprint)
//   node tests/responsive-audit.mjs --json out.json
// Env: CHROME_BIN untuk override path Chromium headless.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf('--' + name);
  return i >= 0 ? args[i + 1] : dflt;
};
const WIDTHS = opt('widths', '390').split(',').map(Number);
const SAMPLE = Number(opt('sample', '0'));
const JSON_OUT = opt('json', '');

if (!existsSync(join(DIST, 'sitemap.xml'))) {
  console.error('dist/sitemap.xml tidak ada — jalankan `npm run build` dulu.');
  process.exit(2);
}
if (!existsSync(CHROME)) {
  console.error('Chromium headless tidak ditemukan di ' + CHROME + ' (set CHROME_BIN).');
  process.exit(2);
}

// ---- Server statis dist/ dengan header dari public/_headers (tiruan serve.mjs audit) ----
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.mjs': 'text/javascript' };
const headerRules = [];
{
  const raw = readFileSync(join(ROOT, 'public/_headers'), 'utf8');
  let cur = null;
  for (const line of raw.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) { cur = { pattern: line.trim(), headers: {} }; headerRules.push(cur); }
    else if (cur) { const i = line.indexOf(':'); cur.headers[line.slice(0, i).trim().replace(/^!\s*/, '')] = line.slice(i + 1).trim(); }
  }
}
function headersFor(pathname) {
  const out = {};
  for (const r of headerRules) {
    const pat = r.pattern;
    const hit = pat.endsWith('/*') ? pathname.startsWith(pat.slice(0, -1)) : pat === pathname || pat === '/*';
    if (hit) Object.assign(out, r.headers);
  }
  return out;
}
const server = createServer((req, res) => {
  let pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = normalize(join(DIST, pathname));
  if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file) && existsSync(file + '.html')) file += '.html';
  if (!existsSync(file)) { file = join(DIST, '404.html'); res.writeHead(404, { 'Content-Type': 'text/html', ...headersFor(pathname) }); return res.end(readFileSync(file)); }
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream', ...headersFor(pathname) });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

// ---- Daftar halaman dari sitemap ----
let paths = [];
{
  const xml = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) paths.push(new URL(m[1]).pathname);
}
paths.push('/404.html');
if (SAMPLE > 0 && SAMPLE < paths.length) {
  const step = paths.length / SAMPLE;
  paths = Array.from({ length: SAMPLE }, (_, i) => paths[Math.floor(i * step)]);
}

// ---- CDP ----
const port = 9400 + Math.floor(Math.random() * 400);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, '--window-size=1280,900', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('devtools timeout')), 20000);
  proc.stderr.on('data', (d) => { if (String(d).includes('DevTools listening')) { clearTimeout(to); res(); } });
});
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0; const pending = new Map(); const events = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  else if (msg.method) events.push(msg.method);
};
const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
const waitEvent = (name, timeout = 15000) => new Promise((res, rej) => {
  const t0 = Date.now();
  const iv = setInterval(() => {
    const i = events.indexOf(name);
    if (i >= 0) { events.splice(i, 1); clearInterval(iv); res(); }
    else if (Date.now() - t0 > timeout) { clearInterval(iv); rej(new Error('timeout ' + name)); }
  }, 40);
});
await send('Page.enable');
await send('Runtime.enable');

const MEASURE = `(() => {
  const TARGET = __TARGET__;
  const de = document.documentElement;
  const sw = Math.max(de.scrollWidth, document.body ? document.body.scrollWidth : 0);
  function contained(el) {
    let p = el.parentElement;
    while (p && p !== de) {
      const ox = getComputedStyle(p).overflowX;
      if (ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip') return true;
      p = p.parentElement;
    }
    return false;
  }
  const offs = [];
  if (sw > TARGET) {
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.right > TARGET + 1 && !contained(el) && getComputedStyle(el).position !== 'fixed') {
        const cls = typeof el.className === 'string' ? el.className : '';
        offs.push({ tag: el.tagName.toLowerCase(), id: el.id || '', cls: cls.slice(0, 90), right: Math.round(r.right), w: Math.round(r.width), txt: (el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 42) });
      }
    }
    offs.sort((a, b) => b.right - a.right);
  }
  return { iw: window.innerWidth, sw, over: sw - TARGET, offs: offs.slice(0, 8) };
})()`;

const results = [];
for (const w of WIDTHS) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: w < 500 ? 844 : 1024, deviceScaleFactor: 2, mobile: w < 768 });
  for (const p of paths) {
    events.length = 0;
    const loaded = waitEvent('Page.loadEventFired').catch(() => {});
    await send('Page.navigate', { url: BASE + p });
    await loaded;
    await new Promise((r) => setTimeout(r, 450));
    const res = await send('Runtime.evaluate', { expression: MEASURE.replace('__TARGET__', String(w)), returnByValue: true });
    const v = res.result?.result?.value;
    if (!v) { results.push({ path: p, width: w, error: 'evaluate failed' }); continue; }
    results.push({ path: p, width: w, ...v });
    if (v.over > 0) console.log(`OVERFLOW ${w}px ${p} +${v.over}px :: ${v.offs.map((o) => `${o.tag}${o.id ? '#' + o.id : ''}.${o.cls.split(' ')[0]} right=${o.right}`).join(' | ')}`);
  }
  console.log(`lebar ${w} selesai`);
}
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(results, null, 1));
const bad = results.filter((r) => r.over > 0);
console.log(`TOTAL ${results.length} pemeriksaan, ${bad.length} meluber`);
ws.close(); proc.kill(); server.close();
process.exit(bad.length ? 1 : 0);
