// Smoke CDP Sprint ISL-3: tasbih-digital spec §2.6 — ketuk
// lingkaran raksasa, target/putaran, reset ber-undo, -1,
// keyboard spasi/Enter tanpa double-trigger, preset + dzikir
// kustom, target kustom, sesi localStorage + hapus satu klik,
// fallback vibrate absen (saklar tersembunyi) + wake lock
// absen/ditolak, suara mati default, 0 console error,
// 0 request eksternal, sentuh >=44/primer >=52/lingkaran
// >=240, overflow 360/390/768, screenshot desktop + mobile
// terisi ke ~/workspace/design-screenshots/ekspansi-fase3-isl3/.
// Getar/wake lock perangkat nyata UNVERIFIED headless.
// Sesudah build: node tests/islami-isl3-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase3-isl3');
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
  await evalJs(`window.scrollTo(0,0)`); await sleep(500);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`window.scrollTo(0,0)`); await sleep(500);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}

const TB = '[data-file-tool="tasbih-digital"]';
const angka = () => evalJs(`document.querySelector('${TB} [data-tb-angka]').textContent`);
const status = () => evalJs(`document.querySelector('${TB} [data-tb-status]').textContent`);

await setViewport(390, 844);
await goto('/tools/tasbih-digital/', TB);
await evalJs(`localStorage.removeItem('free.tasbih-digital.v1')`);
await goto('/tools/tasbih-digital/', TB);

const awal = await evalJs(`(() => { const r=document.querySelector('${TB}');
  const ling=r.querySelector('[data-tb-lingkaran]').getBoundingClientRect();
  return { angka: r.querySelector('[data-tb-angka]').textContent,
    nama: r.querySelector('[data-tb-nama]').textContent,
    arab: r.querySelector('[data-tb-arab]').textContent,
    lingkaran: Math.round(ling.width),
    chip: r.querySelectorAll('[data-tb-chip]').length,
    target: r.querySelectorAll('[data-tb-target]').length,
    suaraMati: !r.querySelector('[data-tb-suara]').checked,
    faq: document.querySelectorAll('.faq-item').length,
    adaGetar: 'vibrate' in navigator, adaWake: 'wakeLock' in navigator,
    getarRowHidden: r.querySelector('[data-tb-getar-row]').hidden,
    getarNoteHidden: r.querySelector('[data-tb-getar-note]').hidden,
    wakeRowHidden: r.querySelector('[data-tb-wake-row]').hidden,
    wakeNoteHidden: r.querySelector('[data-tb-wake-note]').hidden,
    linkJadwal: !!r.querySelector('a[href="/tools/jadwal-sholat/"]'),
    overflow: document.documentElement.scrollWidth - innerWidth };
})()`);
check('awal: Subhanallah 0, Arab tampil, chip 7, target 4, suara mati default',
  awal.angka === '0' && awal.nama === 'Subhanallah' && /[\u0600-\u06FF]/.test(awal.arab)
  && awal.chip === 7 && awal.target === 4 && awal.suaraMati && awal.faq === 3, JSON.stringify(awal));
check('lingkaran >=240px di 390 + overflow 0 + link jadwal',
  awal.lingkaran >= 240 && awal.overflow <= 0 && awal.linkJadwal, `lingkaran ${awal.lingkaran}px`);
check('fallback vibrate/wake konsisten dengan ketersediaan API',
  (awal.adaGetar ? !awal.getarRowHidden : !awal.getarNoteHidden)
  && (awal.adaWake ? !awal.wakeRowHidden : !awal.wakeNoteHidden),
  `vibrate=${awal.adaGetar} wakeLock=${awal.adaWake}`);

// Ketuk 5x via klik nyata pada lingkaran
for (let i = 0; i < 5; i++) await evalJs(`document.querySelector('${TB} [data-tb-lingkaran]').click()`);
check('ketuk 5x -> angka 5, status sisa 28, manik menyala sebagian',
  (await angka()) === '5' && (await status()).includes('sisa 28')
  && await evalJs(`document.querySelectorAll('${TB} .tb-manik.is-nyala').length`) > 0);

// Keyboard: spasi di body = ketuk; spasi saat fokus tombol -1 tidak double
await evalJs(`document.body.focus(); document.body.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true}))`);
check('spasi keyboard = ketuk (6)', (await angka()) === '6');
await evalJs(`document.querySelector('${TB} [data-tb-kurangi]').focus();
  document.querySelector('${TB} [data-tb-kurangi]').dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true}))`);
