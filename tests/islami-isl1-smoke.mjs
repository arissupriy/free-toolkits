// Smoke CDP Sprint ISL-1: jadwal-sholat (countdown hidup, 8 kartu,
// chip/cari kota, metode Muhammadiyah, stepper, detail kriteria,
// mode Ramadan, ?kota=, kiblat bearing), 0 console error, 0
// request eksternal, sentuh >=44/primer >=52, overflow 390px,
// screenshot desktop + mobile terisi ke
// ~/workspace/design-screenshots/ekspansi-fase3-isl1/.
// Sesudah build: node tests/islami-isl1-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase3-isl1');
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
const port = 10800 + Math.floor(Math.random() * 200);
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
await send('Page.enable'); await send('Runtime.enable');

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
  await evalJs(`window.scrollTo(0,0)`); await sleep(500);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`window.scrollTo(0,0)`); await sleep(500);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}
async function sectionShots(pairs) {
  for (const [name, sel] of pairs) {
    await setViewport(390, 844);
    await evalJs(`document.querySelector('${sel}').scrollIntoView()`); await sleep(600);
    let cap = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
    await setViewport(1280, 900);
    await evalJs(`document.querySelector('${sel}').scrollIntoView()`); await sleep(600);
    cap = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  }
}
const SEL = '[data-file-tool="jadwal-sholat"]';

await setViewport(1280, 900);
await goto('/tools/jadwal-sholat/', SEL);
const awal = await evalJs(`(() => { const r=document.querySelector('${SEL}');
  return { kota: r.querySelector('[data-js-kota-nama]').textContent,
    countdown: r.querySelector('[data-js-countdown]').textContent,
    next: r.querySelector('[data-js-next-nama]').textContent,
    cards: [...r.querySelectorAll('[data-js-card]')].map(c=>c.querySelector('.js-card-nama').textContent+' '+c.querySelector('.js-card-jam').textContent),
    bearing: r.querySelector('[data-js-bearing]').textContent,
    metode: r.querySelector('.js-metode').textContent,
    faq: document.querySelectorAll('.faq-item').length,
    stripRows: r.querySelectorAll('[data-js-strip] tbody tr').length,
    chipKota: r.querySelectorAll('a[href*="?kota="]').length }; })()`);
check('awal Jakarta: countdown format jam, 8 kartu terisi, bearing 295, FAQ 6, strip 7, chip 72',
  /^\d{2}:\d{2}:\d{2}$/.test(awal.countdown) && awal.cards.length === 8
  && awal.cards.every((c) => /\d{2}:\d{2}$/.test(c)) && awal.bearing.startsWith('295')
  && awal.faq === 6 && awal.stripRows === 7 && awal.chipKota === 72
  && awal.metode.includes('Kriteria umum Indonesia') && awal.metode.includes('Bukan jadwal resmi'),
  JSON.stringify(awal));
const cd1 = awal.countdown;
await sleep(2200);
const cd2 = await evalJs(`document.querySelector('${SEL} [data-js-countdown]').textContent`);
check('countdown berdetak tiap detik', cd1 !== cd2, `${cd1} -> ${cd2}`);

// Chip Makassar (WITA)
await evalJs(`document.querySelector('${SEL} [data-js-chip="makassar"]').click()`);
await sleep(700);
const mks = await evalJs(`(() => { const r=document.querySelector('${SEL}');
  return { kota: r.querySelector('[data-js-kota-nama]').textContent,
    zona: r.querySelector('[data-js-zona]').textContent,
    bearing: r.querySelector('[data-js-bearing]').textContent,
    pref: localStorage.getItem('free.jadwal-sholat.v1') }; })()`);
check('chip Makassar: kota+WITA+bearing 292-293+preferensi tersimpan slug saja',
  mks.kota === 'Makassar' && mks.zona === 'WITA' && /^29[23]/.test(mks.bearing)
  && mks.pref.includes('makassar') && !/lat|lng|koordinat/i.test(mks.pref), JSON.stringify(mks));

