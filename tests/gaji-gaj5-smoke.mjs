// Smoke CDP Sprint GAJ-5: kalkulator-pesangon (contoh 10 tahun
// efisiensi cegah rugi, kartu alasan mengubah faktor, resign nol +
// uang pisah, masa pendek UPMK belum berlaku) + kwitansi-umkm
// (struk hidup 80mm, stepper qty, kembalian, format 58/A5, cap
// LUNAS/meterai, nota baru urut naik), sentuh >=44/primer >=52,
// overflow 390px, screenshot desktop + mobile keadaan terisi ke
// ~/workspace/design-screenshots/gaji-5/. Sesudah build:
// node tests/gaji-gaj5-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/gaji-5');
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
const PS_SEL = '[data-file-tool="kalkulator-pesangon"]';
const KW_SEL = '[data-file-tool="kwitansi-umkm"]';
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

// ===== Pesangon: contoh 10 tahun efisiensi mencegah kerugian =====
await setViewport(1280, 900);
await goto('/tools/kalkulator-pesangon/', PS_SEL);
const psAwal = await evalJs(`(() => { const r=document.querySelector('${PS_SEL}');
  const bar=r.querySelector('[data-gj-bar="pesangon"]');
  return { title: document.title, h1: document.querySelector('h1').textContent,
    faq: document.querySelectorAll('.faq-item').length,
    contoh: !r.querySelector('[data-ps-contoh]').hidden,
    bersih: r.querySelector('[data-gj-stat="bersih"]').dataset.nilai,
    barTotal: bar.dataset.total, barJumlah: bar.dataset.jumlahSegmen,
    alasan: r.querySelectorAll('[data-ps-alasan]').length,
    masaTeks: r.querySelector('[data-ps-masa-teks]').textContent,
    pphNote: r.querySelector('[data-ps-pph-note]').textContent,
    sticky: r.querySelector('[data-gj-sticky-teks]').textContent,
    primer: r.querySelector('[data-gj-primer]').textContent,
    provenans: r.querySelector('[data-gj-provenans]').textContent,
    disclaimer: r.textContent.includes('bukan nasihat hukum') && r.textContent.includes('Disnaker'),
    pisahHidden: r.querySelector('[data-ps-pisah-wrap]').hidden }; })()`);
check('pesangon contoh 10thn: kotor 104jt bersih 100,9jt segmen menutup, 23 alasan, FAQ 5',
  psAwal.title.startsWith('Kalkulator Pesangon') && psAwal.h1 === 'Kalkulator Pesangon (PHK)'
  && psAwal.faq === 5 && psAwal.contoh && psAwal.bersih === '100900000'
  && psAwal.barTotal === '104000000' && psAwal.barJumlah === '104000000'
  && psAwal.alasan === 23 && psAwal.masaTeks.includes('9 bulan upah')
  && psAwal.pphNote.includes('PP 68/2009') && psAwal.primer.includes('PDF')
  && psAwal.provenans.includes('PP 35/2021') && psAwal.disclaimer && psAwal.pisahHidden,
  JSON.stringify(psAwal));
await shots('pesangon-contoh', PS_SEL);

// ===== Pesangon: pensiun 1,75x lalu resign nol + uang pisah =====
await evalJs(`document.querySelector('[data-ps-alasan="pensiun"]').click()`);
await sleep(700);
const psPensiun = await evalJs(`(() => { const r=document.querySelector('${PS_SEL}');
  return { bersih: r.querySelector('[data-gj-stat="bersih"]').dataset.nilai,
    barTotal: r.querySelector('[data-gj-bar="pesangon"]').dataset.total,
    note: r.querySelector('[data-ps-alasan-note]').textContent,
    contohHidden: r.querySelector('[data-ps-contoh]').hidden }; })()`);
check('pesangon pensiun: kotor 158jt bersih 146,8jt faktor 1,75 terlihat',
  psPensiun.bersih === '146800000' && psPensiun.barTotal === '158000000'
  && psPensiun.note.includes('1,75') && psPensiun.contohHidden, JSON.stringify(psPensiun));
