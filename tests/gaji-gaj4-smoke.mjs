// Smoke CDP Sprint GAJ-4: kalkulator-thr (contoh proporsional 8/12,
// linimasa, <1 bulan jujur, penuh, tenggat H-7, salin rincian) +
// kalkulator-lembur (papan jam stepper, blok pengali, pola 5/6,
// batas jam kuning, pengali kustom, salin), sentuh >=44/primer >=52,
// overflow 390px, screenshot desktop + mobile keadaan terisi ke
// ~/workspace/design-screenshots/gaji-4/. Sesudah build:
// node tests/gaji-gaj4-smoke.mjs
// node tests/gaji-gaj3-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/gaji-4');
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
const THR_SEL = '[data-file-tool="kalkulator-thr"]';
const LEM_SEL = '[data-file-tool="kalkulator-lembur"]';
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

// ===== THR: contoh proporsional 8/12 hidup =====
await setViewport(1280, 900);
await goto('/tools/kalkulator-thr/', THR_SEL);
const thrAwal = await evalJs(`(() => { const r=document.querySelector('${THR_SEL}');
  const bar=r.querySelector('[data-gj-bar="thr"]');
  return { title: document.title, h1: document.querySelector('h1').textContent,
    faq: document.querySelectorAll('.faq-item').length,
    contoh: !r.querySelector('[data-thr-contoh]').hidden,
    badge: r.querySelector('[data-thr-status-badge]').textContent,
    bersih: r.querySelector('[data-gj-stat="thrBersih"]').dataset.nilai,
    barTotal: bar.dataset.total, barJumlah: bar.dataset.jumlahSegmen,
    tenggat: r.querySelector('[data-thr-tenggat-tanggal]').textContent,
    saran: r.querySelector('[data-thr-saran-note]').textContent,
    sticky: r.querySelector('[data-gj-sticky-teks]').textContent,
    primer: r.querySelector('[data-gj-primer]').textContent,
    provenans: r.querySelector('[data-gj-provenans]').textContent,
    penanda1: r.querySelector('[data-thr-penanda="1"]').classList.contains('menyala'),
    penanda12: r.querySelector('[data-thr-penanda="12"]').classList.contains('menyala'),
    isiRasio: r.querySelector('[data-thr-isi]').getBoundingClientRect().width / r.querySelector('.gj-linimasa-track').getBoundingClientRect().width }; })()`);
check('THR contoh 8/12: kotor 4jt, segmen menutup, H-7 3 Mar 2027, FAQ 5',
  thrAwal.title.startsWith('Kalkulator THR') && thrAwal.h1 === 'Kalkulator THR (Tunjangan Hari Raya)'
  && thrAwal.faq === 5 && thrAwal.contoh && thrAwal.badge.includes('8/12')
  && thrAwal.barTotal === '4000000' && thrAwal.barJumlah === '4000000'
  && Number(thrAwal.bersih) > 0 && Number(thrAwal.bersih) <= 4000000
  && thrAwal.tenggat.includes('3 Maret 2027') && thrAwal.saran.includes('SKB')
  && thrAwal.primer === 'Salin rincian THR' && thrAwal.provenans.includes('Permenaker 6/2016')
  && thrAwal.penanda1 && !thrAwal.penanda12 && Math.abs(thrAwal.isiRasio - 8/18) < 0.03, JSON.stringify(thrAwal));
await shots('thr-contoh', THR_SEL);