// Cari Jayapura
await evalJs(`(() => { const r=document.querySelector('${SEL}');
  const cari=r.querySelector('[data-js-cari]');
  cari.value='jayapura'; cari.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(500);
await evalJs(`document.querySelector('${SEL} .js-hasil-btn').click()`);
await sleep(700);
const jay = await evalJs(`(() => { const r=document.querySelector('${SEL}');
  return { kota: r.querySelector('[data-js-kota-nama]').textContent,
    zona: r.querySelector('[data-js-zona]').textContent }; })()`);
check('cari kota: Jayapura WIT terpilih', jay.kota === 'Jayapura' && jay.zona === 'WIT', JSON.stringify(jay));

// Metode Muhammadiyah: Subuh lebih lambat
const subuhUmum = await evalJs(`document.querySelector('${SEL} [data-js-card="subuh"] .js-card-jam').textContent`);
await evalJs(`document.querySelector('${SEL} [data-js-metode="muhammadiyah"]').click()`);
await sleep(600);
const subuhMuh = await evalJs(`document.querySelector('${SEL} [data-js-card="subuh"] .js-card-jam').textContent`);
const keMenit = (s) => { const [a,b]=s.split(':').map(Number); return a*60+b; };
check('metode Muhammadiyah: Subuh 6-10 menit lebih lambat',
  keMenit(subuhMuh) - keMenit(subuhUmum) >= 6 && keMenit(subuhMuh) - keMenit(subuhUmum) <= 10,
  `${subuhUmum} -> ${subuhMuh}`);
await evalJs(`document.querySelector('${SEL} [data-js-metode="umum"]').click()`);
await sleep(500);

// Detail kriteria ketuk kartu + stepper tanggal
await evalJs(`document.querySelector('${SEL} [data-js-card="subuh"]').click()`);
await sleep(400);
const detail = await evalJs(`(() => { const d=document.querySelector('${SEL} [data-js-card="subuh"] .js-card-detail');
  return { hidden: d.hidden, teks: d.textContent }; })()`);
check('ketuk kartu Subuh: detail kriteria −20° tampil', !detail.hidden && detail.teks.includes('−20°'), JSON.stringify(detail));
const tglAwal = await evalJs(`document.querySelector('${SEL} [data-js-date]').value`);
await evalJs(`document.querySelector('${SEL} [data-js-next]').click()`);
await sleep(600);
const tglNext = await evalJs(`document.querySelector('${SEL} [data-js-date]').value`);
check('stepper tanggal maju sehari', tglNext > tglAwal, `${tglAwal} -> ${tglNext}`);
await evalJs(`document.querySelector('${SEL} [data-js-today]').click()`);
await sleep(600);

// Mode Ramadan
await evalJs(`document.querySelector('${SEL} [data-js-ramadan]').click()`);
await sleep(500);
const ram = await evalJs(`(() => { const r=document.querySelector('${SEL}');
  return { pressed: r.querySelector('[data-js-ramadan]').getAttribute('aria-pressed'),
    judul: r.querySelector('[data-js-strip-title]').textContent,
    note: !r.querySelector('[data-js-ramadan-note]').hidden }; })()`);
check('mode Ramadan: strip imsakiyah + catatan hisab', ram.pressed === 'true' && ram.judul.includes('Imsakiyah') && ram.note, JSON.stringify(ram));

// Hapus preferensi
await evalJs(`document.querySelector('${SEL} [data-js-hapus-pref]').click()`);
await sleep(400);
const prefHapus = await evalJs(`localStorage.getItem('free.jadwal-sholat.v1')`);
check('hapus preferensi satu klik', prefHapus === null, String(prefHapus));

await sectionShots([
  ['jadwal-kota', '[aria-label="Pilih kota dan tanggal"]'],
  ['jadwal-kartu', '[aria-label="Jadwal delapan waktu"]'],
  ['jadwal-strip', '[aria-label="Strip tujuh hari"]'],
]);

// Audit mobile
await setViewport(390, 844);
const audit = await evalJs(`(() => { const root=document.querySelector('${SEL}'); const bad=[];
  root.querySelectorAll('button,input,a.js-chip').forEach(el=>{
    if(el.type==='hidden')return;
    const r=el.getBoundingClientRect(); if(!r.width&&!r.height)return;
    if(getComputedStyle(el).visibility==='hidden')return;
    if(el.closest('[hidden]'))return;
    if(r.height<43.5)bad.push((el.className||el.tagName)+'['+el.textContent.trim().slice(0,18)+'] '+Math.round(r.width)+'x'+Math.round(r.height));});
  return {bad, overflow:document.documentElement.scrollWidth-390,
    primerH: Math.round(root.querySelector('[data-js-salin]').getBoundingClientRect().height),
    primer2H: Math.round(root.querySelector('[data-js-cetak]').getBoundingClientRect().height)}; })()`);
check('mobile 390: sentuh>=44 primer>=52 overflow 0',
  audit.bad.length === 0 && audit.overflow <= 0 && audit.primerH >= 52 && audit.primer2H >= 52,
  JSON.stringify(audit));
await shots('jadwal-terisi');

// ?kota=surabaya
await goto('/tools/jadwal-sholat/?kota=surabaya', SEL);
const sby = await evalJs(`document.querySelector('${SEL} [data-js-kota-nama]').textContent`);
check('?kota=surabaya membuka Surabaya', sby === 'Surabaya', sby);

// Kategori
await goto('/kategori/islami-budaya/', 'body');
const kat = await evalJs(`(() => ({ kartu: document.querySelectorAll('a[href="/tools/jadwal-sholat/"]').length,
  teks: document.body.innerText.includes('Islami & Budaya') }))()`);
check('halaman kategori Islami & Budaya memuat kartu jadwal', kat.kartu >= 1 && kat.teks, JSON.stringify(kat));

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));

console.log(`\nSmoke ISL-1: ${results.filter(Boolean).length}/${results.length} lolos; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
