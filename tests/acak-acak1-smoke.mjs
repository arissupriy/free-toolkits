// Smoke CDP Sprint ACAK-1: fondasi acak-pipeline belum punya
// halaman tool (lahir ACAK-2), jadi komponen terlihat dibuktikan
// di harness demo SEMENTARA yang tidak ter-ship (dibangkitkan ke
// ~/workspace/design-screenshots/ekspansi-fase5-acak1/harness/,
// di-bundle esbuild dari src/): chip editor tempelan + duplikat,
// saklar prefs persisten, konfeti canvas berhenti sendiri, mode
// presentasi hero + keluar Esc, ekspor gambar, 0 AudioContext
// sebelum gestur, 0 request eksternal, sentuh >=44/primer >=56
// terukur rendered, screenshot desktop + mobile 390 diperiksa
// mata. Jalankan: node tests/acak-acak1-smoke.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase5-acak1');
const HARNESS = join(SHOTS, 'harness');
mkdirSync(HARNESS, { recursive: true });
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');

// ---------- Harness demo (sementara, tidak ter-ship) ----------
writeFileSync(join(HARNESS, 'entry.mjs'), `
import { buatEditorChip, LABEL_SIMPAN_LOKAL } from ${JSON.stringify(join(ROOT, 'src/lib/acak-pipeline/daftar-nama.ts'))};
import { ledakkanKonfeti } from ${JSON.stringify(join(ROOT, 'src/lib/acak-pipeline/konfeti.ts'))};
import { buatSuara, buatSaklarPrefs, bacaPrefs } from ${JSON.stringify(join(ROOT, 'src/lib/acak-pipeline/suara.ts'))};
import { masukPresentasi } from ${JSON.stringify(join(ROOT, 'src/lib/acak-pipeline/presentasi.ts'))};
import { pilihPemenang, hasilDulu } from ${JSON.stringify(join(ROOT, 'src/lib/acak-pipeline/acak.ts'))};
import { unduhGambar, salinGambar, dukunganSalinGambar, namaBerkasHasil } from ${JSON.stringify(join(ROOT, 'src/lib/acak-pipeline/ekspor.ts'))};

const suara = buatSuara();
const editor = buatEditorChip(document.getElementById('editor'), {
  awal: ['Budi', 'Ani', 'Citra', 'Dedi'],
  onUbah: (nama) => { window.__nama = nama; },
});
window.__nama = editor.ambil();
document.getElementById('label-simpan').textContent = LABEL_SIMPAN_LOKAL;
const saklar = buatSaklarPrefs(document.getElementById('saklar'), {
  onUbah: (p) => { suara.aturBisu(!p.suara); },
});
const panggung = document.getElementById('panggung');
const hero = document.getElementById('hero');
let pegangan = null;
document.getElementById('btn-konfeti').addEventListener('click', async () => {
  suara.gestur();
  const nama = editor.ambil();
  if (nama.length < 2) return;
  await hasilDulu(
    () => pilihPemenang(nama),
    async (hasil) => {
      hero.textContent = hasil.item;
      suara.fanfare();
      window.__konfeti = ledakkanKonfeti({ aktif: saklar.ambil().konfeti });
    },
  );
});
document.getElementById('btn-presentasi').addEventListener('click', async () => {
  suara.gestur();
  pegangan = await masukPresentasi(panggung, {
    onKeluar: () => { window.__presentasiKeluar = true; },
  });
  window.__modePresentasi = pegangan.mode;
});
document.getElementById('btn-unduh').addEventListener('click', async () => {
  const canvas = document.createElement('canvas');
  canvas.width = 1200; canvas.height = 630;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 1200, 630);
  grad.addColorStop(0, '#db2777'); grad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1200, 630);
  ctx.fillStyle = '#fff'; ctx.font = '800 120px system-ui, sans-serif';
  ctx.fillText(hero.textContent, 80, 340, 1040);
  window.__unduh = await unduhGambar(canvas, namaBerkasHasil('pemenang-spin-wheel', 'png', hero.textContent));
  window.__salinDidukung = dukunganSalinGambar(navigator);
  window.__salin = await salinGambar(canvas);
});
window.__editor = editor;
window.__suara = suara;
window.__bacaPrefs = () => bacaPrefs(localStorage);
window.__siap = true;
`);
writeFileSync(join(HARNESS, 'index.html'), `<!doctype html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Harness ACAK-1 (sementara, tidak ter-ship)</title>
<style>
  *{box-sizing:border-box} body{margin:0;font-family:system-ui,sans-serif;background:#fff7fb;color:#2a1030}
  main{max-width:880px;margin:0 auto;padding:1.2rem 1rem 3rem;display:grid;gap:1.1rem}
  header{border-radius:1.2rem;padding:1.4rem;color:#fff;background:linear-gradient(135deg,#db2777,#f59e0b)}
  header h1{margin:0 0 .3rem;font-size:1.7rem} header p{margin:0;opacity:.95}
  section{background:#fff;border:1.5px solid #f3d9e8;border-radius:1.2rem;padding:1.1rem;display:grid;gap:.8rem}
  h2{margin:0;font-size:1.1rem} .kecil{font-size:.92rem;color:#6b5468;margin:0}
  #panggung{border-radius:1.2rem;padding:2.2rem 1rem;text-align:center;background:radial-gradient(120% 120% at 50% 0%,#3b0a2a,#12040f);color:#fff}
  #panggung .label{letter-spacing:.18em;font-size:.8rem;font-weight:800;opacity:.85}
  #hero{font-size:clamp(2.6rem,11vw,5.5rem);font-weight:850;line-height:1.05;margin:.4rem 0;overflow-wrap:anywhere}
  .aksi{display:flex;flex-wrap:wrap;gap:.6rem}
  .aksi button{min-height:56px;padding:.7rem 1.4rem;border-radius:999px;border:none;font:inherit;font-weight:800;cursor:pointer;color:#fff;background:linear-gradient(135deg,#db2777,#f59e0b)}
  .aksi button.sekunder{background:#fff;color:#9d174d;border:1.5px solid #f0b8d4}
  .acak-presentasi #panggung-isi{padding-top:12vh}
</style></head><body><main>
  <header><h1>Fondasi Acak, Permainan &amp; Kreator Sosial</h1>
  <p>Harness ACAK-1 — chip editor, konfeti, suara, presentasi, ekspor. Bukan halaman tool.</p></header>
  <section><h2>Daftar nama bersama</h2><div id="editor"></div>
  <p class="kecil" id="label-simpan"></p><div id="saklar"></div></section>
  <section><div id="panggung"><div id="panggung-isi">
    <div class="label">PEMENANG</div><div id="hero" class="acak-hero">Siap diacak</div>
  </div></div>
  <div class="aksi">
    <button id="btn-konfeti" type="button">Acak + konfeti</button>
    <button id="btn-presentasi" type="button" class="sekunder">Mode presentasi</button>
    <button id="btn-unduh" type="button" class="sekunder">Unduh gambar hasil</button>
  </div></section>
</main><script src="./bundle.js"></script></body></html>`);
await build({
  entryPoints: [join(HARNESS, 'entry.mjs')],
  outfile: join(HARNESS, 'bundle.js'),
  bundle: true, format: 'iife', logLevel: 'silent',
});

