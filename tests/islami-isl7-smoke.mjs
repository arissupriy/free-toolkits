// Smoke CDP Sprint ISL-7: konverter-satuan-tanah spec §2.10
// delta D-7 — petak visual berskala terisi 250 tumbak +
// siluet lapangan/rumah, input/chip/slider log berpasangan,
// kartu semua satuan ketuk-jadi-sumber + salin per kartu,
// faktor manualmu + reset preset, kosong/0 petak acuan,
// nilai ekstrem tanpa NaN/overflow, salin semua primer,
// 0 console error, 0 request eksternal, sentuh >=44/
// primer >=52, overflow 360/390/768, reduced motion,
// screenshot desktop + mobile 390 terisi ke
// ~/workspace/design-screenshots/ekspansi-fase3-isl7/.
// Clipboard browser nyata UNVERIFIED headless (dimock).
// Sesudah build: node tests/islami-isl7-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase3-isl7');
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
  await evalJs(`document.querySelector('[data-file-tool="konverter-satuan-tanah"] .st-visual')?.scrollIntoView()`); await sleep(700); await evalJs(`window.scrollBy(0,-150)`); await sleep(400);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(`document.querySelector('[data-file-tool="konverter-satuan-tanah"] .st-visual')?.scrollIntoView()`); await sleep(700); await evalJs(`window.scrollBy(0,-150)`); await sleep(400);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}


