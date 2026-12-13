// Smoke CDP Sprint GAJ-7: bphtb-pbb (preset DKI/Bogor, ambang
// NPOPTKP, waris, tab PBB/total, manual berlabel) + simulasi-kpr
// (slider harga/DP terkunci, tebing floating, DSR, banding,
// jadwal menutup nol), sentuh >=44/primer >=52, overflow 390px,
// screenshot desktop + mobile terisi ke
// ~/workspace/design-screenshots/gaji-7/.
// Sesudah build: node tests/gaji-gaj7-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/gaji-7');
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
const BP_SEL = '[data-file-tool="bphtb-pbb"]';
const KPR_SEL = '[data-file-tool="simulasi-kpr"]';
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


// ===== BPHTB/PBB: preset DKI, Bogor, waris, tab, manual =====
await setViewport(1280, 900);
await goto('/tools/bphtb-pbb/', BP_SEL);
const bpAwal = await evalJs(`(() => { const r=document.querySelector('${BP_SEL}');
  return { title: document.title, h1: document.querySelector('h1').textContent,
    faq: document.querySelectorAll('.faq-item').length,
    bphtb: r.querySelector('[data-gj-stat="bphtb"]').dataset.nilai,
    dasar: r.querySelector('[data-gj-stat="dasar"]').dataset.nilai,
    presetNote: r.querySelector('[data-bp-preset-note]').textContent,
    ambangNote: r.querySelector('[data-bp-ambang-note]').textContent,
    provenans: r.querySelector('[data-gj-provenans]').textContent,
    sticky: r.querySelector('[data-gj-sticky-teks]').textContent }; })()`);
check('bphtb awal DKI Rp1M: BPHTB 37,5jt FAQ 5 preset Perda 1/2024',
  bpAwal.bphtb === '37500000' && bpAwal.dasar === '1000000000' && bpAwal.faq === 5
  && bpAwal.presetNote.includes('Perda Provinsi DKI Jakarta Nomor 1 Tahun 2024')
  && bpAwal.provenans.includes('UU 1/2022'), JSON.stringify(bpAwal));
await evalJs(`document.querySelector('${BP_SEL} [data-bp-preset="kota-bogor"]').click()`);
await sleep(700);
const bpBogor = await evalJs(`(() => { const r=document.querySelector('${BP_SEL}');
  return { bphtb: r.querySelector('[data-gj-stat="bphtb"]').dataset.nilai,
    note: r.querySelector('[data-bp-preset-note]').textContent }; })()`);
check('preset Bogor: BPHTB 46jt NPOPTKP 80jt Perda 11/2023',
  bpBogor.bphtb === '46000000' && bpBogor.note.includes('Perda Kota Bogor Nomor 11 Tahun 2023'), JSON.stringify(bpBogor));
await evalJs(`(() => { const r=document.querySelector('${BP_SEL}');
  r.querySelector('[data-bp-preset="dki-jakarta"]').click();
  r.querySelector('[data-bp-jenis="waris-hibah-wasiat"]').click(); })()`);
await sleep(700);
const bpWaris = await evalJs(`(() => { const r=document.querySelector('${BP_SEL}');
  return { bphtb: r.querySelector('[data-gj-stat="bphtb"]').dataset.nilai,
    ambang: r.querySelector('[data-bp-ambang-note]').textContent }; })()`);
check('waris DKI Rp1M: BPHTB 0 di dalam NPOPTKP waris 1M',
  bpWaris.bphtb === '0' && bpWaris.ambang.includes('BPHTB Rp0'), JSON.stringify(bpWaris));
await evalJs(`(() => { const r=document.querySelector('${BP_SEL}');
  r.querySelector('[data-bp-jenis="hak-pertama"]').click();
  r.querySelector('[data-bp-tab="pbb"]').click(); })()`);
