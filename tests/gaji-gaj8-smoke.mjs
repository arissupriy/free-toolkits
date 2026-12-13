// Smoke CDP Sprint GAJ-8: pajak-kendaraan + token-listrik +
// patungan (plat digambar, preset, denda, chip token/golongan,
// alat terurut, chip peserta, arisan), sentuh >=44/primer >=52,
// overflow 390px, screenshot desktop + mobile terisi ke
// ~/workspace/design-screenshots/gaji-8/.
// Sesudah build: node tests/gaji-gaj8-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/gaji-8');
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
const PK_SEL = '[data-file-tool="pajak-kendaraan"]';
const TL_SEL = '[data-file-tool="token-listrik"]';
const PT_SEL = '[data-file-tool="patungan"]';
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


// ===== PAJAK KENDARAAN: plat D preset Jabar, progresif, denda =====
await setViewport(1280, 900);
await goto('/tools/pajak-kendaraan/', PK_SEL);
const pkAwal = await evalJs(`(() => { const r=document.querySelector('${PK_SEL}');
  const bar=r.querySelector('[data-gj-bar="pkb"]');
  return { title: document.title, h1: document.querySelector('h1').textContent,
    faq: document.querySelectorAll('.faq-item').length,
    wilayah: r.querySelector('[data-pk-wilayah]').textContent,
    total: r.querySelector('[data-gj-stat="total"]').dataset.nilai,
    pkb: r.querySelector('[data-gj-stat="pkb"]').dataset.nilai,
    barTotal: bar.dataset.total, barJumlah: bar.dataset.jumlahSegmen,
    dendaKolom: r.querySelectorAll('.gj-denda-bar').length,
    provenans: r.querySelector('[data-gj-provenans]').textContent,
    sticky: r.querySelector('[data-gj-sticky-teks]').textContent }; })()`);
check('pk awal plat D Jabar NJKB 20jt: total 406.840 PKB 224rb FAQ 5 batang menutup',
  pkAwal.total === '406840' && pkAwal.pkb === '224000' && pkAwal.faq === 5
  && pkAwal.wilayah.includes('Jawa Barat') && pkAwal.barTotal === pkAwal.barJumlah
  && pkAwal.dendaKolom === 24 && pkAwal.provenans.includes('UU 1/2022'),
  JSON.stringify(pkAwal));
// Kepemilikan ke-2: tarif progresif 1,62%
await evalJs(`document.querySelector('${PK_SEL} [data-pk-milik="2"]').click()`);
await sleep(700);
const pkKe2 = await evalJs(`(() => { const r=document.querySelector('${PK_SEL}');
  return { pkb: r.querySelector('[data-gj-stat="pkb"]').dataset.nilai,
    tarif: r.querySelector('[data-pk-tarif]').value }; })()`);
check('progresif ke-2 Jabar: tarif 1,62% PKB 324rb', pkKe2.pkb === '324000' && pkKe2.tarif === '1,62', JSON.stringify(pkKe2));
// Plat B lintas provinsi: tidak auto-preset, lalu preset DKI manual
await evalJs(`(() => { const r=document.querySelector('${PK_SEL}');
  const kode=r.querySelector('[data-pk-plat-kode]');
  kode.value='B'; kode.dispatchEvent(new Event('input',{bubbles:true}));
  r.querySelector('[data-pk-milik="1"]').click(); })()`);
await sleep(700);
const pkPlatB = await evalJs(`(() => { const r=document.querySelector('${PK_SEL}');
  return { wilayah: r.querySelector('[data-pk-wilayah]').textContent,
    note: r.querySelector('[data-pk-wilayah-note]').textContent,
    tarif: r.querySelector('[data-pk-tarif]').value }; })()`);
check('plat B lintas provinsi berlabel, tarif tidak diganti otomatis',
  pkPlatB.note.includes('lintas provinsi') && pkPlatB.tarif === '1,12', JSON.stringify(pkPlatB));
await evalJs(`document.querySelector('${PK_SEL} [data-pk-preset="dki-jakarta"]').click()`);
await sleep(700);
const pkDki = await evalJs(`(() => { const r=document.querySelector('${PK_SEL}');
  return { pkb: r.querySelector('[data-gj-stat="pkb"]').dataset.nilai,
    total: r.querySelector('[data-gj-stat="total"]').dataset.nilai,
    opsen: r.querySelector('[data-pk-opsen]').value,
    note: r.querySelector('[data-pk-preset-note]').textContent }; })()`);
check('preset DKI: PKB 400rb opsen 0 total 435rb Perda 1/2024',
  pkDki.pkb === '400000' && pkDki.total === '435000' && pkDki.opsen === '0'
  && pkDki.note.includes('Perda Provinsi DKI Jakarta Nomor 1 Tahun 2024'), JSON.stringify(pkDki));
