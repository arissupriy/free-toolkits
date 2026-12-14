// Smoke CDP Sprint PER-7: tes-speaker spec §2.9 + tes-gamepad
// §2.10. Instrumentasi: hitung konstruksi AudioContext (0 saat
// load, hanya sesudah gestur tombol), rekam nilai pan
// StereoPannerNode per kanal; fake gamepad stub
// (navigator.getGamepads) dengan drift stik kiri 0,18 +
// vibrationActuator palsu, varian tanpa getaran, dan varian API
// tidak diekspos. Memeriksa panel kanal menyala + pertanyaan
// terpandu -> diagnosis, sweep + tombol sudah tidak terdengar,
// diagram SVG menyala + chip + trigger + readout, uji drift
// terpandu 3 detik, getaran probe, keadaan menunggu terdesain,
// riwayat/kartu, sentuh >=44/primer >=52, overflow 390,
// 0 console error, 0 request eksternal, screenshot desktop+
// mobile terisi + menunggu ke ~/workspace/design-screenshots/
// perangkat-7/. Speaker/headphone/gamepad nyata + Safari/
// Firefox gamepad/getaran UNVERIFIED headless (U2).
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/perangkat-7');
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
const port = 11400 + Math.floor(Math.random() * 200);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu',
  '--autoplay-policy=no-user-gesture-required',
  `--remote-debugging-port=${port}`, '--window-size=1280,900', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] });
await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('devtools timeout')), 20000);
  proc.stderr.on('data', (d) => {
    if (String(d).includes('DevTools listening')) { clearTimeout(to); res(); }
  });
});
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0; const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
};
const send = (method, params = {}) => new Promise((resolve) => {
  const id = ++seq; pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params }));
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function evalJs(expr) {
  const res = await send('Runtime.evaluate',
    { expression: expr, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) {
    throw new Error('eval: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 700));
  }
  return res.result?.result?.value;
}
async function waitFor(expr, timeout = 30000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await evalJs(`Boolean(${expr})`)) return true;
    await sleep(250);
  }
  throw new Error('timeout: ' + label);
}
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
// Instrumentasi: hitung AudioContext + rekam pan; fake gamepad
// hanya pada query uji; varian tanpa getaran / tanpa API.
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__ctx = 0; window.__panners = []; window.__getar = 0;
  const OrigCtx = window.AudioContext;
  if (OrigCtx) {
    window.AudioContext = function (...a) {
      window.__ctx++;
      const c = new OrigCtx(...a);
      const origPanner = c.createStereoPanner?.bind(c);
      if (origPanner) c.createStereoPanner = () => {
        const p = origPanner(); window.__panners.push(p); return p;
      };
      return c;
    };
    window.AudioContext.prototype = OrigCtx.prototype;
  }
  if (location.search.includes('uji-tanpa-gamepad')) {
    Object.defineProperty(navigator, 'getGamepads',
      { value: undefined, configurable: true });
  } else if (location.search.includes('uji-gamepad')) {
    const tanpaGetar = location.search.includes('tanpa-getar');
    window.__pad = {
      id: 'Pad Uji Palsu (Vendor: 0000 Product: 0001)',
      index: 0, connected: true, mapping: 'standard',
      timestamp: 0,
      axes: [0.18, 0.02, 0.01, -0.01],
      buttons: Array.from({ length: 17 },
        () => ({ pressed: false, touched: false, value: 0 })),
      ...(tanpaGetar ? {} : { vibrationActuator: {
        playEffect: () => { window.__getar++; return Promise.resolve('complete'); },
      } }),
    };
    Object.defineProperty(navigator, 'getGamepads',
      { value: () => [window.__pad], configurable: true });
  }