await sleep(700);
const bpPbb = await evalJs(`(() => { const r=document.querySelector('${BP_SEL}');
  const bar=r.querySelector('[data-gj-bar="pbb"]');
  return { pbb: r.querySelector('[data-gj-stat="pbb"]').dataset.nilai,
    njop: r.querySelector('[data-gj-stat="njopTotal"]').dataset.nilai,
    barTotal: bar.dataset.total, barJumlah: bar.dataset.jumlahSegmen,
    panelTampil: !r.querySelector('[data-bp-panel="pbb"]').hidden }; })()`);
check('tab PBB DKI: NJOP 870jt PBB 4,05jt batang menutup',
  bpPbb.pbb === '4050000' && bpPbb.njop === '870000000' && bpPbb.panelTampil
  && bpPbb.barTotal === '870000000' && bpPbb.barJumlah === '870000000', JSON.stringify(bpPbb));
await evalJs(`document.querySelector('${BP_SEL} [data-bp-tab="total"]').click()`);
await sleep(700);
const bpTotal = await evalJs(`(() => { const r=document.querySelector('${BP_SEL}');
  const bar=r.querySelector('[data-gj-bar="total"]');
  return { total: r.querySelector('[data-gj-stat="totalDana"]').dataset.nilai,
    luar: r.querySelector('[data-gj-stat="biayaLuar"]').dataset.nilai,
    barTotal: bar.dataset.total, barJumlah: bar.dataset.jumlahSegmen }; })()`);
check('tab total: 1M+37,5jt+10jt notaris+5jt lain = 1.052,5jt batang menutup',
  bpTotal.total === '1052500000' && bpTotal.luar === '52500000'
  && bpTotal.barTotal === bpTotal.barJumlah, JSON.stringify(bpTotal));
await evalJs(`(() => { const r=document.querySelector('${BP_SEL}');
  r.querySelector('[data-bp-tab="bphtb"]').click();
  r.querySelector('[data-bp-preset="manual"]').click(); })()`);
await sleep(700);
const bpManual = await evalJs(`(() => { const r=document.querySelector('${BP_SEL}');
  return { bphtb: r.querySelector('[data-gj-stat="bphtb"]').dataset.nilai,
    kustom: !r.querySelector('[data-bp-kustom]').hidden,
    note: r.querySelector('[data-bp-preset-note]').textContent }; })()`);
check('manual: badge kustom + label bukan tarif nasional, BPHTB lantai UU 46jt',
  bpManual.bphtb === '46000000' && bpManual.kustom && bpManual.note.includes('BUKAN tarif nasional'),
  JSON.stringify(bpManual));
await sectionShots([
  ['bphtb-daerah', '[aria-label="Daerah dan jenis perolehan"]'],
  ['bphtb-harga', '[aria-label="Harga dan BPHTB"]'],
]);
const auditBp = await auditMobile(BP_SEL);
check('bphtb mobile 390: sentuh>=44 primer>=52 overflow 0',
  auditBp.bad.length === 0 && auditBp.overflow <= 0 && auditBp.primerH >= 52, JSON.stringify(auditBp));
await evalJs(`window.scrollTo(0,0)`); await sleep(400);
await shots('bphtb-terisi', BP_SEL);

// ===== KPR: cicilan, tebing, DSR, banding, jadwal =====
await setViewport(1280, 900);
await goto('/tools/simulasi-kpr/', KPR_SEL);
const kprAwal = await evalJs(`(() => { const r=document.querySelector('${KPR_SEL}');
  return { title: document.title, h1: document.querySelector('h1').textContent,
    faq: document.querySelectorAll('.faq-item').length,
    fixed: r.querySelector('[data-gj-stat="cicilanFixed"]').dataset.nilai,
    floating: r.querySelector('[data-gj-stat="cicilanFloating"]').dataset.nilai,
    plafon: r.querySelector('[data-gj-stat="plafon"]').dataset.nilai,
    bunga: r.querySelector('[data-gj-stat="totalBunga"]').dataset.nilai,
    dsr: r.querySelector('[data-gj-stat="dsr"]').textContent,
    tahun: r.querySelectorAll('.gj-tahun-row').length,
    kurva: r.querySelector('[data-kpr-kurva]').innerHTML.includes('floating ·'),
    ltv: r.querySelector('[data-kpr-ltv-note]').textContent,
    sticky: r.querySelector('[data-gj-sticky-teks]').textContent }; })()`);