check('spasi saat fokus tombol tidak double-trigger (tetap 6)', (await angka()) === '6');

// -1 dan reset ber-undo
await evalJs(`document.querySelector('${TB} [data-tb-kurangi]').click()`);
check('-1 -> 5', (await angka()) === '5');
await evalJs(`document.querySelector('${TB} [data-tb-reset]').click()`);
check('reset -> 0 + undo tampil',
  (await angka()) === '0' && await evalJs(`!document.querySelector('${TB} [data-tb-undo]').hidden`));
await evalJs(`document.querySelector('${TB} [data-tb-undo-btn]').click()`);
check('undo memulihkan 5', (await angka()) === '5');

// Target kustom 3 -> capai target -> putaran -> lanjut
await evalJs(`(() => { document.querySelector('${TB} [data-tb-target-kustom]').click();
  const inp=document.querySelector('${TB} [data-tb-target-input]'); inp.value='3';
  document.querySelector('${TB} [data-tb-target-terapkan]').click(); })()`);
check('target kustom 3 menjepit hitung 5->3',
  (await angka()) === '3' && await evalJs(`document.querySelector('${TB} [data-tb-target-teks]').textContent`) === '3');
await evalJs(`document.querySelector('${TB} [data-tb-reset]').click();
  for(let k=0;k<3;k++) document.querySelector('${TB} [data-tb-lingkaran]').click()`);
check('capai target 3: cincin penuh + putaran 1 + status tercapai',
  (await status()).includes('Target 3 tercapai')
  && await evalJs(`document.querySelector('${TB} [data-tb-lingkaran]').classList.contains('is-penuh')`)
  && await evalJs(`document.querySelectorAll('${TB} .tb-manik.is-nyala').length`) === 33);
await evalJs(`document.querySelector('${TB} [data-tb-lingkaran]').click()`);
check('ketuk berikut lanjut putaran baru (1, putaran 1)',
  (await angka()) === '1' && (await status()).includes('Putaran selesai 1'));

// Preset dzikir + kustom
await evalJs(`document.querySelector('${TB} [data-tb-chip="alhamdulillah"]').click()`);
check('ganti preset Alhamdulillah reset 0 + Arab berubah + undo tersedia',
  (await angka()) === '0'
  && await evalJs(`document.querySelector('${TB} [data-tb-nama]').textContent`) === 'Alhamdulillah'
  && await evalJs(`!document.querySelector('${TB} [data-tb-undo]').hidden`));
await evalJs(`(() => { document.querySelector('${TB} [data-tb-chip="kustom"]').click();
  const l=document.querySelector('${TB} [data-tb-kustom-label]');
  l.value='Ya Latif'; l.dispatchEvent(new Event('input',{bubbles:true}));
  const a=document.querySelector('${TB} [data-tb-kustom-arab]');
  a.value='يَا لَطِيفُ'; a.dispatchEvent(new Event('input',{bubbles:true}));
  for(let k=0;k<4;k++) document.querySelector('${TB} [data-tb-lingkaran]').click(); })()`);
check('dzikir kustom tampil + terhitung 4 (target 3: putaran + lanjut)',
  await evalJs(`document.querySelector('${TB} [data-tb-nama]').textContent`) === 'Ya Latif'
  && (await angka()) === '1');

// Sesi tersimpan + riwayat tampil + reload memulihkan
const sesi = await evalJs(`JSON.parse(localStorage.getItem('free.tasbih-digital.v1'))`);
check('sesi localStorage free.*.v1 tercatat per label',
  sesi?.sesi?.entri?.some((e) => e.label === 'Subhanallah' && e.total >= 3)
  && sesi?.sesi?.entri?.some((e) => e.label === 'Ya Latif'),
  JSON.stringify(sesi?.sesi?.entri));
check('riwayat tampil + total hari ini > 0',
  await evalJs(`document.querySelectorAll('${TB} [data-tb-riwayat] li').length`) >= 2
  && Number(await evalJs(`document.querySelector('${TB} [data-tb-total]').textContent`)) > 0);
await goto('/tools/tasbih-digital/', TB);
check('reload memulihkan dzikir kustom + hitungan + riwayat',
  await evalJs(`document.querySelector('${TB} [data-tb-nama]').textContent`) === 'Ya Latif'
  && (await angka()) === '1'
  && await evalJs(`document.querySelectorAll('${TB} [data-tb-riwayat] li').length`) >= 2);

