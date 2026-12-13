// Smoke CDP Sprint ISL-8: nama-bayi-islami spec §2.8 delta
// D-9 — kartu nama 308 terkurasi, filter gender/huruf/tema +
// cari hidup, detail ketuk, acak shuffle menghormati filter,
// favorit lokal + salin (clipboard dimock), rangkaian 2-3,
// kosong bersaran, 0 console/eksternal, sentuh >=44 primer
// >=52, overflow 360/390/768, reduced motion, screenshot
// desktop + mobile 390 terisi ke
// ~/workspace/design-screenshots/ekspansi-fase3-isl8/.
// Arti/ejaan + clipboard browser nyata UNVERIFIED headless.
// Sesudah build: node tests/islami-isl8-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase3-isl8');
mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.mjs': 'text/javascript' };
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
const port = 11000 + Math.floor(Math.random() * 200);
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
async function waitFor(expr, timeout = 30000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if (await evalJs(`Boolean(${expr})`)) return true; await sleep(250); }
  throw new Error('timeout: ' + label);
}
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
const consoleErrors = [];
const externalReqs = [];
const origOnMessage = ws.onmessage;
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrors.push(JSON.stringify(m.params.args).slice(0, 200));
  if (m.method === 'Runtime.exceptionThrown') consoleErrors.push('exception: ' + JSON.stringify(m.params.exceptionDetails).slice(0, 200));
  if (m.method === 'Network.requestWillBeSent') {
    const url = m.params.request.url;
    if (!url.startsWith(BASE) && !url.startsWith('data:') && !url.startsWith('blob:')) externalReqs.push(url);
  }
  origOnMessage(ev);
};
async function setViewport(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: w < 600 ? 2 : 1, mobile: w < 600 }); await sleep(450); }
const results = [];
function check(name, ok, detail = '') { results.push(ok); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`); if (!ok) process.exitCode = 1; }
async function goto(path, rootSel) {
  await send('Page.navigate', { url: `${BASE}${path}` });
  await waitFor(`document.readyState==='complete' && document.querySelector('${rootSel}')`, 30000, path);
  await sleep(900);
}
async function shots(name) {
  await setViewport(390, 844);
  await evalJs(`document.querySelector('[data-file-tool="nama-bayi-islami"] .nb-acak-card')?.scrollIntoView()`); await sleep(700); await evalJs(`window.scrollBy(0,-150)`); await sleep(400);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('[data-file-tool="nama-bayi-islami"] .nb-acak-card')?.scrollIntoView()`); await sleep(700); await evalJs(`window.scrollBy(0,-150)`); await sleep(400);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}


const NB = '[data-file-tool="nama-bayi-islami"]';
const teks = (sel) => evalJs(`document.querySelector('${NB} ${sel}')?.textContent ?? ''`);
const klik = async (sel) => { await evalJs(`document.querySelector('${NB} ${sel}').click()`); await sleep(380); };
const setCari = async (v) => {
  await evalJs(`(() => { const el=document.querySelector('${NB} [data-nb-cari]');
    el.value=${JSON.stringify('V')}; el.dispatchEvent(new Event('input',{bubbles:true})); })()`.replace('V', v));
  await sleep(380);
};

await setViewport(390, 844);
await goto('/tools/nama-bayi-islami/', NB);
await waitFor(`document.querySelector('${NB} [data-nb-hitung]')?.textContent.includes('308')`, 15000, 'dataset lazy termuat');
const awal = await evalJs(`(() => { const r=document.querySelector('${NB}');
  return { hitung: r.querySelector('[data-nb-hitung]').textContent,
    kartu: r.querySelectorAll('.nb-card').length,
    note: r.textContent.includes('308 nama terkurasi') && r.textContent.includes('CC BY-SA 4.0')
      && r.textContent.includes('bukan jaminan sifat'),
    overflow: document.documentElement.scrollWidth - innerWidth }; })()`);
