// Smoke CDP Sprint ISL-5: kalkulator-zakat spec §2.2 —
// enam tab, meter nisab hidup (kurang RpX -> hijau), input
// rupiah terformat + slider berpasangan, bruto/bersih,
// stepper jiwa/hari, beras kg/liter + harga edit, label
// manual berubah, hasil besar + rincian, salin/cetak state,
// banner basi jam dimock, 0 console error, 0 request
// eksternal, sentuh >=44/primer >=52, overflow 360/390/768,
// screenshot desktop + mobile terisi ke
// ~/workspace/design-screenshots/ekspansi-fase3-isl5/.
// Clipboard/cetak browser nyata UNVERIFIED headless.
// Sesudah build: node tests/islami-isl5-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase3-isl5');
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
  await evalJs(`document.querySelector('[data-file-tool="kalkulator-zakat"] .zk-tabs')?.scrollIntoView()`); await sleep(500);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('[data-file-tool="kalkulator-zakat"] .zk-tabs')?.scrollIntoView()`); await sleep(500);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}

const ZK = '[data-file-tool="kalkulator-zakat"]';
const teks = (sel) => evalJs(`document.querySelector('${ZK} ${sel}')?.textContent ?? ''`);
const setIn = async (nama, nilai) => {
  await evalJs(`(() => { const el=document.querySelector('${ZK} [data-zk-in="${nama}"]');
    el.value='${nilai}'; el.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  await sleep(280);
};
const klik = async (sel) => { await evalJs(`document.querySelector('${ZK} ${sel}').click()`); await sleep(320); };

await setViewport(390, 844);
await goto('/tools/kalkulator-zakat/', ZK);
const awal = await evalJs(`(() => { const r=document.querySelector('${ZK}');
  return { tab: r.querySelectorAll('[data-zk-tab]').length,
    hasil: r.querySelector('[data-zk-hasil]').textContent,
    sub: r.querySelector('[data-zk-hasil-sub]').textContent,
    salinNonaktif: r.querySelector('[data-zk-salin]').disabled,
    basi: r.querySelector('[data-zk-basi]').hidden,
    disclaimer: r.textContent.includes('bukan fatwa'),
    sk: r.textContent.includes('SK Ketua BAZNAS No. 15 Tahun 2026'),
    overflow: document.documentElement.scrollWidth - innerWidth }; })()`);
check('awal: 6 tab, kosong bukan Rp0, salin nonaktif, banner basi sembunyi, disclaimer+SK',
  awal.tab === 6 && awal.hasil === '—' && awal.salinNonaktif && awal.basi
  && awal.disclaimer && awal.sk, JSON.stringify(awal));
check('overflow awal 390 = 0', awal.overflow <= 0, String(awal.overflow));

await evalJs(`window.__salin=''; Object.defineProperty(navigator,'clipboard',
  {value:{writeText:async(t)=>{window.__salin=t;}},configurable:true});`);

// Di bawah nisab: meter netral + kurang RpX.
await setIn('penghasilan', '5000000');
const bawah = await evalJs(`(() => { const r=document.querySelector('${ZK}');
  return { hasil: r.querySelector('[data-zk-hasil]').textContent,
    status: r.querySelector('[data-zk-meter-status]').textContent,
    lebar: r.querySelector('[data-zk-meter-isi]').style.width,
    lewat: r.querySelector('[data-zk-meter-isi]').classList.contains('is-lewat'),
    terformat: r.querySelector('[data-zk-in="penghasilan"]').value }; })()`);
check('di bawah nisab: kurang Rp2.640.144, meter belum hijau, input terformat',
  bawah.hasil === 'Belum mencapai nisab' && bawah.status.includes('Kurang Rp2.640.144')
  && !bawah.lewat && bawah.terformat === '5.000.000', JSON.stringify(bawah));

// Contoh resmi BAZNAS lewat slider berpasangan.
await evalJs(`(() => { const s=document.querySelector('${ZK} [data-zk-slider="penghasilan"]');
  s.value='10000000'; s.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(350);
const resmi = await evalJs(`(() => { const r=document.querySelector('${ZK}');
  return { hasil: r.querySelector('[data-zk-hasil]').textContent,
    input: r.querySelector('[data-zk-in="penghasilan"]').value,
    lewat: r.querySelector('[data-zk-meter-isi]').classList.contains('is-lewat'),
    status: r.querySelector('[data-zk-meter-status]').textContent }; })()`);
check('slider Rp10jt (contoh resmi): hasil Rp250.000, meter hijau, input sinkron',
  resmi.hasil === 'Rp250.000' && resmi.input === '10.000.000' && resmi.lewat, JSON.stringify(resmi));

// Bruto/bersih: bersih dengan potongan 4jt jatuh di bawah nisab.
await klik('[data-zk-mode="bersih"]');
await setIn('potongan', '4000000');
check('mode bersih: dasar Rp6jt belum nisab + label mode tampil',
  (await teks('[data-zk-hasil]')) === 'Belum mencapai nisab'
  && (await teks('[data-zk-meter-status]')).includes('Kurang Rp1.640.144')
  && (await teks('[data-zk-mode-hint]')).includes('bersih'));
await klik('[data-zk-mode="bruto"]');
check('kembali bruto: Rp250.000 lagi (angka dipertahankan)',
  (await teks('[data-zk-hasil]')) === 'Rp250.000');

// Nisab diedit -> label manualmu.
await setIn('nisabBulan', '8000000');
check('nisab diedit: label nisab manualmu',
  (await teks('[data-zk-label-nisab-bulan]')).includes('manualmu'));
await setIn('nisabBulan', '7640144');
check('nisab dikembalikan: label SK lagi',
  (await teks('[data-zk-label-nisab-bulan]')).includes('SK Ketua BAZNAS'));

// Rincian lipat + salin + cetak state.
await klik('[data-zk-rincian] summary');
const langkah = await teks('[data-zk-langkah]');
check('rincian langkah: dasar, nisab SK, 2,5% x = hasil',
  langkah.includes('Rp10.000.000') && langkah.includes('SK Ketua BAZNAS')
  && langkah.includes('2,5%') && langkah.includes('Rp250.000'), langkah.replace(/\s+/g, ' '));
await klik('[data-zk-salin]');
const salinan = await evalJs(`window.__salin`);
check('salin ringkasan: jenis+dasar+nisab+hasil+sumber+bukan fatwa',
  /Zakat penghasilan/.test(salinan) && /Rp250\.000/.test(salinan)
  && /SK Ketua BAZNAS/.test(salinan) && /bukan fatwa/.test(salinan),
  salinan.replace(/\n/g, ' | '));
await evalJs(`window.__cetak=false; window.print=()=>{window.__cetak=true;};`);
await klik('[data-zk-cetak]');
const cetak = await evalJs(`(() => { const l=document.querySelector('${ZK} [data-zk-cetak-lembar]');
  return { dipanggil: window.__cetak, isi: l.textContent.replace(/\\s+/g,' ') }; })()`);
check('cetak: print dipanggil, lembar berisi hasil+SK+bukan fatwa',
  cetak.dipanggil && cetak.isi.includes('Rp250.000') && cetak.isi.includes('SK Ketua BAZNAS')
  && cetak.isi.includes('bukan fatwa'), cetak.isi.slice(0, 160));

// Tab maal: slider + utang + haul.
await klik('[data-zk-tab="maal"]');
await setIn('totalHarta', '150000000');
await setIn('utangMaal', '10000000');
check('maal: dasar bersih Rp140jt -> Rp3.500.000',
  (await teks('[data-zk-hasil]')) === 'Rp3.500.000', await teks('[data-zk-hasil-sub]'));
await evalJs(`(() => { const c=document.querySelector('${ZK} [data-zk-haul]');
  c.checked=false; c.dispatchEvent(new Event('change',{bubbles:true})); })()`);
await sleep(300);
check('maal belum haul: perkiraan berlabel belum wajib',
  (await teks('[data-zk-hasil-sub]')).includes('haul belum tercapai'));
await evalJs(`(() => { const c=document.querySelector('${ZK} [data-zk-haul]');
  c.checked=true; c.dispatchEvent(new Event('change',{bubbles:true})); })()`);
await sleep(250);

// Tab emas: di bawah lalu melewati 85 gram, harga manual.
await klik('[data-zk-tab="emas"]');
await setIn('gram', '50');
check('emas 50 gram: kurang 35 gram',
  (await teks('[data-zk-meter-status]')).includes('Kurang 35 gram'));
await evalJs(`(() => { const s=document.querySelector('${ZK} [data-zk-slider="gram"]');
  s.value='100'; s.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(350);
check('emas slider 100 gram: Rp2.696.523 + setara 2.5 gram',
  (await teks('[data-zk-hasil]')) === 'Rp2.696.523'
  && (await teks('[data-zk-hasil-sub]')).includes('2.5 gram'), await teks('[data-zk-hasil-sub]'));
await setIn('hargaEmas', '2000000');
check('harga emas diedit: label manualmu + hasil Rp5.000.000',
  (await teks('[data-zk-label-harga-emas]')).includes('manualmu')
  && (await teks('[data-zk-hasil]')) === 'Rp5.000.000');
await setIn('hargaEmas', '1078609');

// Tab perdagangan + nisab tahun sinkron dengan maal.
await klik('[data-zk-tab="perdagangan"]');
await setIn('stok', '120000000');
await setIn('kas', '30000000');
await setIn('utangDagang', '10000000');
check('perdagangan: dasar Rp140jt -> Rp3.500.000',
  (await teks('[data-zk-hasil]')) === 'Rp3.500.000');

// Tab fitrah: stepper jiwa, satuan kg/liter, harga edit.
await klik('[data-zk-tab="fitrah"]');
for (let i = 0; i < 3; i++) await klik('[data-zk-step="jiwaFitrah:1"]');
check('fitrah 4 jiwa uang acuan RI: Rp200.000 = 10 kg/14 liter',
  (await teks('[data-zk-hasil]')) === 'Rp200.000'
  && (await teks('[data-zk-hasil-sub]')).includes('10 kg'));
await klik('[data-zk-satuan="kg"]');
check('fitrah beras kg: harga turunan Rp20.000/kg, total tetap Rp200.000',
  (await teks('[data-zk-hasil]')) === 'Rp200.000'
  && (await evalJs(`document.querySelector('${ZK} [data-zk-in="hargaBeras"]').value`)) === '20.000');
await setIn('hargaBeras', '15000');
check('harga beras diedit: label manualmu + total Rp150.000',
  (await teks('[data-zk-label-harga-beras]')).includes('manualmu')
  && (await teks('[data-zk-hasil]')) === 'Rp150.000');
await klik('[data-zk-satuan="liter"]');
check('fitrah liter: harga preset turunan terpasang lagi',
  (await evalJs(`document.querySelector('${ZK} [data-zk-in="hargaBeras"]').value`)) === '14.286');
await klik('[data-zk-satuan="uang"]');
await setIn('fitrahPerJiwa', '40000');
check('fitrah per jiwa diedit: label manualmu + Rp160.000',
  (await teks('[data-zk-label-fitrah]')).includes('manualmu')
  && (await teks('[data-zk-hasil]')) === 'Rp160.000');
await setIn('fitrahPerJiwa', '50000');

// Tab fidyah: slider hari + stepper jiwa + mud.
await klik('[data-zk-tab="fidyah"]');
await evalJs(`(() => { const s=document.querySelector('${ZK} [data-zk-slider="hari"]');
  s.value='30'; s.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(350);
check('fidyah 30 hari SK14: Rp1.950.000 = 30 mud',
  (await teks('[data-zk-hasil]')) === 'Rp1.950.000'
  && (await teks('[data-zk-hasil-sub]')).includes('30 mud'));
await klik('[data-zk-step="jiwaFidyah:1"]');
check('fidyah 2 jiwa: Rp3.900.000', (await teks('[data-zk-hasil]')) === 'Rp3.900.000');

// Angka relevan dipertahankan antar tab.
await klik('[data-zk-tab="penghasilan"]');
check('kembali tab penghasilan: angka + hasil dipertahankan',
  (await evalJs(`document.querySelector('${ZK} [data-zk-in="penghasilan"]').value`)) === '10.000.000'
  && (await teks('[data-zk-hasil]')) === 'Rp250.000');

// Sentuh: tab/seg/stepper >=44 (tab >=52), primer >=52.
const sentuh = await evalJs(`(() => { const r=document.querySelector('${ZK}');
  const ukur=(sel)=>{const b=r.querySelector(sel).getBoundingClientRect();
    return [Math.round(b.width),Math.round(b.height)];};
  return { tab: ukur('[data-zk-tab="fitrah"]'), seg: ukur('[data-zk-mode="bruto"]'),
    salin: ukur('[data-zk-salin]'), cetak: ukur('[data-zk-cetak]'),
    slider: ukur('[data-zk-slider="penghasilan"]'),
    summary: ukur('[data-zk-rincian] summary') }; })()`);
check('sentuh: tab >=52, seg/slider/summary >=44, primer >=52',
  sentuh.tab[1] >= 52 && sentuh.seg[1] >= 44 && sentuh.slider[1] >= 44
  && sentuh.summary[1] >= 44 && sentuh.salin[1] >= 52 && sentuh.cetak[1] >= 52,
  JSON.stringify(sentuh));
await klik('[data-zk-tab="fitrah"]');
const stepper = await evalJs(`(() => { const b=document.querySelector('${ZK} [data-zk-step="jiwaFitrah:1"]')
  .getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; })()`);
check('stepper jiwa >=52x52', stepper[0] >= 52 && stepper[1] >= 52, JSON.stringify(stepper));

// Overflow lebar lain + reduced motion dihormati (CSS ada).
for (const w of [360, 768]) {
  await setViewport(w, 900);
  const ov = await evalJs(`document.documentElement.scrollWidth - innerWidth`);
  check(`overflow zakat ${w}px = 0`, ov <= 0, `overflow ${ov}`);
}
await setViewport(390, 844);
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await sleep(300);
const rm = await evalJs(`getComputedStyle(document.querySelector('${ZK} .zk-panel')).animationName`);
check('prefers-reduced-motion: animasi panel mati', rm === 'none', rm);
await send('Emulation.setEmulatedMedia', { features: [] });

// Screenshot terisi: penghasilan contoh resmi + fitrah.
await klik('[data-zk-tab="penghasilan"]');
await evalJs(`document.querySelector('${ZK} .zk-tabs').scrollIntoView()`);
await sleep(500);
await shots('kalkulator-zakat-penghasilan');
await evalJs(`document.querySelector('${ZK} .zk-hasil').scrollIntoView()`);
await sleep(500);
writeFileSync(join(SHOTS, 'kalkulator-zakat-meter-mobile.png'),
  Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
await klik('[data-zk-tab="fitrah"]');
await evalJs(`document.querySelector('${ZK} .zk-tabs').scrollIntoView()`);
await sleep(500);
await shots('kalkulator-zakat-fitrah');

// Banner basi: jam dimock melewati validUntil lewat skrip awal dokumen.
const inj = await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `const D=Date; class MockDate extends D { constructor(...a){ super(...(a.length?a:['2027-06-01T12:00:00+07:00'])); } static now(){ return new D('2027-06-01T12:00:00+07:00').getTime(); } } window.Date=MockDate;`,
});
await goto('/tools/kalkulator-zakat/', ZK);
check('banner basi tampil saat jam dimock 2027-06-01',
  await evalJs(`!document.querySelector('${ZK} [data-zk-basi]').hidden`));
await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inj.result.identifier });

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
console.log(`\nISL-5 smoke: ${results.filter(Boolean).length}/${results.length} lulus`);
ws.close(); proc.kill(); server.close();
