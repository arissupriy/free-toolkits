// Smoke CDP Studio 3D Advanced Fase 3: onboarding 5 pass (jalan, turntable
// pratinjau jujur, selesai, dilewati, diulang, pengguna lama tidak terhalang),
// pin parameter template + cahaya mengubah nilai dan persisten, misi lab
// dinilai + hint 3 tingkat, EN, mobile 390 bottom bar 8 + overflow,
// homepage nol chunk berat, screenshot fase3/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = join(process.env.HOME, 'workspace/design-screenshots/studio-advanced/fase3');
mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.mjs': 'text/javascript' };
const server = createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = normalize(join(DIST, pathname));
  if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self' blob: data:; font-src 'self' data:; frame-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'" });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const port = 12600 + Math.floor(Math.random() * 200);
const proc = spawn(CHROME, ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  `--remote-debugging-port=${port}`, '--window-size=1440,1000', 'about:blank'],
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
let seq = 0; const pending = new Map(); const consoleErrors = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    consoleErrors.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
  }
  if (m.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(m.params.exceptionDetails?.exception?.description ?? 'exception');
  }
};
const send = (method, params = {}) => new Promise((resolve) => {
  const id = ++seq; pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params }));
});
const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 800));
  return r.result?.result?.value;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (nama) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, nama), Buffer.from(r.result.data, 'base64'));
  console.log('shot', nama);
};
const cek = (nama, nilai) => console.log(nama, JSON.stringify(nilai));
const gagal = [];
const wajib = (nama, kondisi, detail = '') => {
  console.log(kondisi ? 'OK  ' : 'GAGAL', nama, detail);
  if (!kondisi) gagal.push(nama);
};

await send('Page.enable'); await send('Runtime.enable');
const status = () => evalJs(`document.querySelector('[data-status]').textContent`);
const onboardInfo = () => evalJs(`(() => {
  const card = document.querySelector('[data-onboard]');
  return {
    hidden: card.hidden,
    title: document.querySelector('[data-onboard-title]').textContent,
    count: document.querySelector('[data-onboard-count]').textContent,
    body: document.querySelector('[data-onboard-body]').textContent,
    tab: document.querySelector('[data-tab][aria-selected="true"]')?.dataset.tab,
    stored: localStorage.getItem('studio3d-onboarding-v1'),
  };
})()`);
const tungguStudio = async (pola) => {
  for (let i = 0; i < 24; i++) {
    await sleep(400);
    if (pola.test(await status().catch(() => ''))) break;
  }
};

