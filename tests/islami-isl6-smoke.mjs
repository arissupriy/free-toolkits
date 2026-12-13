// Smoke CDP Sprint ISL-6: waris-faraid spec §2.3 delta D-7 —
// pohon keluarga terisi, contoh satu ketuk ('aul), hijab
// beralasan, radd, sisa eksplisit istri tunggal, penolakan
// kakek+saudara berpanel dua pendapat, suami+istri dicegah,
// wasiat >1/3 diperingatkan, ketuk segmen/kartu penjelasan,
// salin/cetak state, 0 console error, 0 request eksternal,
// sentuh >=44/primer >=52, overflow 360/390/768, reduced
// motion, screenshot desktop + mobile 390 pohon terisi ke
// ~/workspace/design-screenshots/ekspansi-fase3-isl6/.
// Clipboard/cetak browser nyata UNVERIFIED headless.
// Sesudah build: node tests/islami-isl6-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase3-isl6');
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
  await evalJs(`document.querySelector('[data-file-tool="waris-faraid"] .wf-pohon')?.scrollIntoView()`); await sleep(700); await evalJs(`window.scrollBy(0,-150)`); await sleep(400);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('[data-file-tool="waris-faraid"] .wf-pohon')?.scrollIntoView()`); await sleep(700); await evalJs(`window.scrollBy(0,-150)`); await sleep(400);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}


const WF = '[data-file-tool="waris-faraid"]';
const teks = (sel) => evalJs(`document.querySelector('${WF} ${sel}')?.textContent ?? ''`);
const setIn = async (nama, nilai) => {
  await evalJs(`(() => { const el=document.querySelector('${WF} [data-wf-in="${nama}"]');
    el.value='${nilai}'; el.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  await sleep(280);
};
const klik = async (sel) => { await evalJs(`document.querySelector('${WF} ${sel}').click()`); await sleep(340); };
const step = async (kunci, n) => {
  for (let i = 0; i < Math.abs(n); i++) await klik(`[data-wf-step="${kunci}:${n > 0 ? 1 : -1}"]`);
};

await setViewport(390, 844);
await goto('/tools/waris-faraid/', WF);
const awal = await evalJs(`(() => { const r=document.querySelector('${WF}');
  return { kosong: !r.querySelector('[data-wf-kosong]').hidden,
    kartu: r.querySelectorAll('.wf-kartu').length,
    salinNonaktif: r.querySelector('[data-wf-salin]').disabled,
    disclaimer: r.textContent.includes('bukan putusan hukum'),
    batas: r.textContent.includes('dzawil arham'),
    overflow: document.documentElement.scrollWidth - innerWidth }; })()`);
check('awal: pohon kosong berpetunjuk, salin nonaktif, disclaimer+batas v1',
  awal.kosong && awal.kartu === 0 && awal.salinNonaktif && awal.disclaimer && awal.batas,
  JSON.stringify(awal));
check('overflow awal 390 = 0', awal.overflow <= 0, String(awal.overflow));

await evalJs(`window.__salin=''; Object.defineProperty(navigator,'clipboard',
  {value:{writeText:async(t)=>{window.__salin=t;}},configurable:true});
  window.__cetak=false; window.print=()=>{window.__cetak=true;};`);

// Contoh satu ketuk 'aul: pohon terisi + batang + bukti 100%.
await klik('[data-wf-contoh="aul"]');
const aul = await evalJs(`(() => { const r=document.querySelector('${WF}');
  return { kartu: r.querySelectorAll('.wf-kartu').length,
    segmen: r.querySelectorAll('.wf-segmen').length,
    hasil: r.querySelector('[data-wf-hasil-grid]').textContent.replace(/\\s+/g,' '),
    catatan: r.querySelector('[data-wf-catatan]').textContent,
    bukti: r.querySelector('[data-wf-bukti]').textContent,
    bersih: r.querySelector('[data-wf-bersih]').textContent }; })()`);
check("contoh 'aul: 4 kartu pohon, 4 segmen, suami 1/5 anak P 4/15, bukti 100%",
  aul.kartu === 4 && aul.segmen === 4 && aul.hasil.includes('1/5')
  && aul.hasil.includes('8/15') && aul.catatan.includes("'Aul")
  && aul.bukti.includes('tepat 1') && aul.bersih.includes('Rp240.000.000'),
  JSON.stringify(aul).slice(0, 400));

// Ketuk segmen -> panel penjelasan.
await klik('.wf-segmen[data-wf-pilih="suami"]');
check('ketuk segmen suami: panel penjelasan fardhu + aul',
  (await teks('[data-wf-jelas]')).includes('Suami')
  && (await teks('[data-wf-jelas]')).includes("'aul"),
  await teks('[data-wf-jelas]'));

// Hijab: tambah saudara kandung laki-laki, terhalang? Pada
// susunan aul tidak ada anak L/ayah? Ada ayah -> terhalang ayah.
await step('saudaraKandungL', 1);
const hijab = await evalJs(`(() => { const r=document.querySelector('${WF}');
  const k=r.querySelector('.wf-kartu[data-wf-pilih="saudaraKandungL"]');
  return { kelas: k?.className ?? '', teks: k?.textContent.replace(/\\s+/g,' ') ?? '' }; })()`);
check('hijab: kartu saudara redup terhalang ayah beralasan',
  hijab.kelas.includes('is-terhalang') && hijab.teks.includes('Terhalang oleh ayah'),
  JSON.stringify(hijab));
await step('saudaraKandungL', -1);

// Suami+istri dicegah berpenjelasan.
const pasangan = await evalJs(`(() => { const r=document.querySelector('${WF}');
  return { istriNonaktif: r.querySelector('[data-wf-step="istri:1"]').disabled,
    note: r.querySelector('[data-wf-pasangan-note]').textContent }; })()`);
check('suami ada: tambah istri nonaktif + penjelasan mustahil',
  pasangan.istriNonaktif && pasangan.note.includes('tidak keduanya'),
  JSON.stringify(pasangan));

// Wasiat >1/3 diperingatkan, bersih jujur.
await setIn('wasiat', '100000000');
check('wasiat Rp100jt > 1/3: peringatan persetujuan + bersih Rp140jt',
  (await teks('[data-wf-peringatan]')).includes('melebihi sepertiga')
  && (await teks('[data-wf-bersih]')).includes('Rp140.000.000'),
  await teks('[data-wf-peringatan]'));
await setIn('wasiat', '');

// Salin + cetak state.
await klik('[data-wf-salin]');
const salinan = await evalJs(`window.__salin`);
check('salin ringkasan: pecahan+rupiah+bukan putusan+Pengadilan Agama',
  /1\/5/.test(salinan) && /Rp240\.000\.000/.test(salinan)
  && /bukan putusan hukum/.test(salinan) && /Pengadilan Agama/.test(salinan),
  salinan.replace(/\n/g, ' | ').slice(0, 300));
await klik('[data-wf-cetak]');
const cetak = await evalJs(`(() => { const l=document.querySelector('${WF} [data-wf-cetak-lembar]');
  return { dipanggil: window.__cetak, isi: l.textContent.replace(/\\s+/g,' ') }; })()`);
check('cetak: print dipanggil, lembar tabel pecahan+dasar+bukan putusan',
  cetak.dipanggil && cetak.isi.includes('1/5') && cetak.isi.includes('bukan putusan hukum'),
  cetak.isi.slice(0, 200));

// Screenshot pohon terisi 'aul (desktop + mobile 390).
await evalJs(`document.querySelector('${WF} .wf-pohon').scrollIntoView()`); await sleep(600); await evalJs(`window.scrollBy(0,-150)`);
await sleep(500);
await shots('waris-faraid-aul');
await evalJs(`document.querySelector('${WF} .wf-hasil').scrollIntoView()`);
await sleep(500);
writeFileSync(join(SHOTS, 'waris-faraid-batang-mobile.png'),
  Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));