// ---------- Server + CDP ----------
const server = createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = join(HARNESS, pathname === '/' ? 'index.html' : pathname.slice(1));
  if (!existsSync(file)) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'Content-Type': file.endsWith('.js') ? 'text/javascript' : 'text/html' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const port = 10900 + Math.floor(Math.random() * 200);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, '--window-size=1280,900', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('devtools timeout')), 20000);
  proc.stderr.on('data', (d) => { if (String(d).includes('DevTools listening')) { clearTimeout(to); res(); } });
});
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0; const pending = new Map();
const requests = []; const consoleErrors = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Network.requestWillBeSent') requests.push(m.params.request.url);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    consoleErrors.push(JSON.stringify(m.params.args).slice(0, 200));
  }
  if (m.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 300));
  }
};
const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function evalJs(expr) {
  const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) throw new Error('eval: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 700));
  return res.result?.result?.value;
}
async function waitFor(expr, timeout = 15000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if (await evalJs(`Boolean(${expr})`)) return true; await sleep(200); }
  throw new Error('timeout: ' + label);
}
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
// Instrumentasi: hitung AudioContext yang lahir (harus 0 sebelum gestur).
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `window.__audioCtx = 0;
    const Asli = window.AudioContext;
    if (Asli) window.AudioContext = function(...a){ window.__audioCtx++; return new Asli(...a); };`,
});
async function setViewport(w, h) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: w < 600 ? 2 : 1, mobile: w < 600 });
  await sleep(450);
}
async function shot(name) {
  const res = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, name), Buffer.from(res.result.data, 'base64'));
  console.log('  screenshot', name);
}
const results = [];
function check(name, ok, detail = '') {
  results.push(ok);
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) process.exitCode = 1;
}