check('awal: 308 nama cocok, kartu tampil, jumlah+lisensi+glosa dinyatakan, overflow 0',
  awal.hitung.includes('308') && awal.kartu >= 24 && awal.note && awal.overflow <= 0,
  JSON.stringify(awal));

// Mock clipboard untuk salin favorit/rangkaian/nama.
await evalJs(`window.__salin=[]; Object.defineProperty(navigator,'clipboard',
  {value:{writeText:async(t)=>{window.__salin.push(t);}},configurable:true});`);

// Filter gender + tema + huruf.
await klik('[data-nb-gender="P"]');
check('filter perempuan: 150 cocok', (await teks('[data-nb-hitung]')).includes('150'),
  await teks('[data-nb-hitung]'));
await klik('[data-nb-tema="cahaya"]');
const cahaya = await evalJs(`(() => { const r=document.querySelector('${NB}');
  return { hitung: r.querySelector('[data-nb-hitung]').textContent,
    nama: [...r.querySelectorAll('.nb-card-latin')].map(e=>e.textContent) }; })()`);
check('filter tema cahaya (perempuan): Munirah/Az-Zahra tampil',
  cahaya.nama.includes('Munirah') && cahaya.nama.includes('Az-Zahra'),
  JSON.stringify(cahaya));
await klik('[data-nb-tema="semua"]'); await klik('[data-nb-huruf="Z"]');
check('rel huruf Z: Zahra/Zainab tampil',
  (await evalJs(`[...document.querySelectorAll('${NB} .nb-card-latin')].map(e=>e.textContent).join(',')`)).includes('Zahra'));

// Cari hidup nama + arti.
await klik('[data-nb-huruf="semua"]'); await klik('[data-nb-gender="semua"]');
await setCari('melati');
check('cari arti melati: Yasmin cocok',
  (await evalJs(`[...document.querySelectorAll('${NB} .nb-card-latin')].map(e=>e.textContent).join(',')`)).includes('Yasmin'),
  await teks('[data-nb-hitung]'));
await setCari('Zahra');
check('cari nama Zahra: kartu Zahra tampil',
  (await evalJs(`Boolean(document.querySelector('${NB} [data-nb-detail-btn="P:Zahra"]'))`)) === true);

// Detail ketuk: arti/varian/padanan/sumber.
await klik('[data-nb-detail-btn="P:Zahra"]');
const detail = await teks('[data-nb-detail]');
check('detail Zahra: arti bunga, varian, padanan, sumber per nama',
  detail.includes('bunga') && detail.includes('Varian ejaan')
  && detail.includes('Padanan serasi') && detail.includes('Sumber:')
  && detail.includes('dicek 2026-12-13'), detail.slice(0, 220));

// Favorit hati + salin + rangkaian dari detail.
await klik('[data-nb-detail] [data-nb-hati="P:Zahra"]');
check('favorit: hitungan 1 + tersimpan lokal',
  (await teks('[data-nb-fav-hitung]')).includes('1')
  && (await evalJs(`localStorage.getItem('free.nama-bayi-islami.v1')`)).includes('Zahra'));
await klik('[data-nb-detail-rangkaian="P:Zahra"]');
await setCari('Nur');
await klik('[data-nb-detail-btn="unisex:Nur"]');
await klik('[data-nb-detail-rangkaian="unisex:Nur"]');
const rangkaian = await teks('[data-nb-rangkaian]');
check('rangkaian Zahra Nur: Latin+Arab+arti per kata',
  rangkaian.includes('Zahra Nur') && rangkaian.includes('زَهْرَة')
  && rangkaian.includes('cahaya'), rangkaian.slice(0, 200));
await klik('[data-nb-rangkaian-salin]');
await klik('[data-nb-fav-salin]');
const salinan = await evalJs(`window.__salin.join('\\n---\\n')`);
check('salin rangkaian + favorit (clipboard mock)',
  salinan.includes('Zahra Nur') && salinan.includes('bukan klaim makna gabungan')
  && salinan.includes('Favorit nama bayi'), salinan.slice(0, 200));