// Radd contoh.
await klik('[data-wf-contoh="radd"]');
check('contoh radd ibu+anak P: 1/4 + 3/4 + catatan radd',
  (await teks('[data-wf-hasil-grid]')).includes('3/4')
  && (await teks('[data-wf-catatan]')).includes('Radd'),
  await teks('[data-wf-catatan]'));

// Sisa eksplisit istri tunggal.
await klik('[data-wf-reset]');
await step('istri', 1);
check('istri tunggal: 1/4 + sisa 3/4 baitul mal/musyawarah eksplisit',
  (await teks('[data-wf-hasil-grid]')).includes('3/4')
  && (await teks('[data-wf-hasil-grid]')).includes('baitul mal'),
  (await teks('[data-wf-hasil-grid]')).replace(/\s+/g, ' ').slice(0, 240));

// Penolakan kakek+saudara berpanel dua pendapat, tanpa angka.
await klik('[data-wf-reset]');
await step('kakek', 1);
await step('saudaraKandungL', 1);
const tolak = await evalJs(`(() => { const r=document.querySelector('${WF}');
  return { panel: r.querySelector('[data-wf-penolakan]').textContent.replace(/\\s+/g,' '),
    hasilKartu: r.querySelectorAll('.wf-hasil-kartu').length,
    salinNonaktif: r.querySelector('[data-wf-salin]').disabled,
    batangSembunyi: r.querySelector('[data-wf-batang-wrap]').hidden }; })()`);