await setViewport(1280, 900);
await send('Page.navigate', { url: BASE + '/' });
await waitFor('window.__siap === true', 15000, 'harness siap');

check('0 AudioContext sebelum gestur', await evalJs('window.__audioCtx') === 0);
check('chip awal ter-render 4', await evalJs(`document.querySelectorAll('.acak-chip').length`) === 4);

// Tempelan spreadsheet + duplikat lewat UI nyata.
await evalJs(`(() => {
  const ta = document.querySelector('.acak-daftar textarea');
  ta.value = 'Eka\\tFajar\\nBudi\\n\\nGita, Hadi';
  document.querySelector('.acak-daftar-aksi .acak-primer').click();
})()`);
await sleep(300);
const nama = await evalJs('window.__nama');
check('tempelan kolom/koma terurai', JSON.stringify(nama) === JSON.stringify(
  ['Budi', 'Ani', 'Citra', 'Dedi', 'Eka', 'Fajar', 'Budi', 'Gita', 'Hadi']), nama.join(','));
const status = await evalJs(`document.querySelector('.acak-daftar-status').textContent`);
check('status jujur: kosong + duplikat berpeluang berlipat',
  /1 baris kosong/.test(status) && /Duplikat: Budi ×2/.test(status) && /berlipat/.test(status), status.trim());
check('chip duplikat ditandai', await evalJs(`document.querySelectorAll('.acak-chip-duplikat').length`) === 2);

// Sentuh terukur rendered.
const sentuh = await evalJs(`(() => {
  const ukur = (sel) => [...document.querySelectorAll(sel)].map((el) => {
    const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)];
  });
  return {
    chip: ukur('.acak-chip'), hapus: ukur('.acak-chip button'),
    aksi: ukur('.acak-daftar-aksi button'), saklar: ukur('.acak-saklar button'),
    primer: ukur('#btn-konfeti'),
  };
})()`);
check('chip >=44px tinggi', sentuh.chip.every(([, h]) => h >= 44), JSON.stringify(sentuh.chip[0]));
check('tombol hapus chip 44x44', sentuh.hapus.every(([w, h]) => w >= 44 && h >= 44), JSON.stringify(sentuh.hapus[0]));
check('aksi editor >=52px', sentuh.aksi.every(([, h]) => h >= 52), JSON.stringify(sentuh.aksi));
check('saklar prefs >=44px', sentuh.saklar.every(([, h]) => h >= 44), JSON.stringify(sentuh.saklar));
check('primer Acak >=56px', sentuh.primer[0][1] >= 56, JSON.stringify(sentuh.primer[0]));

await shot('desktop-chip-editor.png');