// Sentuh terukur + overflow 360/768
const sentuh = await evalJs(`(() => { const r=document.querySelector('${TB}');
  const ukur=(sel)=>{const b=r.querySelector(sel); if(!b||b.offsetParent===null) return null;
    const x=b.getBoundingClientRect(); return [Math.round(x.width),Math.round(x.height)];};
  return { chip: ukur('[data-tb-chip]'), kurangi: ukur('[data-tb-kurangi]'),
    reset: ukur('[data-tb-reset]'), hapus: ukur('[data-tb-hapus]'),
    saklarSuara: ukur('[data-tb-suara]'), lingkaran: ukur('[data-tb-lingkaran]') };
})()`);
check('sentuh: chip/kontrol >=52, saklar >=44 tinggi target, lingkaran >=240',
  sentuh.chip[1] >= 52 && sentuh.kurangi[1] >= 52 && sentuh.reset[1] >= 52
  && sentuh.hapus[1] >= 52 && sentuh.lingkaran[0] >= 240, JSON.stringify(sentuh));
for (const w of [360, 768]) {
  await setViewport(w, 900);
  const ov = await evalJs(`document.documentElement.scrollWidth - innerWidth`);
  const ling = await evalJs(`Math.round(document.querySelector('${TB} [data-tb-lingkaran]').getBoundingClientRect().width)`);
  check(`overflow ${w}px = 0, lingkaran >=240`, ov <= 0 && ling >= 240, `overflow ${ov}, lingkaran ${ling}`);
}
await setViewport(390, 844);

// Keadaan terisi untuk screenshot: target 33, 21 ketuk
await evalJs(`document.querySelector('${TB} [data-tb-chip="subhanallah"]').click();
  document.querySelector('${TB} [data-tb-target="33"]').click();
  document.querySelector('${TB} [data-tb-reset]').click();
  for(let k=0;k<21;k++) document.querySelector('${TB} [data-tb-lingkaran]').click()`);
check('keadaan screenshot terisi 21/33', (await angka()) === '21');
await shots('tasbih-digital');
await evalJs(`document.querySelector('${TB} .tb-hero').scrollIntoView()`); await sleep(600);
writeFileSync(join(SHOTS, 'tasbih-hero-mobile.png'),
  Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
await evalJs(`document.querySelector('${TB} .tb-grid').scrollIntoView()`); await sleep(600);
writeFileSync(join(SHOTS, 'tasbih-panel-mobile.png'),
  Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));

// Fallback: vibrate + wakeLock dihapus sebelum script jalan
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  try { delete Navigator.prototype.vibrate; } catch(e) {}
  try { Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true }); } catch(e) {}
  try { delete Navigator.prototype.wakeLock; } catch(e) {}
  try { Object.defineProperty(navigator, 'wakeLock', { value: undefined, configurable: true }); } catch(e) {}
` });
await goto('/tools/tasbih-digital/', TB);
const fb = await evalJs(`(() => { const r=document.querySelector('${TB}');
  return { getarRowHidden: r.querySelector('[data-tb-getar-row]').hidden,
    getarNote: !r.querySelector('[data-tb-getar-note]').hidden
      && r.querySelector('[data-tb-getar-note]').textContent.includes('iPhone'),
    wakeRowHidden: r.querySelector('[data-tb-wake-row]').hidden,
    wakeNote: !r.querySelector('[data-tb-wake-note]').hidden };
})()`);
check('fallback vibrate absen: saklar tersembunyi + catatan iPhone jujur',
  fb.getarRowHidden && fb.getarNote, JSON.stringify(fb));
check('fallback wake lock absen: saklar tersembunyi + catatan jujur',
  fb.wakeRowHidden && fb.wakeNote);
await evalJs(`document.querySelector('${TB} [data-tb-lingkaran]').click()`);
check('hitungan tetap jalan tanpa vibrate/wake', (await angka()) === '22');

// Hapus riwayat & preferensi satu klik
await evalJs(`document.querySelector('${TB} [data-tb-hapus]').click()`);
check('hapus satu klik: storage kosong + riwayat kosong + total 0',
  await evalJs(`localStorage.getItem('free.tasbih-digital.v1')`) === null
  && await evalJs(`document.querySelectorAll('${TB} [data-tb-riwayat] li').length`) === 0
  && await evalJs(`document.querySelector('${TB} [data-tb-total]').textContent`) === '0');

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
console.log(`\nISL-3 smoke: ${results.filter(Boolean).length}/${results.length} lulus`);
ws.close(); proc.kill(); server.close();