check('kakek+saudara: panel Abu Bakr vs Zaid muqasamah, tanpa kartu angka',
  tolak.panel.includes('Abu Bakr') && tolak.panel.includes('Zaid bin Tsabit')
  && tolak.panel.includes('muqasamah') && tolak.hasilKartu === 0
  && tolak.salinNonaktif && tolak.batangSembunyi,
  JSON.stringify(tolak).slice(0, 360));
await evalJs(`document.querySelector('${WF} [data-wf-penolakan]').scrollIntoView()`);
await sleep(450);
writeFileSync(join(SHOTS, 'waris-faraid-penolakan-mobile.png'),
  Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));

// Kakek tanpa saudara dihitung pengganti ayah.
await step('saudaraKandungL', -1);
check('kakek sendiri: dihitung 1 sebagai pengganti ayah',
  (await teks('[data-wf-hasil-grid]')).includes('pengganti ayah'),
  (await teks('[data-wf-hasil-grid]')).replace(/\s+/g, ' ').slice(0, 200));

// Sentuh: stepper >=44, contoh >=44, segmen >=52, primer >=52.
await klik('[data-wf-contoh="keluarga"]');
const sentuh = await evalJs(`(() => { const r=document.querySelector('${WF}');
  const ukur=(sel)=>{const b=r.querySelector(sel).getBoundingClientRect();
    return [Math.round(b.width),Math.round(b.height)];};
  return { step: ukur('[data-wf-step="anakL:1"]'), contoh: ukur('[data-wf-contoh="aul"]'),
    segmen: ukur('.wf-segmen'), salin: ukur('[data-wf-salin]'),
    cetak: ukur('[data-wf-cetak]'), input: ukur('[data-wf-in="harta"]') }; })()`);
check('sentuh: stepper/contoh/input >=44, segmen+primer >=52',
  sentuh.step[0] >= 44 && sentuh.step[1] >= 44 && sentuh.contoh[1] >= 44
  && sentuh.input[1] >= 44 && sentuh.segmen[1] >= 52
  && sentuh.salin[1] >= 52 && sentuh.cetak[1] >= 52,
  JSON.stringify(sentuh));

// Overflow lebar lain + reduced motion.
for (const w of [360, 768]) {
  await setViewport(w, 900);
  const ov = await evalJs(`document.documentElement.scrollWidth - innerWidth`);
  check(`overflow waris ${w}px = 0`, ov <= 0, `overflow ${ov}`);
}
await setViewport(390, 844);
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await sleep(300);
const rm = await evalJs(`getComputedStyle(document.querySelector('${WF} .wf-kartu')).animationName`);
check('prefers-reduced-motion: animasi kartu mati', rm === 'none', rm);
await send('Emulation.setEmulatedMedia', { features: [] });

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
console.log(`\nISL-6 smoke: ${results.filter(Boolean).length}/${results.length} lulus`);
ws.close(); proc.kill(); server.close();