// ===== THR: masa <1 jujur, lalu penuh, chip Natal =====
await evalJs(`(() => { const s=document.querySelector('[data-thr-masa-slider]');
  s.value='0.5'; s.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(600);
const thrBelum = await evalJs(`(() => { const r=document.querySelector('${THR_SEL}');
  return { badge: r.querySelector('[data-thr-status-badge]').textContent,
    teks: r.querySelector('[data-thr-status-teks]').textContent,
    sticky: r.querySelector('[data-gj-sticky-teks]').textContent,
    contohHidden: r.querySelector('[data-thr-contoh]').hidden }; })()`);
check('THR <1 bulan: keadaan jujur belum berhak, contoh hilang',
  thrBelum.badge === 'Belum berhak' && thrBelum.teks.includes('Pasal 2')
  && thrBelum.sticky.includes('Belum berhak') && thrBelum.contohHidden, JSON.stringify(thrBelum));
await shots('thr-belum-berhak', THR_SEL);
await evalJs(`(() => { document.querySelector('[data-thr-hari="Natal"]').click();
  const s=document.querySelector('[data-thr-masa-slider]');
  s.value='14'; s.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(700);
const thrPenuh = await evalJs(`(() => { const r=document.querySelector('${THR_SEL}');
  return { badge: r.querySelector('[data-thr-status-badge]').textContent,
    barTotal: r.querySelector('[data-gj-bar="thr"]').dataset.total,
    raya: r.querySelector('[data-thr-raya]').value,
    penanda12: r.querySelector('[data-thr-penanda="12"]').classList.contains('menyala'),
    isiRasio: r.querySelector('[data-thr-isi]').getBoundingClientRect().width / r.querySelector('.gj-linimasa-track').getBoundingClientRect().width }; })()`);
check('THR penuh 14 bulan + chip Natal saran SKB 25 Des',
  thrPenuh.badge.includes('Penuh') && thrPenuh.barTotal === '6000000'
  && thrPenuh.raya.endsWith('-12-25') && thrPenuh.penanda12, JSON.stringify(thrPenuh));
await shots('thr-penuh', THR_SEL);
for (const [name, sel] of [
  ['thr-hasil', '[aria-label="Hasil THR"]'],
  ['thr-masa', '[aria-label="Masa kerja dan hari raya"]'],
]) {
  await setViewport(390, 844);
  await evalJs(`document.querySelector('${sel}').scrollIntoView()`); await sleep(600);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('${sel}').scrollIntoView()`); await sleep(600);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
}
await setViewport(390, 844);
const auditThr = await evalJs(`(() => { const root=document.querySelector('${THR_SEL}'); const bad=[];
  root.querySelectorAll('button,select,input,textarea').forEach(el=>{
    if(el.type==='hidden')return;
    const r=el.getBoundingClientRect(); if(!r.width&&!r.height)return;
    if(getComputedStyle(el).visibility==='hidden')return;
    if(el.closest('[hidden]'))return;
    if(r.height<43.5)bad.push((el.className||el.tagName)+'['+el.textContent.trim().slice(0,18)+'] '+Math.round(r.width)+'x'+Math.round(r.height));});
  return {bad, overflow:document.documentElement.scrollWidth-390,
    primerH: Math.round(root.querySelector('[data-gj-primer]').getBoundingClientRect().height)}; })()`);
check('THR mobile 390: sentuh>=44 primer>=52 overflow 0',
  auditThr.bad.length === 0 && auditThr.overflow <= 0 && auditThr.primerH >= 52, JSON.stringify(auditThr));

// ===== Lembur: contoh papan jam hidup =====
await setViewport(1280, 900);
await goto('/tools/kalkulator-lembur/', LEM_SEL);
const lemAwal = await evalJs(`(() => { const r=document.querySelector('${LEM_SEL}');
  return { title: document.title, h1: document.querySelector('h1').textContent,
    faq: document.querySelectorAll('.faq-item').length,
    contoh: !r.querySelector('[data-lembur-contoh]').hidden,
    sejam: r.querySelector('[data-gj-stat="upahSejam"]').dataset.nilai,
    total: r.querySelector('[data-gj-stat="totalLembur"]').dataset.nilai,
    bloks: r.querySelectorAll('.gj-jam-blok').length,
    baris: r.querySelectorAll('.gj-hari-row').length,
    batasHidden: r.querySelector('[data-lembur-batas]').hidden,
    sticky: r.querySelector('[data-gj-sticky-teks]').textContent,
    primer: r.querySelector('[data-gj-primer]').textContent,
    provenans: r.querySelector('[data-gj-provenans]').textContent }; })()`);
check('lembur contoh: sejam 34.682, 16 blok jam, total menutup, FAQ 5',
  lemAwal.title.startsWith('Kalkulator Lembur') && lemAwal.h1 === 'Kalkulator Lembur'
  && lemAwal.faq === 5 && lemAwal.contoh && lemAwal.sejam === '34682'
  && lemAwal.bloks === 16 && lemAwal.baris === 7 && lemAwal.batasHidden
  && Number(lemAwal.total) > 0 && lemAwal.primer === 'Salin rincian lembur'
  && lemAwal.provenans.includes('PP 35/2021'), JSON.stringify(lemAwal));
await shots('lembur-contoh', LEM_SEL);

// ===== Lembur: stepper + pola 6 + batas kuning =====
await evalJs(`(() => { for(let i=0;i<3;i++) document.querySelector('[data-lembur-step="0:1"]').click();
  document.querySelector('[data-lembur-pola="6"]').click(); })()`);
await sleep(700);
const lemBatas = await evalJs(`(() => { const r=document.querySelector('${LEM_SEL}');
  return { batasHidden: r.querySelector('[data-lembur-batas]').hidden,
    batas: r.querySelector('[data-lembur-batas]').textContent,
    seninJam: r.querySelectorAll('.gj-hari-row')[0].querySelector('.gj-step-nilai').textContent,
    contohHidden: r.querySelector('[data-lembur-contoh]').hidden }; })()`);
check('lembur Senin 5 jam pola 6: peringatan batas Pasal 26 tampil, hitungan jalan',
  !lemBatas.batasHidden && lemBatas.batas.includes('Pasal 26')
  && lemBatas.seninJam === '5 jam' && lemBatas.contohHidden, JSON.stringify(lemBatas));
await shots('lembur-batas', LEM_SEL);
await evalJs(`(() => { document.querySelector('[data-lembur-jenis="5"]').click();
  const k=document.querySelector('[data-lembur-kustom="kali4"]');
  k.value='5'; k.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(700);
const lemKustom = await evalJs(`(() => { const r=document.querySelector('${LEM_SEL}');
  return { jenisSabtu: r.querySelector('[data-lembur-jenis="5"]').textContent,
    badgeKustom: !r.querySelector('[data-lembur-badge-kustom]').hidden,
    total: r.querySelector('[data-gj-stat="totalLembur"]').dataset.nilai }; })()`);
check('lembur jenis terpendek pola 6 + pengali kustom ber-badge',
  lemKustom.jenisSabtu.includes('terpendek') && lemKustom.badgeKustom
  && Number(lemKustom.total) > 0, JSON.stringify(lemKustom));
await shots('lembur-kustom', LEM_SEL);
for (const [name, sel] of [
  ['lembur-papan', '[aria-label="Papan jam lembur seminggu"]'],
  ['lembur-hasil', '[aria-label="Hasil lembur"]'],
]) {
  await setViewport(390, 844);
  await evalJs(`document.querySelector('${sel}').scrollIntoView()`); await sleep(600);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('${sel}').scrollIntoView()`); await sleep(600);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
}
await setViewport(390, 844);
const auditLem = await evalJs(`(() => { const root=document.querySelector('${LEM_SEL}'); const bad=[];
  root.querySelectorAll('button,select,input,textarea').forEach(el=>{
    if(el.type==='hidden')return;
    const r=el.getBoundingClientRect(); if(!r.width&&!r.height)return;
    if(getComputedStyle(el).visibility==='hidden')return;
    if(el.closest('[hidden]'))return;
    if(r.height<43.5)bad.push((el.className||el.tagName)+'['+el.textContent.trim().slice(0,18)+'] '+Math.round(r.width)+'x'+Math.round(r.height));});
  return {bad, overflow:document.documentElement.scrollWidth-390,
    primerH: Math.round(root.querySelector('[data-gj-primer]').getBoundingClientRect().height)}; })()`);
check('lembur mobile 390: sentuh>=44 primer>=52 overflow 0',
  auditLem.bad.length === 0 && auditLem.overflow <= 0 && auditLem.primerH >= 52, JSON.stringify(auditLem));
await evalJs(`window.scrollTo(0,0)`); await sleep(400);
await shots('lembur-terisi', LEM_SEL);

console.log(`\nSmoke GAJ-4: ${results.filter(Boolean).length}/${results.length} lolos; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