// Acak menghormati filter.
await setCari(''); await klik('[data-nb-gender="L"]');
await klik('[data-nb-acak]'); await sleep(700);
const acak = await evalJs(`(() => { const r=document.querySelector('${NB}');
  return { latin: r.querySelector('[data-nb-acak-latin]').textContent,
    arti: r.querySelector('[data-nb-acak-arti]').textContent }; })()`);
check('acak laki-laki: nama tampil + lencana gender laki-laki',
  acak.latin.length > 1 && acak.arti.includes('Laki-laki'), JSON.stringify(acak));

// Kosong bersaran + longgarkan.
await setCari('xyzzy-tidak-ada');
const kosong = await evalJs(`(() => { const r=document.querySelector('${NB}');
  return { tampil: !r.querySelector('[data-nb-kosong]').hidden,
    teks: r.querySelector('[data-nb-kosong]').textContent,
    hitung: r.querySelector('[data-nb-hitung]').textContent }; })()`);
check('kosong: saran longgarkan filter + 0 cocok',
  kosong.tampil && kosong.teks.includes('longgarkan filter') && kosong.hitung.includes('0'),
  JSON.stringify(kosong));
await klik('[data-nb-reset]');
check('longgarkan: kembali 308 cocok', (await teks('[data-nb-hitung]')).includes('308'));

// Keadaan terisi untuk screenshot: perempuan tema cahaya + favorit/rangkaian ada.
await klik('[data-nb-detail-tutup]');
await klik('[data-nb-gender="P"]'); await klik('[data-nb-tema="cahaya"]');
await klik('[data-nb-acak]'); await sleep(700);
await shots('nama-bayi-islami');
await klik('[data-nb-tema="semua"]'); await klik('[data-nb-gender="semua"]');

// Hapus favorit.
await klik('[data-nb-fav-hapus]');
check('hapus favorit: hitungan 0', (await teks('[data-nb-fav-hitung]')).includes('0'));

const sentuh = await evalJs(`(() => { const r=document.querySelector('${NB}');
  const ukur=(sel)=>{const b=r.querySelector(sel).getBoundingClientRect();
    return [Math.round(b.width),Math.round(b.height)];};
  return { chip: ukur('[data-nb-gender="P"]'), huruf: ukur('[data-nb-huruf="Z"]'),
    cari: ukur('[data-nb-cari]'), hati: ukur('.nb-hati'),
    acak: ukur('[data-nb-acak]'), salinRangkaian: ukur('[data-nb-rangkaian-salin]') }; })()`);
check('sentuh: chip/huruf/cari/hati >=44, acak+salin rangkaian primer >=52',
  sentuh.chip[1] >= 44 && sentuh.huruf[0] >= 44 && sentuh.huruf[1] >= 44
  && sentuh.cari[1] >= 44 && sentuh.hati[0] >= 44 && sentuh.hati[1] >= 44
  && sentuh.acak[1] >= 52 && sentuh.salinRangkaian[1] >= 52,
  JSON.stringify(sentuh));

for (const w of [360, 768]) {
  await setViewport(w, 900);
  const ov = await evalJs(`document.documentElement.scrollWidth - innerWidth`);
  check(`overflow nama bayi ${w}px = 0`, ov <= 0, `overflow ${ov}`);
}
await setViewport(390, 844);
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await sleep(300);
const rm = await evalJs(`getComputedStyle(document.querySelector('${NB} .nb-card')).animationName`);
check('prefers-reduced-motion: animasi kartu mati', rm === 'none', rm);
await send('Emulation.setEmulatedMedia', { features: [] });

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
console.log(`\nISL-8 smoke: ${results.filter(Boolean).length}/${results.length} lulus`);
ws.close(); proc.kill(); server.close();