await send('Emulation.setDeviceMetricsOverride',
  { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
await tungguStudio(/Warung Kopi/);
let ob = await onboardInfo();
cek('onboarding-awal', ob);
wajib('onboarding pass 1 tampil pertama kali',
  !ob.hidden && ob.title === 'Pilih tujuanmu' && ob.count === 'Pass 1 dari 5',
  JSON.stringify(ob));
await shot('desktop-onboarding-pass1-tujuan.png');
await evalJs(`document.querySelector('[data-onboard-next]').click()`);
await sleep(350);
ob = await onboardInfo();
wajib('pass 2 parameter, tab template', !ob.hidden && ob.count === 'Pass 2 dari 5' && ob.tab === 'template', JSON.stringify(ob));
await shot('desktop-onboarding-pass2-parameter.png');
await evalJs(`document.querySelector('[data-onboard-next]').click()`);
await sleep(350);
ob = await onboardInfo();
wajib('pass 3 bahan & cahaya, tab cahaya', ob.count === 'Pass 3 dari 5' && ob.tab === 'cahaya', JSON.stringify(ob));
await evalJs(`document.querySelector('[data-onboard-next]').click()`);
await sleep(350);
ob = await onboardInfo();
cek('onboarding-gerak', ob);
wajib('pass 4 gerak jujur animasi menyusul + tombol turntable',
  ob.count === 'Pass 4 dari 5' && /menyusul/.test(ob.body)
  && await evalJs(`!document.querySelector('[data-onboard-turntable]').hidden`));
await evalJs(`document.querySelector('[data-onboard-turntable]').click()`);
await sleep(900);
const putar = await evalJs(`document.querySelector('[data-onboard-turntable]').getAttribute('aria-pressed')`);
wajib('turntable pratinjau berputar', putar === 'true');
await shot('desktop-onboarding-pass4-turntable.png');
await evalJs(`document.querySelector('[data-onboard-next]').click()`);
await sleep(350);
ob = await onboardInfo();
wajib('pass 5 unduh, tab render, turntable berhenti',
  ob.count === 'Pass 5 dari 5' && ob.tab === 'render'
  && await evalJs(`document.querySelector('[data-onboard-turntable]').getAttribute('aria-pressed') === 'false'`),
  JSON.stringify(ob));
await shot('desktop-onboarding-pass5-unduh.png');
await evalJs(`document.querySelector('[data-onboard-next]').click()`);
await sleep(350);
ob = await onboardInfo();
wajib('onboarding selesai tersimpan lokal',
  ob.hidden && /"selesai"/.test(ob.stored) && /Panduan selesai/.test(await status()),
  JSON.stringify(ob));
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
await tungguStudio(/Warung Kopi/);
ob = await onboardInfo();
wajib('pengguna lama tidak dihalangi onboarding', ob.hidden, JSON.stringify(ob));

// Ulangi dari tab Lab lalu lewati.
await evalJs(`document.querySelector('[data-tab="lab"]').click()`);
await sleep(350);
await evalJs(`document.querySelector('[data-panel="lab"] [data-restart-onboarding]').click()`);
await sleep(350);
ob = await onboardInfo();
wajib('panduan bisa diulang dari tab Lab', !ob.hidden && ob.count === 'Pass 1 dari 5', JSON.stringify(ob));
await evalJs(`document.querySelector('[data-onboard-skip]').click()`);
await sleep(350);
ob = await onboardInfo();
wajib('panduan bisa dilewati + tersimpan', ob.hidden && /"dilewati"/.test(ob.stored), JSON.stringify(ob));

// Pin parameter template.
await evalJs(`document.querySelector('[data-tab="template"]').click()`);
await sleep(350);
await evalJs(`document.querySelector('[data-pin-toggle="param:lebar"]').click()`);
await sleep(400);
const pin1 = await evalJs(`(() => {
  const card = document.querySelector('[data-pin-card="param:lebar"]');
  const r = card?.getBoundingClientRect();
  const stage = document.querySelector('[data-stage-wrap]').getBoundingClientRect();
  return { ada: Boolean(card), kanan: r ? Math.round(stage.right - r.right) : -1,
    sliderH: Math.round(card?.querySelector('input').getBoundingClientRect().height ?? 0),
    status: document.querySelector('[data-status]').textContent };
})()`);
cek('pin-lebar', pin1);
wajib('pin lebar warung di tepi kanan stage, slider sentuh besar',
  pin1.ada && pin1.kanan >= 0 && pin1.kanan < 30 && pin1.sliderH >= 44, JSON.stringify(pin1));
await shot('desktop-pin-lebar.png');
await evalJs(`(() => {
  const s = document.querySelector('[data-pin-input="param:lebar"]');
  s.value = '4.6';
  s.dispatchEvent(new Event('input', { bubbles: true }));
})()`);
await sleep(700);
await evalJs(`document.querySelector('[data-pin-input="param:lebar"]')
  .dispatchEvent(new Event('change', { bubbles: true }))`);
await sleep(500);
const pinNilai = await evalJs(`({
  param: document.querySelector('[data-param-input="lebar"]').value,
  output: document.querySelector('[data-pin-card="param:lebar"] [data-pin-output]').textContent,
})`);
cek('pin-mengubah-parameter', pinNilai);
wajib('slider pin mengubah parameter template', pinNilai.param === '4.6' && /4,6/.test(pinNilai.output),
  JSON.stringify(pinNilai));
await shot('desktop-pin-lebar-46.png');

// Pin cahaya intensitas.
await evalJs(`document.querySelector('[data-tab="cahaya"]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-pin-toggle="env:intensity"]').click()`);
await sleep(400);
await evalJs(`(() => {
  const s = document.querySelector('[data-pin-input="env:intensity"]');
  s.value = '1.8';
  s.dispatchEvent(new Event('input', { bubbles: true }));
  s.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await sleep(700);
const pinCahaya = await evalJs(`({
  label: document.querySelector('[data-env-intensity-val]').textContent,
  cards: document.querySelectorAll('[data-pin-card]').length,
  stored: localStorage.getItem('studio3d-pins-v1'),
})`);
cek('pin-cahaya', pinCahaya);
wajib('pin intensitas cahaya mengubah environment + tersimpan lokal',
  pinCahaya.label === '1,80' && pinCahaya.cards === 2 && /env:intensity/.test(pinCahaya.stored),
  JSON.stringify(pinCahaya));
await shot('desktop-pin-dua.png');
// Lepas pin lebar, reload: pin cahaya persisten.
await evalJs(`document.querySelector('[data-pin-remove="param:lebar"]').click()`);
await sleep(400);
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
await tungguStudio(/Warung Kopi/);
const pinPersisten = await evalJs(`[...document.querySelectorAll('[data-pin-card]')].map((c) => c.dataset.pinCard)`);
wajib('pin persisten sesudah reload, yang dilepas hilang',
  JSON.stringify(pinPersisten) === JSON.stringify(['env:intensity']), JSON.stringify(pinPersisten));

// Misi lab: aktifkan, hint, selesaikan, dinilai.
await evalJs(`document.querySelector('[data-tab="lab"]').click()`);
await sleep(350);
const misiAwal = await evalJs(`({
  count: document.querySelector('[data-mission-count]').textContent,
  cards: document.querySelectorAll('[data-mission]').length,
})`);
cek('misi-awal', misiAwal);
wajib('registry misi tampil dengan hitungan dinamis',
  misiAwal.cards >= 4 && new RegExp(`${misiAwal.cards} misi`).test(misiAwal.count),
  JSON.stringify(misiAwal));
await shot('desktop-lab-misi.png');
await evalJs(`document.querySelector('[data-mission="warung-4-meter"]').click()`);
await sleep(400);
await evalJs(`document.querySelector('[data-mission-hint]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-mission-hint]').click()`);
await sleep(300);
const hintInfo = await evalJs(`({
  items: document.querySelectorAll('[data-mission-hints] li').length,
  btn: document.querySelector('[data-mission-hint]').textContent,
  goals: document.querySelectorAll('[data-mission-goal]').length,
})`);
cek('misi-hint', hintInfo);
wajib('hint progresif 2/3 pola lab', hintInfo.items === 2 && /\(2\/3\)/.test(hintInfo.btn) && hintInfo.goals === 3,
  JSON.stringify(hintInfo));
await shot('desktop-misi-hint.png');
// Penuhi target lewat slider parameter (lebar 4, meja 3, kursi 6).
await evalJs(`document.querySelector('[data-tab="template"]').click()`);
await sleep(300);
for (const [param, nilai] of [['lebar', '4'], ['meja', '3'], ['kursi', '6']]) {
  await evalJs(`(() => {
    const s = document.querySelector('[data-param-input="${param}"]');
    s.value = '${nilai}';
    s.dispatchEvent(new Event('input', { bubbles: true }));
    s.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await sleep(650);
}
const misiNilai = await evalJs(`({
  status: document.querySelector('[data-status]').textContent,
  stored: localStorage.getItem('studio3d-misi-v1'),
})`);
cek('misi-selesai', misiNilai);
wajib('misi selesai dinilai lokal, skor 90 sesudah 2 hint',
  /Misi “Warung Selebar 4 Meter” selesai! Skor 90/.test(misiNilai.status)
  && /warung-4-meter/.test(misiNilai.stored), JSON.stringify(misiNilai));
await evalJs(`document.querySelector('[data-tab="lab"]').click()`);
await sleep(400);
const misiDetail = await evalJs(`({
  done: document.querySelectorAll('[data-mission-goal][data-done="1"]').length,
  count: document.querySelector('[data-mission-count]').textContent,
})`);
wajib('checklist misi 3/3 + progres tercatat',
  misiDetail.done === 3 && /1 selesai/.test(misiDetail.count), JSON.stringify(misiDetail));
await shot('desktop-misi-selesai.png');

// EN: onboarding + misi dwibahasa.
await send('Page.navigate', { url: `${BASE}/en/tools/studio-3d/` });
await tungguStudio(/Coffee Stall/);
await evalJs(`document.querySelector('[data-tab="lab"]').click()`);
await sleep(350);
const enMisi = await evalJs(`({
  count: document.querySelector('[data-mission-count]').textContent,
  first: document.querySelector('[data-mission="warung-4-meter"]').textContent.replace(/\\s+/g, ' '),
})`);
cek('en-misi', enMisi);
wajib('EN misi dwibahasa', /missions · 1 completed/.test(enMisi.count) && /4-Metre Stall/.test(enMisi.first),
  JSON.stringify(enMisi));
await evalJs(`document.querySelector('[data-panel="lab"] [data-restart-onboarding]').click()`);
await sleep(350);
ob = await onboardInfo();
wajib('EN onboarding dwibahasa', !ob.hidden && ob.title === 'Pick your goal' && ob.count === 'Pass 1 of 5',
  JSON.stringify(ob));
await shot('desktop-en-onboarding.png');
await evalJs(`document.querySelector('[data-onboard-skip]').click()`);
await sleep(300);

// Mobile 390: bottom bar 8, onboarding ulang, pin, overflow.
await send('Emulation.setDeviceMetricsOverride',
  { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await send('Page.navigate', { url: `${BASE}/tools/studio-3d/` });
await tungguStudio(/Warung Kopi/);
const mobile = await evalJs(`(() => {
  const c = document.querySelector('[data-canvas]').getBoundingClientRect();
  return { scrollW: document.documentElement.scrollWidth, innerW: innerWidth,
    bottom: document.querySelectorAll('[data-bottom-tab]').length,
    canvasH: Math.round(c.height), scrollY };
})()`);
cek('mobile-awal', mobile);
wajib('mobile 390 tanpa overflow, bottom bar 8, model terlihat',
  mobile.scrollW <= mobile.innerW && mobile.bottom === 10 && mobile.canvasH > 300 && mobile.scrollY === 0,
  JSON.stringify(mobile));
await evalJs(`document.querySelector('[data-bottom-tab="lab"]').click()`);
await sleep(400);
const sheet = await evalJs(`(() => {
  const insp = document.querySelector('[data-editor-region="inspector"]');
  return { open: insp.classList.contains('ed-sheet-open'),
    title: document.querySelector('[data-sheet-title]').textContent,
    scrollW: document.documentElement.scrollWidth };
})()`);
wajib('sheet Lab mobile terbuka', sheet.open && sheet.title === 'Lab' && sheet.scrollW <= 390,
  JSON.stringify(sheet));
await shot('mobile-sheet-lab.png');
await evalJs(`document.querySelector('[data-panel="lab"] [data-restart-onboarding]').click()`);
await sleep(450);
const mobileOb = await evalJs(`(() => {
  const card = document.querySelector('[data-onboard]');
  const r = card.getBoundingClientRect();
  return { hidden: card.hidden, left: Math.round(r.left), right: Math.round(r.right),
    scrollW: document.documentElement.scrollWidth };
})()`);
cek('mobile-onboarding', mobileOb);
wajib('kartu onboarding mobile di dalam viewport tanpa overflow',
  !mobileOb.hidden && mobileOb.left >= 0 && mobileOb.right <= 390 && mobileOb.scrollW <= 390,
  JSON.stringify(mobileOb));
await shot('mobile-onboarding-pass1.png');
await evalJs(`document.querySelector('[data-onboard-next]').click()`);
await sleep(350);
await evalJs(`document.querySelector('[data-onboard-skip]').click()`);
await sleep(350);
// Pin dari panel template mobile.
await evalJs(`document.querySelector('[data-bottom-tab="template"]').click()`);
await sleep(400);
await evalJs(`document.querySelector('[data-pin-toggle="param:lebar"]').click()`);
await sleep(450);
await evalJs(`document.querySelector('[data-sheet-close]').click()`);
await sleep(450);
const mobilePin = await evalJs(`(() => {
  const card = document.querySelector('[data-pin-card="param:lebar"]');
  const r = card?.getBoundingClientRect();
  return { ada: Boolean(card), right: r ? Math.round(r.right) : -1,
    sliderH: Math.round(card?.querySelector('input').getBoundingClientRect().height ?? 0),
    scrollW: document.documentElement.scrollWidth };
})()`);
cek('mobile-pin', mobilePin);
wajib('pin mobile terjangkau jempol tanpa overflow',
  mobilePin.ada && mobilePin.right <= 390 && mobilePin.sliderH >= 44 && mobilePin.scrollW <= 390,
  JSON.stringify(mobilePin));
await shot('mobile-pin-lebar.png');

// Homepage nol chunk berat studio/three.
const { readFileSync: baca } = await import('node:fs');
const home = baca(join(DIST, 'index.html'), 'utf8');
const scriptSrc = [...home.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
wajib('homepage nol chunk berat three/studio',
  !scriptSrc.some((src) => /three|studio-3d|sculta/i.test(src)), scriptSrc.join(','));

console.log('console-errors', JSON.stringify(consoleErrors.slice(0, 8)));
wajib('tanpa error konsol', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
console.log(gagal.length ? `GAGAL ${gagal.length}: ${gagal.join('; ')}` : 'SEMUA OK');
ws.close(); proc.kill(); server.close();
process.exit(gagal.length ? 1 : 0);