// Telat 3 bulan + pemutihan
await evalJs(`(() => { const r=document.querySelector('${PK_SEL}');
  r.querySelector('[data-pk-preset="jawa-barat"]').click();
  const b=r.querySelector('[data-pk-bulan-telat]');
  b.value='3'; b.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(700);
const pkTelat = await evalJs(`(() => { const r=document.querySelector('${PK_SEL}');
  const bar=r.querySelector('[data-gj-bar="pkb"]');
  return { total: r.querySelector('[data-gj-stat="total"]').dataset.nilai,
    kena: r.querySelectorAll('.gj-denda-bar.kena').length,
    note: r.querySelector('[data-pk-denda-note]').textContent,
    barTotal: bar.dataset.total, barJumlah: bar.dataset.jumlahSegmen }; })()`);
check('telat 3 bulan Jabar: bunga+denda masuk total, linimasa 3 kena, batang menutup',
  pkTelat.kena === 3 && pkTelat.note.includes('Terlambat 90 hari')
  && pkTelat.barTotal === pkTelat.barJumlah && Number(pkTelat.total) > 406840,
  JSON.stringify(pkTelat));
await evalJs(`document.querySelector('${PK_SEL} [data-pk-pemutihan]').click()`);
await sleep(700);
const pkPutih = await evalJs(`(() => { const r=document.querySelector('${PK_SEL}');
  return { total: r.querySelector('[data-gj-stat="total"]').dataset.nilai,
    note: r.querySelector('[data-pk-denda-note]').textContent }; })()`);
check('pemutihan dinyatakan pengguna: total kembali 406.840 berlabel periksa resmi',
  pkPutih.total === '406840' && pkPutih.note.includes('periksa pengumuman resmi'), JSON.stringify(pkPutih));
await evalJs(`(() => { const r=document.querySelector('${PK_SEL}');
  r.querySelector('[data-pk-pemutihan]').click();
  const b=r.querySelector('[data-pk-bulan-telat]');
  b.value='0'; b.dispatchEvent(new Event('input',{bubbles:true}));
  r.querySelector('[data-pk-preset="manual"]').click(); })()`);
await sleep(700);
const pkManual = await evalJs(`(() => { const r=document.querySelector('${PK_SEL}');
  return { kustom: !r.querySelector('[data-pk-kustom]').hidden,
    note: r.querySelector('[data-pk-preset-note]').textContent }; })()`);
check('manual: badge kustom + label bukan tarif nasional',
  pkManual.kustom && pkManual.note.includes('BUKAN tarif nasional'), JSON.stringify(pkManual));
await evalJs(`document.querySelector('${PK_SEL} [data-pk-preset="jawa-barat"]').click()`);
await sleep(500);
await sectionShots([
  ['pk-plat', '[aria-label="Plat nomor dan daerah registrasi"]'],
  ['pk-batang', '[aria-label="NJKB dan rincian pajak tahunan"]'],
  ['pk-denda', '[aria-label="Keterlambatan dan denda"]'],
]);
const auditPk = await auditMobile(PK_SEL);
check('pk mobile 390: sentuh>=44 primer>=52 overflow 0',
  auditPk.bad.length === 0 && auditPk.overflow <= 0 && auditPk.primerH >= 52, JSON.stringify(auditPk));
await evalJs(`window.scrollTo(0,0)`); await sleep(400);
await shots('pk-terisi', PK_SEL);

// ===== TOKEN LISTRIK: chip, golongan, target, alat =====
await setViewport(1280, 900);
await goto('/tools/token-listrik/', TL_SEL);
const tlAwal = await evalJs(`(() => { const r=document.querySelector('${TL_SEL}');
  const bar=r.querySelector('[data-gj-bar="token"]');
  return { h1: document.querySelector('h1').textContent,
    faq: document.querySelectorAll('.faq-item').length,
    kwh: r.querySelector('[data-tl-kwh]').dataset.nilai,
    energi: r.querySelector('[data-gj-stat="energi"]').dataset.nilai,
    potongan: r.querySelector('[data-gj-stat="potongan"]').dataset.nilai,
    barTotal: bar.dataset.total, barJumlah: bar.dataset.jumlahSegmen,
    provenans: r.querySelector('[data-gj-provenans]').textContent,
    basi: !r.querySelector('[data-gj-basi]').hidden }; })()`);
check('tl awal 100rb 1300VA PPJ2,4%: 67,56 kWh energi 97.600 FAQ 5 batang menutup',
  Math.abs(Number(tlAwal.kwh) - 67.56) < 0.01 && tlAwal.energi === '97600'
  && tlAwal.potongan === '2400' && tlAwal.faq === 5
  && tlAwal.barTotal === '100000' && tlAwal.barJumlah === '100000'
  && tlAwal.provenans.includes('Triwulan IV 2026') && tlAwal.basi === false,
  JSON.stringify(tlAwal));
await evalJs(`document.querySelector('${TL_SEL} [data-tl-nominal="50000"]').click()`);
await sleep(700);
const tl50 = await evalJs(`(() => { const r=document.querySelector('${TL_SEL}');
  return { kwh: r.querySelector('[data-tl-kwh]').dataset.nilai,
    energi: r.querySelector('[data-gj-stat="energi"]').dataset.nilai }; })()`);
check('chip 50rb: energi 48.800 kWh 33,78', tl50.energi === '48800' && Math.abs(Number(tl50.kwh) - 33.78) < 0.01, JSON.stringify(tl50));
await evalJs(`(() => { const r=document.querySelector('${TL_SEL}');
  r.querySelector('[data-tl-nominal="100000"]').click();
  r.querySelector('[data-tl-golongan="r1-900-rtm"]').click(); })()`);
await sleep(700);
const tl900 = await evalJs(`(() => { const r=document.querySelector('${TL_SEL}');
  return { kwh: r.querySelector('[data-tl-kwh]').dataset.nilai,
    tarif: r.querySelector('[data-tl-tarif]').value }; })()`);
check('golongan 900 RTM: tarif 1.352 kWh 72,19', tl900.tarif === '1.352' && Math.abs(Number(tl900.kwh) - 72.19) < 0.01, JSON.stringify(tl900));
await evalJs(`document.querySelector('${TL_SEL} [data-tl-golongan="r1-1300"]').click()`);
await sleep(500);
const tlTarget = await evalJs(`(() => { const r=document.querySelector('${TL_SEL}');
  return { minggu: r.querySelector('[data-gj-stat="targetMinggu"]').dataset.nilai,
    bulan: r.querySelector('[data-gj-stat="targetBulan"]').dataset.nilai }; })()`);
check('target 5 kWh/hari: rupiah minggu/bulan terisi masuk akal',
  Number(tlTarget.minggu) > 40000 && Number(tlTarget.bulan) > Number(tlTarget.minggu) * 3,
  JSON.stringify(tlTarget));
await evalJs(`document.querySelector('${TL_SEL} [data-tl-tab="alat"]').click()`);
await sleep(700);
const tlAlat = await evalJs(`(() => { const r=document.querySelector('${TL_SEL}');
  return { bulan: r.querySelector('[data-gj-stat="alatBulan"]').dataset.nilai,
    note: r.querySelector('[data-gj-stat-note="alatHari"]').textContent,
    bars: r.querySelectorAll('.gj-alat-bar').length,
    panelTampil: !r.querySelector('[data-tl-panel="alat"]').hidden }; })()`);
check('alat terurut: AC termahal, 3 batang, total bulan terisi',
  tlAlat.panelTampil && tlAlat.bars === 3 && tlAlat.note.includes('AC 1 PK')
  && Number(tlAlat.bulan) > 0, JSON.stringify(tlAlat));
await sectionShots([
  ['tl-nominal', '[aria-label="Nominal token dan golongan tarif"]'],
  ['tl-kwh', '[aria-label="Hasil kWh token"]'],
  ['tl-alat', '[aria-label="Target pemakaian dan biaya alat"]'],
]);
const auditTl = await auditMobile(TL_SEL);
check('tl mobile 390: sentuh>=44 primer>=52 overflow 0',
  auditTl.bad.length === 0 && auditTl.overflow <= 0 && auditTl.primerH >= 52, JSON.stringify(auditTl));
await evalJs(`window.scrollTo(0,0)`); await sleep(400);
await shots('tl-terisi', TL_SEL);

// ===== PATUNGAN: chip peserta, batang menutup, arisan =====
await setViewport(1280, 900);
await goto('/tools/patungan/', PT_SEL);
const ptAwal = await evalJs(`(() => { const r=document.querySelector('${PT_SEL}');
  const rows=[...r.querySelectorAll('[data-bagian-orang]')];
  return { h1: document.querySelector('h1').textContent,
    faq: document.querySelectorAll('.faq-item').length,
    total: r.querySelector('[data-gj-stat="total"]').dataset.nilai,
    jumlahBagian: rows.reduce((s,x)=>s+Number(x.dataset.total),0),
    bagian: rows.map(x=>x.dataset.total),
    sisa: r.querySelector('[data-pt-sisa-note]').textContent }; })()`);
check('pt awal contoh: total 224.250 bagian 80.500/63.250/80.500 menutup persis FAQ 5',
  ptAwal.total === '224250' && ptAwal.jumlahBagian === 224250 && ptAwal.faq === 5
  && JSON.stringify(ptAwal.bagian) === JSON.stringify(['80500', '63250', '80500']),
  JSON.stringify(ptAwal));
// Matikan chip Budi di item pertama -> bagian berubah, tetap menutup
await evalJs(`(() => { const r=document.querySelector('${PT_SEL}');
  const cards=r.querySelectorAll('.gj-item-card');
  cards[0].querySelectorAll('.gj-peserta-chip')[1].click(); })()`);
await sleep(700);
const ptChip = await evalJs(`(() => { const r=document.querySelector('${PT_SEL}');
  const rows=[...r.querySelectorAll('[data-bagian-orang]')];
  return { total: r.querySelector('[data-gj-stat="total"]').dataset.nilai,
    jumlahBagian: rows.reduce((s,x)=>s+Number(x.dataset.total),0),
    bagian: rows.map(x=>x.dataset.total) }; })()`);
check('chip peserta dimatikan: bagian berubah total tetap menutup persis',
  ptChip.jumlahBagian === Number(ptChip.total) && ptChip.bagian[1] !== '63250',
  JSON.stringify(ptChip));
await evalJs(`document.querySelector('${PT_SEL} [data-pt-bagi-rata]').click()`);
await sleep(700);
const ptRata = await evalJs(`(() => { const r=document.querySelector('${PT_SEL}');
  const rows=[...r.querySelectorAll('[data-bagian-orang]')];
  return { jumlahBagian: rows.reduce((s,x)=>s+Number(x.dataset.total),0),
    total: r.querySelector('[data-gj-stat="total"]').dataset.nilai,
    bagian: rows.map(x=>Number(x.dataset.total)) }; })()`);
check('bagi rata: selisih antar orang <= Rp1, menutup persis',
  ptRata.jumlahBagian === Number(ptRata.total)
  && Math.max(...ptRata.bagian) - Math.min(...ptRata.bagian) <= 1,
  JSON.stringify(ptRata));
await evalJs(`(() => { const r=document.querySelector('${PT_SEL}');
  r.querySelector('[data-pt-bagi-rata]').click();
  r.querySelector('[data-pt-tab="arisan"]').click(); })()`);
await sleep(700);
const ptArisan = await evalJs(`(() => { const r=document.querySelector('${PT_SEL}');
  return { terkumpul: r.querySelector('[data-gj-stat="terkumpul"]').dataset.nilai,
    baris: r.querySelectorAll('[data-pt-arisan-tabel] tr').length,
    panelTampil: !r.querySelector('[data-pt-panel="arisan"]').hidden,
    sticky: r.querySelector('[data-gj-sticky-teks]').textContent }; })()`);
check('arisan: 4 peserta iuran 100rb terkumpul 400rb tabel 4 putaran',
  ptArisan.terkumpul === '400000' && ptArisan.baris === 4 && ptArisan.panelTampil,
  JSON.stringify(ptArisan));
await evalJs(`document.querySelector('${PT_SEL} [data-pt-acak]').click()`);
await sleep(700);
const ptAcak = await evalJs(`(() => { const r=document.querySelector('${PT_SEL}');
  return { baris: r.querySelectorAll('[data-pt-arisan-tabel] tr').length,
    penerima: [...r.querySelectorAll('[data-pt-arisan-tabel] tr')].map(tr=>tr.children[1].textContent).sort() }; })()`);
check('acak urutan: peserta sama, tabel tetap 4 putaran',
  ptAcak.baris === 4 && JSON.stringify(ptAcak.penerima) === JSON.stringify(['Andi', 'Budi', 'Citra', 'Dewi']),
  JSON.stringify(ptAcak));
await evalJs(`document.querySelector('${PT_SEL} [data-pt-tab="patungan"]').click()`);
await sleep(500);
await sectionShots([
  ['pt-orang', '[aria-label="Orang yang patungan"]'],
  ['pt-item', '[aria-label="Item tagihan"]'],
  ['pt-bagian', '[aria-label="Bagian per orang"]'],
]);
const auditPt = await auditMobile(PT_SEL);
check('pt mobile 390: sentuh>=44 primer>=52 overflow 0',
  auditPt.bad.length === 0 && auditPt.overflow <= 0 && auditPt.primerH >= 52, JSON.stringify(auditPt));
await evalJs(`window.scrollTo(0,0)`); await sleep(400);
await shots('pt-terisi', PT_SEL);

console.log(`\nSmoke GAJ-8: ${results.filter(Boolean).length}/${results.length} lolos; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