await shots('pesangon-pensiun', PS_SEL);
await evalJs(`(() => { document.querySelector('[data-ps-alasan="mengundurkan-diri"]').click();
  const p=document.querySelector('[data-gj-input="uangPisah"]');
  p.value='5000000'; p.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(700);
const psResign = await evalJs(`(() => { const r=document.querySelector('${PS_SEL}');
  return { bersih: r.querySelector('[data-gj-stat="bersih"]').dataset.nilai,
    barTotal: r.querySelector('[data-gj-bar="pesangon"]').dataset.total,
    note: r.querySelector('[data-ps-alasan-note]').textContent,
    pisahHidden: r.querySelector('[data-ps-pisah-wrap]').hidden }; })()`);
check('pesangon resign: UP/UPMK nol, hanya uang pisah 5jt tampil jujur',
  psResign.bersih === '5000000' && psResign.barTotal === '5000000'
  && psResign.note.includes('tidak mendapat uang pesangon') && !psResign.pisahHidden,
  JSON.stringify(psResign));
await shots('pesangon-resign', PS_SEL);

// ===== Pesangon: masa 2 tahun UPMK belum berlaku =====
await evalJs(`(() => { document.querySelector('[data-ps-alasan="efisiensi-cegah-rugi"]').click();
  const s=document.querySelector('[data-ps-masa-slider]');
  s.value='24'; s.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(700);
const psPendek = await evalJs(`(() => { const r=document.querySelector('${PS_SEL}');
  return { masaTeks: r.querySelector('[data-ps-masa-teks]').textContent,
    barTotal: r.querySelector('[data-gj-bar="pesangon"]').dataset.total }; })()`);
check('pesangon 2 tahun: UP 3x upah, UPMK belum berlaku berlabel',
  psPendek.masaTeks.includes('UPMK belum berlaku') && psPendek.barTotal === '24000000',
  JSON.stringify(psPendek));
await sectionShots([
  ['pesangon-alasan', '[aria-label="Alasan PHK"]'],
  ['pesangon-hasil', '[aria-label="Hasil estimasi pesangon"]'],
]);
const auditPs = await auditMobile(PS_SEL);
check('pesangon mobile 390: sentuh>=44 primer>=52 overflow 0',
  auditPs.bad.length === 0 && auditPs.overflow <= 0 && auditPs.primerH >= 52, JSON.stringify(auditPs));

// ===== Kwitansi: contoh struk 80mm hidup =====
await setViewport(1280, 900);
await goto('/tools/kwitansi-umkm/', KW_SEL);
const kwAwal = await evalJs(`(() => { const r=document.querySelector('${KW_SEL}');
  const kertas=r.querySelector('[data-kw-preview]');
  return { title: document.title, h1: document.querySelector('h1').textContent,
    faq: document.querySelectorAll('.faq-item').length,
    contoh: !r.querySelector('[data-kw-contoh]').hidden,
    kembalian: r.querySelector('[data-gj-stat="kembalian"]').dataset.nilai,
    items: r.querySelectorAll('.gj-item-row').length,
    format: kertas.className, lebar: Math.round(kertas.getBoundingClientRect().width),
    preview: kertas.textContent,
    sticky: r.querySelector('[data-gj-sticky-teks]').textContent,
    primer: r.querySelector('[data-gj-primer]').textContent,
    peringatan: r.textContent.includes('bukan faktur pajak') }; })()`);
check('kwitansi contoh: total 43rb kembali 7rb, struk 80mm LUNAS+terbilang, FAQ 5',
  kwAwal.title.startsWith('Kwitansi') && kwAwal.h1 === 'Kwitansi & Nota UMKM'
  && kwAwal.faq === 5 && kwAwal.contoh && kwAwal.kembalian === '7000'
  && kwAwal.items === 3 && kwAwal.format.includes('format-80') && kwAwal.lebar <= 320
  && kwAwal.preview.includes('LUNAS') && kwAwal.preview.includes('Empat puluh tiga ribu')
  && kwAwal.preview.includes('bukan faktur pajak')
  && kwAwal.primer === 'Cetak nota' && kwAwal.peringatan, JSON.stringify(kwAwal));
await shots('kwitansi-contoh', KW_SEL);

// ===== Kwitansi: stepper qty + format 58 + meterai + metode QRIS =====
await evalJs(`(() => { const rows=document.querySelectorAll('.gj-item-row');
  rows[0].querySelectorAll('.gj-step-btn')[1].click();
  document.querySelector('[data-kw-format="58"]').click();
  document.querySelector('[data-kw-meterai]').click();
  document.querySelector('[data-kw-metode="QRIS"]').click(); })()`);
await sleep(800);
const kwUbah = await evalJs(`(() => { const r=document.querySelector('${KW_SEL}');
  const kertas=r.querySelector('[data-kw-preview]');
  return { qty: r.querySelector('[data-kw-qty="0"]').textContent,
    kembalian: r.querySelector('[data-gj-stat="kembalian"]').dataset.nilai,
    format: kertas.className, lebar: Math.round(kertas.getBoundingClientRect().width),
    preview: kertas.textContent,
    contohHidden: r.querySelector('[data-kw-contoh]').hidden }; })()`);
check('kwitansi stepper qty 3: total 58rb kurang 8rb jujur, 58mm menyempit, meterai+QRIS label',
  kwUbah.qty === '3' && kwUbah.kembalian === '8000'
  && kwUbah.format.includes('format-58') && kwUbah.lebar <= 232
  && kwUbah.preview.includes('Kurang') && kwUbah.preview.includes('tempel di sini')
  && kwUbah.preview.includes('Bayar (QRIS)') && kwUbah.contohHidden, JSON.stringify(kwUbah));
await shots('kwitansi-58mm', KW_SEL);

// ===== Kwitansi: uang pas + A5 + nota baru urut naik =====
await evalJs(`(() => { document.querySelector('[data-kw-cepat="pas"]').click();
  document.querySelector('[data-kw-format="A5"]').click(); })()`);
await sleep(800);
const kwPas = await evalJs(`(() => { const r=document.querySelector('${KW_SEL}');
  return { kembalian: r.querySelector('[data-gj-stat="kembalian"]').dataset.nilai,
    format: r.querySelector('[data-kw-preview]').className,
    nomor: r.querySelector('[data-kw-nomor-note]').textContent }; })()`);
check('kwitansi uang pas: kembalian 0, format A5',
  kwPas.kembalian === '0' && kwPas.format.includes('format-A5'), JSON.stringify(kwPas));
await evalJs(`document.querySelector('[data-kw-baru]').click()`);
await sleep(700);
const kwBaru = await evalJs(`(() => { const r=document.querySelector('${KW_SEL}');
  return { items: r.querySelectorAll('.gj-item-row').length,
    nomor: r.querySelector('[data-kw-nomor-note]').textContent,
    preview: r.querySelector('[data-kw-preview]').textContent }; })()`);
check('kwitansi nota baru: item kosong, nomor urut naik ke 002',
  kwBaru.items === 1 && kwBaru.nomor.includes('-002') && kwBaru.preview.includes('-002'),
  JSON.stringify(kwBaru));
await sectionShots([
  ['kwitansi-item', '[aria-label="Item belanja"]'],
  ['kwitansi-bayar', '[aria-label="Pembayaran"]'],
]);
const auditKw = await auditMobile(KW_SEL);
check('kwitansi mobile 390: sentuh>=44 primer>=52 overflow 0',
  auditKw.bad.length === 0 && auditKw.overflow <= 0 && auditKw.primerH >= 52, JSON.stringify(auditKw));
await evalJs(`window.scrollTo(0,0)`); await sleep(400);
await shots('kwitansi-terisi', KW_SEL);

console.log(`\nSmoke GAJ-5: ${results.filter(Boolean).length}/${results.length} lolos; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