check('kpr awal 800jt DP20%: fixed 4.585.159 floating 6.355.047 DSR 31,8% FAQ 5',
  kprAwal.fixed === '4585159' && kprAwal.floating === '6355047' && kprAwal.plafon === '640000000'
  && kprAwal.bunga === '821495541' && kprAwal.dsr.includes('31,8') && kprAwal.faq === 5
  && kprAwal.tahun === 20 && kprAwal.kurva && kprAwal.ltv.includes('PADG 30/2025'),
  JSON.stringify(kprAwal));
// Geser DP ke 0%: plafon = harga penuh, cicilan naik
await evalJs(`(() => { const s=document.querySelector('${KPR_SEL} [data-kpr-dp-slider]');
  s.value='0'; s.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(700);
const kprDp0 = await evalJs(`(() => { const r=document.querySelector('${KPR_SEL}');
  return { plafon: r.querySelector('[data-gj-stat="plafon"]').dataset.nilai,
    dpRp: r.querySelector('[data-gj-input="dpRp"]').value,
    fixed: r.querySelector('[data-gj-stat="cicilanFixed"]').dataset.nilai }; })()`);
check('DP 0%: plafon 800jt penuh, rupiah DP terkunci 0, cicilan naik',
  kprDp0.plafon === '800000000' && kprDp0.dpRp === '0' && Number(kprDp0.fixed) > 4585159,
  JSON.stringify(kprDp0));
await evalJs(`(() => { const s=document.querySelector('${KPR_SEL} [data-kpr-dp-slider]');
  s.value='20'; s.dispatchEvent(new Event('input',{bubbles:true}));
  document.querySelector('${KPR_SEL} [data-kpr-jadwal-toggle]').click(); })()`);
await sleep(900);
const kprJadwal = await evalJs(`(() => { const r=document.querySelector('${KPR_SEL}');
  const rows=r.querySelectorAll('[data-kpr-jadwal] tbody tr');
  return { baris: rows.length, terakhir: rows[rows.length-1].textContent,
    tebing: r.querySelector('[data-kpr-jadwal] tr.tebing')?.textContent ?? '',
    banding: r.querySelector('[data-kpr-banding-note]').textContent,
    danaAwal: r.querySelector('[data-gj-stat="danaAwal"]').dataset.nilai }; })()`);
check('jadwal 240 baris menutup Rp0, tebing bulan 37, banding B hemat, dana awal',
  kprJadwal.baris === 240 && /Rp\s0$/.test(kprJadwal.terakhir.trim())
  && kprJadwal.tebing.includes('37') && kprJadwal.banding.includes('lebih hemat')
  && kprJadwal.danaAwal === '214000000', JSON.stringify(kprJadwal));
await sectionShots([
  ['kpr-harga', '[aria-label="Harga, DP, dan tenor"]'],
  ['kpr-kurva', '[aria-label="Cicilan dan kurva saldo"]'],
  ['kpr-dsr', '[aria-label="DSR dan biaya awal"]'],
]);
const auditKpr = await auditMobile(KPR_SEL);
check('kpr mobile 390: sentuh>=44 primer>=52 overflow 0',
  auditKpr.bad.length === 0 && auditKpr.overflow <= 0 && auditKpr.primerH >= 52, JSON.stringify(auditKpr));
await evalJs(`window.scrollTo(0,0)`); await sleep(400);
await shots('kpr-terisi', KPR_SEL);

console.log(`\nSmoke GAJ-7: ${results.filter(Boolean).length}/${results.length} lolos; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