// Saklar bisu persisten.
await evalJs(`document.querySelectorAll('.acak-saklar button')[0].click()`);
await sleep(200);
check('bisu diingat free.acak.prefs.v1',
  await evalJs(`window.__bacaPrefs().suara`) === false
  && (await evalJs(`localStorage.getItem('free.acak.prefs.v1')`)).includes('"suara":false'));
await evalJs(`document.querySelectorAll('.acak-saklar button')[0].click()`); // nyalakan lagi
await sleep(200);

// Acak + konfeti (gestur): pemenang hero dari daftar, canvas konfeti hidup lalu mati sendiri.
await evalJs(`document.getElementById('btn-konfeti').click()`);
await sleep(650);
const hero = await evalJs(`document.getElementById('hero').textContent`);
check('pemenang hero dari daftar', nama.includes(hero), hero);
check('AudioContext lahir sesudah gestur', await evalJs('window.__audioCtx') >= 1);
const konfetiHidup = await evalJs(`(() => {
  const c = document.querySelector('canvas[aria-hidden="true"]');
  return c ? getComputedStyle(c).pointerEvents : null;
})()`);
check('konfeti canvas pointer-events none (tak memblokir)', konfetiHidup === 'none', String(konfetiHidup));
await shot('desktop-konfeti-hero.png');
await waitFor(`!document.querySelector('canvas[aria-hidden="true"]')`, 8000, 'konfeti berhenti sendiri');
check('konfeti berhenti + terhapus sendiri', true);

// Ekspor gambar.
await evalJs(`document.getElementById('btn-unduh').click()`);
await waitFor('window.__unduh !== undefined', 8000, 'unduh selesai');
check('unduh PNG hasil berhasil', await evalJs('window.__unduh') === true);
console.log('  salin gambar didukung:', await evalJs('window.__salinDidukung'),
  '· hasil salin:', await evalJs('window.__salin'));

// Presentasi: masuk, tombol keluar >=56, Esc keluar.
await evalJs(`document.getElementById('btn-presentasi').click()`);
await waitFor('window.__modePresentasi', 8000, 'presentasi masuk');
const mode = await evalJs('window.__modePresentasi');
const keluarUkuran = await evalJs(`(() => {
  const b = document.querySelector('.acak-keluar-presentasi');
  if (!b) return null; const r = b.getBoundingClientRect();
  return [Math.round(r.width), Math.round(r.height)];
})()`);
check('mode presentasi masuk (fullscreen/panggung)', ['fullscreen', 'panggung'].includes(mode), mode);
check('tombol keluar presentasi >=56px', keluarUkuran && keluarUkuran[1] >= 56, JSON.stringify(keluarUkuran));
check('tombol keluar di dalam elemen panggung (tampil di fullscreen sejati)',
  await evalJs(`document.getElementById('panggung').contains(document.querySelector('.acak-keluar-presentasi'))`));
await shot('desktop-presentasi.png');
await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape' });
await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape' });
await sleep(600);
check('Esc keluar presentasi + bersih',
  await evalJs(`window.__presentasiKeluar === true && !document.querySelector('.acak-keluar-presentasi')`));

// Mobile 390: overflow + screenshot keadaan terisi.
await setViewport(390, 844);
await sleep(400);
const overflow = await evalJs('document.documentElement.scrollWidth');
check('mobile 390 tanpa meluber', overflow <= 390, `scrollWidth=${overflow}`);
await shot('mobile-chip-editor.png');
await evalJs(`document.getElementById('btn-konfeti').click()`);
await sleep(650);
await shot('mobile-konfeti-hero.png');

const eksternal = requests.filter((u) => !u.startsWith(BASE) && !u.startsWith('data:') && !u.startsWith('blob:'));
check('0 request eksternal', eksternal.length === 0, eksternal.join(', ') || `${requests.length} request lokal`);
check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));

console.log(`\n${results.filter(Boolean).length}/${results.length} cek smoke lulus; screenshot di ${SHOTS}`);
ws.close(); proc.kill(); server.close();