const ST = '[data-file-tool="konverter-satuan-tanah"]';
const teks = (sel) => evalJs(`document.querySelector('${ST} ${sel}')?.textContent ?? ''`);
const setNilai = async (nilai) => {
  await evalJs(`(() => { const el=document.querySelector('${ST} [data-st-nilai]');
    el.value='${nilai}'; el.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  await sleep(320);
};
const klik = async (sel) => { await evalJs(`document.querySelector('${ST} ${sel}').click()`); await sleep(360); };
const kartuNilai = (id) => teks(`[data-st-kartu="${id}"] [data-st-kartu-nilai]`);
const kartuFaktor = (id) => teks(`[data-st-kartu="${id}"] [data-st-kartu-faktor]`);

await setViewport(390, 844);
await goto('/tools/konverter-satuan-tanah/', ST);
const awal = await evalJs(`(() => { const r=document.querySelector('${ST}');
  return { petak: r.querySelector('[data-st-petak-nilai]').textContent,
    luas: r.querySelector('[data-st-petak-luas]').textContent,
    skala: r.querySelector('[data-st-skala]').textContent,
    banding: r.querySelector('[data-st-banding]').textContent,
    kartu: r.querySelectorAll('[data-st-kartu]').length,
    chipAktif: r.querySelector('[data-st-chip="tumbak"]').getAttribute('aria-pressed'),
    disclaimer: r.textContent.includes('bukan ukuran legal') && r.textContent.includes('BPN'),
    varian: r.textContent.includes('7.096,5') && r.textContent.includes('404,685'),
    overflow: document.documentElement.scrollWidth - innerWidth }; })()`);
check('awal terisi 250 tumbak: petak 3.515,625 m², 9 kartu, disclaimer BPN, varian tampil',
  awal.petak.includes('250 tumbak') && awal.luas.includes('3.515,625')
  && awal.skala.includes('Jendela skala') && awal.banding.includes('lapangan sepak bola')
  && awal.banding.includes('rumah 36 m²') && awal.kartu === 9
  && awal.chipAktif === 'true' && awal.disclaimer && awal.varian,
  JSON.stringify(awal).slice(0, 420));
check('overflow awal 390 = 0', awal.overflow <= 0, String(awal.overflow));
check('kartu awal: m² 3.515,625, bau 0,5, hektare 0,3516, provenans perkiraan adat',
  (await kartuNilai('m2')) === '3.515,625' && (await kartuNilai('bau')) === '0,5'
  && (await kartuNilai('hektare')) === '0,3516'
  && (await kartuFaktor('tumbak')).includes('14,0625')
  && (await kartuFaktor('tumbak')).includes('perkiraan adat'),
  `${await kartuNilai('m2')} / ${await kartuNilai('bau')} / ${await kartuFaktor('tumbak')}`);

await evalJs(`window.__salin=''; Object.defineProperty(navigator,'clipboard',
  {value:{writeText:async(t)=>{window.__salin=t;}},configurable:true});`);

// Screenshot terisi 250 tumbak (desktop + mobile 390).
await shots('konverter-satuan-tanah-250-tumbak');
await evalJs(`document.querySelector('${ST} .st-kartu-grid').scrollIntoView()`);
await sleep(500);
writeFileSync(join(SHOTS, 'konverter-satuan-tanah-kartu-mobile.png'),
  Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));

// Input + chip sumber: 2 bau.
await klik('[data-st-chip="bau"]');
await setNilai('2');
check('chip bau + nilai 2: m² 14.062,5, hektare 1,4063, petak membesar',
  (await kartuNilai('m2')) === '14.062,5' && (await kartuNilai('hektare')) === '1,4063'
  && (await teks('[data-st-petak-nilai]')).includes('2 bau'),
  `${await kartuNilai('m2')} / ${await teks('[data-st-petak-nilai]')}`);

// Ketuk kartu jadi sumber: kartu hektare -> sumber hektare nilai sama luas.
await klik('[data-st-jadi-sumber="hektare"]');
const jadiSumber = await evalJs(`(() => { const r=document.querySelector('${ST}');
  return { nilai: r.querySelector('[data-st-nilai]').value,
    chip: r.querySelector('[data-st-chip="hektare"]').getAttribute('aria-pressed'),
    badge: !r.querySelector('[data-st-kartu="hektare"] [data-st-badge]').hidden,
    m2: r.querySelector('[data-st-kartu="m2"] [data-st-kartu-nilai]').textContent }; })()`);
check('ketuk kartu hektare: jadi sumber, nilai terkonversi, luas m² tetap',
  jadiSumber.chip === 'true' && jadiSumber.badge && jadiSumber.m2 === '14.062,5'
  && jadiSumber.nilai.includes('1,40625'),
  JSON.stringify(jadiSumber));

// Slider log berpasangan: geser ke posisi 1 ha (log10 10000 -> (4+1)/7*1000=714).
await evalJs(`(() => { const el=document.querySelector('${ST} [data-st-slider]');
  el.value='714'; el.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(360);
const slider = await evalJs(`(() => { const r=document.querySelector('${ST}');
  return { out: r.querySelector('[data-st-slider-out]').textContent,
    m2: r.querySelector('[data-st-kartu="m2"] [data-st-kartu-nilai]').textContent,
    nilai: r.querySelector('[data-st-nilai]').value }; })()`);
check('slider log 714: luas ±10.000 m², input sumber ikut berubah',
  /9\.|10\./.test(slider.m2) && slider.out.includes('m²') && slider.nilai !== '',
  JSON.stringify(slider));

// Salin per kartu + salin semua primer.
await klik('[data-st-chip="tumbak"]');
await setNilai('250');
await klik('[data-st-salin-kartu="m2"]');
check('salin per kartu m²: teks nilai + label',
  (await evalJs(`window.__salin`)).includes('3.515,625')
  && (await evalJs(`window.__salin`)).includes('Meter persegi'),
  await evalJs(`window.__salin`));
await klik('[data-st-salin-semua]');
const salinan = await evalJs(`window.__salin`);
check('salin semua primer: semua satuan + perkiraan + BPN untuk chat',
  salinan.includes('250 Tumbak') && salinan.includes('- Bau (bahu): 0,5')
  && salinan.includes('perkiraan umum') && salinan.includes('pengukuran BPN'),
  salinan.replace(/\n/g, ' | ').slice(0, 320));

// Faktor manualmu: bau 7.096,5 lalu reset preset.
await evalJs(`(() => { const el=document.querySelector('${ST} [data-st-faktor="bau"]');
  el.value='7.096,5'; el.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(360);
const manual = await evalJs(`(() => { const r=document.querySelector('${ST}');
  return { faktor: r.querySelector('[data-st-kartu="bau"] [data-st-kartu-faktor]').textContent,
    banner: r.querySelector('[data-st-manual-banner]').textContent,
    bannerTampil: !r.querySelector('[data-st-manual-banner]').hidden,
    bau: r.querySelector('[data-st-kartu="bau"] [data-st-kartu-nilai]').textContent }; })()`);
check('faktor bau manual 7.096,5: kartu berlabel faktor manualmu + banner',
  manual.faktor.includes('faktor manualmu') && manual.faktor.includes('7.096,5')
  && manual.bannerTampil && manual.banner.includes('Faktor manualmu aktif'),
  JSON.stringify(manual));
await klik('[data-st-reset-faktor]');
check('reset preset: bau kembali 7.031,25 perkiraan adat, banner hilang',
  (await kartuFaktor('bau')).includes('7.031,25')
  && (await kartuFaktor('bau')).includes('perkiraan adat')
  && await evalJs(`document.querySelector('${ST} [data-st-manual-banner]').hidden`),
  await kartuFaktor('bau'));

// Faktor tidak sah ditolak, faktor lama tetap dipakai.
await evalJs(`(() => { const el=document.querySelector('${ST} [data-st-faktor="rante"]');
  el.value='0'; el.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await sleep(320);
check('faktor 0 ditolak berpenjelasan, rante tetap 400',
  (await teks('[data-st-pesan]')).includes('lebih dari 0')
  && (await kartuFaktor('rante')).includes('400'),
  await teks('[data-st-pesan]'));

// Kosong / 0: petak acuan, kartu nol/—, primer nonaktif saat kosong-invalid.
await setNilai('');
const kosong = await evalJs(`(() => { const r=document.querySelector('${ST}');
  return { petak: r.querySelector('[data-st-petak-nilai]').textContent,
    acuan: r.querySelector('[data-st-petak]').classList.contains('is-acuan'),
    m2: r.querySelector('[data-st-kartu="m2"] [data-st-kartu-nilai]').textContent,
    primer: r.querySelector('[data-st-salin-semua]').disabled }; })()`);
check('kosong: petak acuan + siluet, kartu —, primer nonaktif',
  kosong.petak === 'Petak acuan' && kosong.acuan && kosong.m2 === '—' && kosong.primer,
  JSON.stringify(kosong));
await setNilai('0');
check('0: petak acuan, kartu 0, banding menyatakan kosong/0',
  (await teks('[data-st-petak-nilai]')) === 'Petak acuan'
  && (await kartuNilai('m2')) === '0'
  && (await teks('[data-st-banding]')).includes('kosong atau 0'),
  await teks('[data-st-banding]'));
await setNilai('-5');
check('negatif ditolak berpenjelasan, kartu —',
  (await teks('[data-st-pesan]')).includes('tidak bisa negatif')
  && (await kartuNilai('m2')) === '—',
  await teks('[data-st-pesan]'));

// Nilai ekstrem: format rapi tanpa NaN/overflow.
await setNilai('1000000000000000');
const ekstrem = await evalJs(`(() => { const r=document.querySelector('${ST}');
  return { teks: r.textContent.includes('NaN') || r.textContent.includes('Infinity'),
    m2: r.querySelector('[data-st-kartu="m2"] [data-st-kartu-nilai]').textContent,
    petak: r.querySelector('[data-st-petak-luas]').textContent,
    overflow: document.documentElement.scrollWidth - innerWidth }; })()`);
check('ekstrem 1e15 tumbak: notasi ×10^ rapi, tanpa NaN, overflow 0',
  !ekstrem.teks && ekstrem.m2.includes('×10^') && ekstrem.overflow <= 0,
  JSON.stringify(ekstrem));
await setNilai('0,001');
check('sangat kecil 0,001 tumbak: m² signifikan rapi',
  (await kartuNilai('m2')) === '0,0141',
  await kartuNilai('m2'));

// Keadaan terisi kembali untuk sentuh/overflow/screenshot faktor.
await setNilai('250');
const sentuh = await evalJs(`(() => { const r=document.querySelector('${ST}');
  const ukur=(sel)=>{const b=r.querySelector(sel).getBoundingClientRect();
    return [Math.round(b.width),Math.round(b.height)];};
  return { chip: ukur('[data-st-chip="tumbak"]'), input: ukur('[data-st-nilai]'),
    slider: ukur('[data-st-slider]'), kartu: ukur('[data-st-jadi-sumber="m2"]'),
    salinKartu: ukur('[data-st-salin-kartu="m2"]'),
    faktor: ukur('[data-st-faktor="bau"]'), reset: ukur('[data-st-reset-faktor]'),
    primer: ukur('[data-st-salin-semua]') }; })()`);
check('sentuh: chip/input/slider/kartu/salin/faktor/reset >=44, primer >=52',
  sentuh.chip[1] >= 44 && sentuh.input[1] >= 44 && sentuh.slider[1] >= 44
  && sentuh.kartu[1] >= 44 && sentuh.salinKartu[0] >= 44 && sentuh.salinKartu[1] >= 44
  && sentuh.faktor[1] >= 44 && sentuh.reset[1] >= 44 && sentuh.primer[1] >= 52,
  JSON.stringify(sentuh));

for (const w of [360, 768]) {
  await setViewport(w, 900);
  const ov = await evalJs(`document.documentElement.scrollWidth - innerWidth`);
  check(`overflow satuan tanah ${w}px = 0`, ov <= 0, `overflow ${ov}`);
}
await setViewport(390, 844);
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await sleep(300);
const rm = await evalJs(`getComputedStyle(document.querySelector('${ST} [data-st-petak]')).transitionDuration`);
check('prefers-reduced-motion: transisi petak mati', rm === '0s', rm);
await send('Emulation.setEmulatedMedia', { features: [] });

check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
console.log(`\nISL-7 smoke: ${results.filter(Boolean).length}/${results.length} lulus`);
ws.close(); proc.kill(); server.close();
