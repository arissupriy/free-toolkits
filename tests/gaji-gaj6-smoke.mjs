// Smoke CDP Sprint GAJ-6: harga-jual-umkm (preset resmi TT,
// batang untung menutup harga, rugi merah, Shopee fee manual,
// harga aman/BEP/banding) + pajak-umkm (contoh resmi Tuan R,
// ambang Rp500jt menyala, subjek badan, isi cepat, plafon),
// sentuh >=44/primer >=52, overflow 390px, screenshot desktop +
// mobile keadaan terisi ke ~/workspace/design-screenshots/gaji-6/.
// Sesudah build: node tests/gaji-gaj6-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/gaji-6');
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
async function setViewport(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: w < 600 ? 2 : 1, mobile: w < 600 }); await sleep(450); }
const results = [];
function check(name, ok, detail = '') { results.push(ok); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`); if (!ok) process.exitCode = 1; }
async function goto(path, rootSel) {
  await send('Page.navigate', { url: `${BASE}${path}` });
  await waitFor(`document.readyState==='complete' && document.querySelector('${rootSel}')`, 30000, path);
  await sleep(800);
}
async function shots(name, rootSel) {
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
const HJ_SEL = '[data-file-tool="harga-jual-umkm"]';
const PU_SEL = '[data-file-tool="pajak-umkm"]';
async function auditMobile(rootSel) {
  await setViewport(390, 844);
  return evalJs(`(() => { const root=document.querySelector('${rootSel}'); const bad=[];
    root.querySelectorAll('button,select,input,textarea').forEach(el=>{
      if(el.type==='hidden')return;
      const r=el.getBoundingClientRect(); if(!r.width&&!r.height)return;
      if(getComputedStyle(el).visibility==='hidden')return;
      if(el.closest('[hidden]'))return;
      if(r.height<43.5)bad.push((el.className||el.tagName)+'['+el.textContent.trim().slice(0,18)+'] '+Math.round(r.width)+'x'+Math.round(r.height));});
    return {bad, overflow:document.documentElement.scrollWidth-390,
      primerH: Math.round(root.querySelector('[data-gj-primer]').getBoundingClientRect().height)}; })()`);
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

// ===== Harga jual: preset resmi TT, batang menutup, rugi, manual =====
await setViewport(1280, 900);
await goto('/tools/harga-jual-umkm/', HJ_SEL);
const hjAwal = await evalJs(`(() => { const r=document.querySelector('${HJ_SEL}');
  const bar=r.querySelector('[data-gj-bar="harga"]');
  return { title: document.title, h1: document.querySelector('h1').textContent,
    faq: document.querySelectorAll('.faq-item').length,
    contoh: !r.querySelector('[data-hj-contoh]').hidden,
    untung: r.querySelector('[data-gj-stat="untung"]').dataset.nilai,
    barTotal: bar.dataset.total, barJumlah: bar.dataset.jumlahSegmen,
    kategori: r.querySelectorAll('[data-hj-kategori] option').length,
    note: r.querySelector('[data-hj-platform-note]').textContent,
    aman: r.querySelector('[data-gj-stat="hargaAman"]').dataset.nilai,
    psikologis: r.querySelector('[data-gj-stat="hargaPsikologis"]').dataset.nilai,
    bep: r.querySelector('[data-hj-bep-note]').textContent,
    twin: r.querySelectorAll('.gj-twin-row').length,
    provenans: r.querySelector('[data-gj-provenans]').textContent,
    sticky: r.querySelector('[data-gj-sticky-teks]').textContent }; })()`);
check('harga awal TT: untung 27250, batang menutup 100000, 30 kategori, FAQ 5',
  hjAwal.untung === '27250' && hjAwal.barTotal === '100000' && hjAwal.barJumlah === '100000'
  && hjAwal.kategori === 30 && hjAwal.faq === 5 && hjAwal.contoh && hjAwal.twin === 2,
  JSON.stringify(hjAwal));
check('harga aman+BEP hidup', Number(hjAwal.aman) > 80000 && Number(hjAwal.psikologis) >= Number(hjAwal.aman)
  && hjAwal.bep.includes('BEP 184 unit'), hjAwal.bep);
// Geser harga turun sampai rugi
await evalJs(`(() => { const s=document.querySelector('${HJ_SEL} [data-hj-harga-slider]');
  s.value='65000'; s.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(700);
const hjRugi = await evalJs(`(() => { const r=document.querySelector('${HJ_SEL}');
  const stat=r.querySelector('[data-gj-stat="untung"]');
  return { untung: stat.dataset.nilai, merah: stat.classList.contains('gj-rugi'),
    note: r.querySelector('[data-gj-stat-note="untung"]').textContent,
    bep: r.querySelector('[data-hj-bep-note]').textContent }; })()`);
check('harga rugi: untung negatif merah + BEP mustahil berlabel',
  Number(hjRugi.untung) < 0 && hjRugi.merah && hjRugi.note.includes('RUGI') && hjRugi.bep.includes('tidak pernah'),
  JSON.stringify(hjRugi));
// Kembali ke 100rb lalu Shopee manual
await evalJs(`(() => { const s=document.querySelector('${HJ_SEL} [data-hj-harga-slider]');
  s.value='100000'; s.dispatchEvent(new Event('input',{bubbles:true}));
  document.querySelector('${HJ_SEL} [data-hj-platform="shopee"]').click(); })()`);
await sleep(700);
const hjShopee = await evalJs(`(() => { const r=document.querySelector('${HJ_SEL}');
  return { badge: r.querySelector('[data-hj-kustom]').textContent,
    badgeTampil: !r.querySelector('[data-hj-kustom]').hidden,
    manualTampil: !r.querySelector('[data-hj-manual]').hidden,
    note: r.querySelector('[data-hj-platform-note]').textContent,
    untung: r.querySelector('[data-gj-stat="untung"]').dataset.nilai }; })()`);
check('Shopee: fee manual berlabel jujur, untung hitung manual 100rb-60rb-8%-1250',
  hjShopee.badgeTampil && hjShopee.badge.includes('manual') && hjShopee.manualTampil
  && hjShopee.note.includes('tidak kami preset') && hjShopee.untung === '30750',
  JSON.stringify(hjShopee));
await sectionShots([
  ['harga-platform', '[aria-label="Platform dan fee"]'],
  ['harga-batang', '[aria-label="HPP dan harga jual"]'],
  ['harga-bep', '[aria-label="Harga aman dan BEP"]'],
  ['harga-banding', '[aria-label="Bandingkan dua platform"]'],
]);
const auditHj = await auditMobile(HJ_SEL);
check('harga mobile 390: sentuh>=44 primer>=52 overflow 0',
  auditHj.bad.length === 0 && auditHj.overflow <= 0 && auditHj.primerH >= 52, JSON.stringify(auditHj));
await evalJs(`window.scrollTo(0,0)`); await sleep(400);
await shots('harga-terisi', HJ_SEL);

// ===== Pajak UMKM: contoh resmi Tuan R, ambang, subjek, plafon =====
await setViewport(1280, 900);
await goto('/tools/pajak-umkm/', PU_SEL);
const puAwal = await evalJs(`(() => { const r=document.querySelector('${PU_SEL}');
  return { title: document.title, h1: document.querySelector('h1').textContent,
    faq: document.querySelectorAll('.faq-item').length,
    contoh: !r.querySelector('[data-pu-contoh]').hidden,
    totalPph: r.querySelector('[data-gj-stat="totalPph"]').dataset.nilai,
    totalOmzet: r.querySelector('[data-gj-stat="totalOmzet"]').dataset.nilai,
    totalKena: r.querySelector('[data-gj-stat="totalKena"]').dataset.nilai,
    baris: r.querySelectorAll('[data-pu-row]').length,
    ambangBaris: [...r.querySelectorAll('[data-pu-row]')].findIndex(x=>x.classList.contains('ambang')),
    ambangNote: r.querySelector('[data-pu-ambang-note]').textContent,
    provenans: r.querySelector('[data-gj-provenans]').textContent,
    sticky: r.querySelector('[data-gj-sticky-teks]').textContent }; })()`);
check('pajak contoh Tuan R: PPh 3,5jt omzet 1,2M kena 700jt ambang Mei FAQ 5',
  puAwal.totalPph === '3500000' && puAwal.totalOmzet === '1200000000' && puAwal.totalKena === '700000000'
  && puAwal.baris === 12 && puAwal.ambangBaris === 4 && puAwal.faq === 5 && puAwal.contoh,
  JSON.stringify(puAwal));
// Subjek perseroan perorangan: tanpa bebas 500jt
await evalJs(`document.querySelector('${PU_SEL} [data-pu-subjek="perseroan-perorangan"]').click()`);
await sleep(700);
const puBadan = await evalJs(`(() => { const r=document.querySelector('${PU_SEL}');
  return { totalPph: r.querySelector('[data-gj-stat="totalPph"]').dataset.nilai,
    note: r.querySelector('[data-pu-subjek-note]').textContent }; })()`);
check('perseroan perorangan: PPh 0,5% x 1,2M = 6jt tanpa bebas',
  puBadan.totalPph === '6000000' && puBadan.note.includes('TANPA fasilitas'), JSON.stringify(puBadan));
// Kembali orang pribadi + isi cepat 500jt/bln -> plafon terlampaui
await evalJs(`(() => { const r=document.querySelector('${PU_SEL}');
  r.querySelector('[data-pu-subjek="orang-pribadi"]').click();
  const s=r.querySelector('[data-pu-rata-slider]'); s.value='200000000';
  s.dispatchEvent(new Event('input',{bubbles:true}));
  r.querySelector('[data-pu-isi-cepat]').click(); })()`);
await sleep(700);
const puPlafon = await evalJs(`(() => { const r=document.querySelector('${PU_SEL}');
  return { totalOmzet: r.querySelector('[data-gj-stat="totalOmzet"]').dataset.nilai,
    plafonTampil: !r.querySelector('[data-pu-plafon]').hidden,
    plafonTeks: r.querySelector('[data-pu-plafon]').textContent,
    plafonBaris: [...r.querySelectorAll('[data-pu-row]')].findIndex(x=>x.classList.contains('plafon')) }; })()`);
check('isi cepat 200jt/bln: omzet 2,4M belum plafon; naikkan manual lewat plafon',
  puPlafon.totalOmzet === '2400000000' && !puPlafon.plafonTampil, JSON.stringify(puPlafon));
await evalJs(`(() => { const r=document.querySelector('${PU_SEL}');
  r.querySelectorAll('[data-pu-omzet]').forEach((el,i)=>{ el.value='500.000.000';
    el.dispatchEvent(new Event('input',{bubbles:true})); }); })()`);
await sleep(700);
const puPlafon2 = await evalJs(`(() => { const r=document.querySelector('${PU_SEL}');
  return { totalOmzet: r.querySelector('[data-gj-stat="totalOmzet"]').dataset.nilai,
    plafonTampil: !r.querySelector('[data-pu-plafon]').hidden,
    plafonTeks: r.querySelector('[data-pu-plafon]').textContent,
    plafonBaris: [...r.querySelectorAll('[data-pu-row]')].findIndex(x=>x.classList.contains('plafon')) }; })()`);
check('omzet 500jt/bln: plafon 4,8M terlampaui Oktober + peringatan Pasal 61',
  puPlafon2.totalOmzet === '6000000000' && puPlafon2.plafonTampil && puPlafon2.plafonBaris === 9
  && puPlafon2.plafonTeks.includes('Pasal 61'), JSON.stringify(puPlafon2));
await sectionShots([
  ['pajak-subjek', '[aria-label="Subjek dan tahun pajak"]'],
  ['pajak-tabel', '[aria-label="Omzet 12 bulan"]'],
  ['pajak-hasil', '[aria-label="Hasil PPh final UMKM"]'],
]);
const auditPu = await auditMobile(PU_SEL);
check('pajak mobile 390: sentuh>=44 primer>=52 overflow 0',
  auditPu.bad.length === 0 && auditPu.overflow <= 0 && auditPu.primerH >= 52, JSON.stringify(auditPu));
await evalJs(`window.scrollTo(0,0)`); await sleep(400);
await shots('pajak-terisi', PU_SEL);

console.log(`\nSmoke GAJ-6: ${results.filter(Boolean).length}/${results.length} lolos; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