` });
const consoleErrors = [];
const externalReqs = [];
const origOnMessage = ws.onmessage;
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    consoleErrors.push(JSON.stringify(m.params.args).slice(0, 200));
  }
  if (m.method === 'Runtime.exceptionThrown') {
    consoleErrors.push('exception: ' + JSON.stringify(m.params.exceptionDetails).slice(0, 200));
  }
  if (m.method === 'Network.requestWillBeSent') {
    const url = m.params.request.url;
    if (!url.startsWith(BASE) && !url.startsWith('data:') && !url.startsWith('blob:')) {
      externalReqs.push(url);
    }
  }
  origOnMessage(ev);
};
async function setViewport(w, h) {
  await send('Emulation.setDeviceMetricsOverride',
    { width: w, height: h, deviceScaleFactor: w < 600 ? 2 : 1, mobile: w < 600 });
  await sleep(450);
}
const results = [];
function check(name, ok, detail = '') {
  results.push(ok);
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) process.exitCode = 1;
}
async function goto(path, rootSel) {
  await send('Page.navigate', { url: `${BASE}${path}` });
  await waitFor(`document.readyState==='complete' && document.querySelector('${rootSel}')`,
    30000, path);
  await sleep(900);
}
async function shots(name, rootSel, gulirSel) {
  await setViewport(390, 844);
  await evalJs(
    `(() => { const e = document.querySelector('${rootSel} ${gulirSel}');
       window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 130); })()`);
  await sleep(500);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(
    `(() => { const e = document.querySelector('${rootSel} ${gulirSel}');
       window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 130); })()`);
  await sleep(500);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(390, 844);
}
const SP = '[data-file-tool="tes-speaker"]';
const GP = '[data-file-tool="tes-gamepad"]';
const klik = (sel) => evalJs(`document.querySelector('${sel}').click()`);
const teks = (sel) => evalJs(
  `document.querySelector('${sel}')?.textContent?.trim() ?? ''`);
const terlihat = (sel) => evalJs(
  `(() => { const e = document.querySelector('${sel}');
     return Boolean(e && !e.hidden && e.getBoundingClientRect().height > 0); })()`);
async function sentuhAudit(rootSel, primerAwal) {
  const daftar = await evalJs(
    `[...document.querySelectorAll('${rootSel} button')]
       .filter((b) => !b.hidden && b.getBoundingClientRect().height > 0)
       .map((b) => ({ teks: b.textContent.trim().slice(0, 30),
         tinggi: Math.round(b.getBoundingClientRect().height) }))`);
  return {
    daftar,
    ok: daftar.every((b) => b.tinggi >= 44)
      && primerAwal.every((p) =>
        daftar.some((b) => b.teks.startsWith(p) && b.tinggi >= 52)),
  };
}

// ---------- tes-speaker: audio hanya dari gestur ----------
await setViewport(390, 844);
await goto('/tools/tes-speaker/', SP);
check('speaker: AudioContext 0 saat load (tanpa audio sebelum gestur)',
  await evalJs(`window.__ctx === 0`));
check('speaker: label mobile mono/headphone di muka',
  (await teks(`${SP} .sp-banner`)).includes('headphone dianjurkan'));
check('speaker: volume mulai rendah 12%',
  await evalJs(`document.querySelector('${SP} [data-sp-volume]').value === '12'`));
check('speaker: metode pan terprobe dinyatakan',
  /StereoPannerNode|ChannelMerger/.test(await teks(`${SP} [data-sp-metode]`)),
  await teks(`${SP} [data-sp-metode]`));
check('speaker: overflow 390 nol',
  await evalJs(`document.documentElement.scrollWidth <= 390`));

await klik(`${SP} [data-sp-main="kiri"]`);
await sleep(400);
check('speaker: AudioContext tepat 1 sesudah klik kanal',
  await evalJs(`window.__ctx === 1`));
check('speaker: pan kiri = -1',
  await evalJs(`window.__panners.at(-1)?.pan.value === -1`),
  await evalJs(`String(window.__panners.at(-1)?.pan.value)`));
check('speaker: panel kiri menyala + pertanyaan terpandu tampil',
  await evalJs(`document.querySelector('${SP} [data-sp-panel="kiri"]')
      .dataset.keadaan === 'berbunyi'`)
    && await terlihat(`${SP} [data-sp-tanya]`));
await klik(`${SP} [data-sp-jawab="kiri"]`);
await sleep(300);
check('speaker: jawaban kiri tercatat benar',
  (await teks(`${SP} [data-sp-status="kiri"]`)).includes('terdengar di kiri'));

await klik(`${SP} [data-sp-main="kanan"]`);
await sleep(400);
check('speaker: pan kanan = 1, ctx tetap 1',
  await evalJs(`window.__panners.at(-1)?.pan.value === 1 && window.__ctx === 1`));
await klik(`${SP} [data-sp-jawab="kanan"]`);
await klik(`${SP} [data-sp-main="tengah"]`);
await sleep(400);
check('speaker: pan tengah = 0',
  await evalJs(`window.__panners.at(-1)?.pan.value === 0`));
await klik(`${SP} [data-sp-jawab="tengah"]`);
await sleep(300);
check('speaker: diagnosis kanal stereo benar',
  (await teks(`${SP} [data-sp-diagnosis-judul]`)) === 'Kanal stereo benar');
await shots('tes-speaker-terisi', SP, '.sp-banner');

// Sweep terpandu + tombol sudah tidak terdengar.
await klik(`${SP} [data-sp-sweep-mulai]`);
await sleep(1600);
const hzSweep = await teks(`${SP} [data-sp-sweep-hz]`);
check('speaker: sweep naik dari 20 Hz, penunjuk bergerak',
  hzSweep !== '20 Hz' && /Hz/.test(hzSweep), hzSweep);
check('speaker: tombol Sudah tidak terdengar >=52px tampil',
  await evalJs(`(() => { const b = document.querySelector(
    '${SP} [data-sp-sweep-tidak]');
    return !b.hidden && b.getBoundingClientRect().height >= 52; })()`));
await klik(`${SP} [data-sp-sweep-tidak]`);
await sleep(400);
check('speaker: titik sweep tercatat berlabel bukan medis',
  /berhenti terdengar/.test(await teks(`${SP} [data-sp-sweep-status]`))
    && /bukan tes pendengaran medis/.test(
      await teks(`${SP} [data-sp-sweep-status]`)),
  (await teks(`${SP} [data-sp-sweep-status]`)).slice(0, 120));
const sentuhSp = await sentuhAudit(SP, ['▶ Kiri', 'Mulai sweep', 'Simpan']);
check('speaker: semua tombol >=44px, primer >=52px', sentuhSp.ok,
  JSON.stringify(sentuhSp.daftar));
await klik(`${SP} [data-sp-simpan]`);
await sleep(400);
check('speaker: riwayat jawaban+angka tersimpan',
  /Kiri: terdengar di kiri/.test(await teks(`${SP} [data-sp-riwayat]`)),
  (await teks(`${SP} [data-sp-riwayat]`)).replace(/\s+/g, ' ').slice(0, 140));
await shots('tes-speaker-sweep', SP, '[data-sp-sweep-hz]');

// ---------- tes-gamepad: keadaan menunggu terdesain ----------
await goto('/tools/tes-gamepad/', GP);
check('gamepad: keadaan menunggu terdesain tanpa controller',
  await terlihat(`${GP} [data-gp-menunggu]`)
    && (await teks(`${GP} [data-gp-nama]`)).includes('Belum ada controller')
    && (await teks(`${GP} [data-gp-menunggu]`))
      .includes('tekan tombol apa pun'));
check('gamepad: diagram pratinjau berlabel + drift nonaktif + getar disembunyikan',
  await terlihat(`${GP} [data-gp-diagram]`)
    && await evalJs(`document.querySelector('${GP} [data-gp-drift-mulai]').disabled`)
    && !(await terlihat(`${GP} [data-gp-getar]`)));
check('gamepad: label desktop-first tampil',
  (await teks(`${GP} .gp-banner`)).includes('Desktop-first'));
check('gamepad: overflow 390 nol',
  await evalJs(`document.documentElement.scrollWidth <= 390`));
await shots('tes-gamepad-menunggu', GP, '.gp-banner');

// ---------- tes-gamepad: fake gamepad hidup ----------
await goto('/tools/tes-gamepad/?uji-gamepad', GP);
await waitFor(`document.querySelector('${GP} [data-gp-nama]')
  .textContent.includes('Pad Uji Palsu')`, 15000, 'fake gamepad terdeteksi');
check('gamepad: nama/ID apa adanya + pemetaan standard berlabel',
  (await teks(`${GP} [data-gp-pemetaan]`)).includes('Pemetaan standard')
    && (await teks(`${GP} [data-gp-pemetaan]`)).includes('17 tombol'));
check('gamepad: chip tombol 17 tampil',
  await evalJs(`document.querySelectorAll('${GP} [data-gp-chip]').length === 17`));
await evalJs(`(() => {
  window.__pad.buttons[0] = { pressed: true, touched: true, value: 1 };
  window.__pad.buttons[1] = { pressed: true, touched: true, value: 1 };
  window.__pad.buttons[6] = { pressed: false, touched: true, value: 0.7 };
  window.__pad.axes = [0.18, 0.02, 0.5, -0.5];
})()`);
await sleep(700);
check('gamepad: diagram tombol A/B menyala',
  await evalJs(`document.querySelector('${GP} [data-gp-btn="0"]')
      .dataset.nyala === 'true'
    && document.querySelector('${GP} [data-gp-btn="1"]')
      .dataset.nyala === 'true'`));
check('gamepad: readout sumbu + trigger hidup',
  (await teks(`${GP} [data-gp-stat="kanan"]`)) === '0,50 / −0,50'
    && (await teks(`${GP} [data-gp-stat-trigger]`)).startsWith('70%'),
  `${await teks(`${GP} [data-gp-stat="kanan"]`)} · ${await teks(`${GP} [data-gp-stat-trigger]`)}`);
check('gamepad: titik stik kanan bergerak dari tengah',
  await evalJs(`document.querySelector('${GP} [data-gp-titik="kanan"]')
    .getAttribute('cx') !== '402'`));
await evalJs(`(() => {
  window.__pad.buttons[0] = { pressed: false, touched: false, value: 0 };
  window.__pad.buttons[1] = { pressed: false, touched: false, value: 0 };
  window.__pad.buttons[6] = { pressed: false, touched: false, value: 0 };
  window.__pad.axes = [0.18, 0.02, 0.01, -0.01];
})()`);
await sleep(500);
check('gamepad: tombol teruji menetap bertanda',
  (await teks(`${GP} [data-gp-stat-teruji]`)) === '3/17'
    && (await teks(`${GP} [data-gp-chip="0"]`)).startsWith('✓'));
await shots('tes-gamepad-terisi', GP, '.gp-banner');

// Drift terpandu: stik kiri diam 0,18 = indikasi drift (panduan).
await klik(`${GP} [data-gp-drift-mulai]`);
await waitFor(`document.querySelector('${GP} [data-gp-drift-status]')
  .textContent.includes('Stik kiri diam')`, 15000, 'uji drift selesai');
const driftTeks = await teks(`${GP} [data-gp-drift-status]`);
check('gamepad: drift kiri 0,18 indikasi, kanan toleransi, ambang panduan',
  /Stik kiri diam di 0,18/.test(driftTeks)
    && driftTeks.includes('indikasi drift')
    && driftTeks.includes('dalam toleransi umum')
    && driftTeks.includes('bukan standar pabrik'),
  driftTeks.slice(0, 200));
check('gamepad: tombol getaran tampil (actuator ada) >=52px',
  await evalJs(`(() => { const b = document.querySelector(
    '${GP} [data-gp-getar]');
    return !b.hidden && b.getBoundingClientRect().height >= 52; })()`));
await klik(`${GP} [data-gp-getar]`);
await sleep(400);
check('gamepad: playEffect getaran terpanggil tepat 1',
  await evalJs(`window.__getar === 1`));
const sentuhGp = await sentuhAudit(GP, ['Mulai uji drift', 'Uji getaran', 'Simpan']);
check('gamepad: semua tombol >=44px, primer >=52px', sentuhGp.ok,
  JSON.stringify(sentuhGp.daftar));
await klik(`${GP} [data-gp-simpan]`);
await sleep(400);
check('gamepad: riwayat angka drift per nama perangkat',
  /Tombol teruji 3\/17/.test(await teks(`${GP} [data-gp-riwayat]`))
    && (await teks(`${GP} [data-gp-riwayat]`)).includes('Pad Uji Palsu'),
  (await teks(`${GP} [data-gp-riwayat]`)).replace(/\s+/g, ' ').slice(0, 160));
await shots('tes-gamepad-drift', GP, '[data-gp-drift-status]');

// Varian tanpa vibrationActuator: tombol tidak tampil, berlabel.
await goto('/tools/tes-gamepad/?uji-gamepad-tanpa-getar', GP);
await waitFor(`document.querySelector('${GP} [data-gp-nama]')
  .textContent.includes('Pad Uji Palsu')`, 15000, 'fake pad tanpa getar');
await sleep(600);
check('gamepad: tanpa actuator tombol getaran tidak tampil + label jujur',
  !(await terlihat(`${GP} [data-gp-getar]`))
    && (await teks(`${GP} [data-gp-getar-catatan]`))
      .includes('tidak diekspos'));

// Varian API tidak diekspos: keadaan terdesain.
await goto('/tools/tes-gamepad/?uji-tanpa-gamepad', GP);
check('gamepad: API tidak diekspos = keadaan terdesain',
  (await teks(`${GP} [data-gp-nama]`)).includes('tidak diekspos browser ini')
    && (await teks(`${GP} [data-gp-menunggu]`)).includes('tidak didukung'));

check('0 console error', consoleErrors.length === 0,
  consoleErrors.join(' | ').slice(0, 300));
check('0 request eksternal', externalReqs.length === 0,
  externalReqs.join(' | ').slice(0, 300));

const lulus = results.filter(Boolean).length;
console.log(`\nPER-7 smoke: ${lulus}/${results.length} lulus; screenshot di ${SHOTS}`);
ws.close();
proc.kill();
server.close();
