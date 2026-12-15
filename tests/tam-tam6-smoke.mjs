// Smoke CDP TAM-6: diagram-mermaid + graphviz di dist.
// Render contoh, chip contoh/tema/engine, sintaks rusak
// pratinjau valid utuh + baris ditandai, ELK ditolak,
// label berbahaya tidak menyuntik, zoom tombol, unduh
// SVG/PNG asli, salin kode, sentuh >=44/primer >=52,
// overflow 390, 0 console error, 0 request eksternal.
// Screenshot ke ~/workspace/design-screenshots/ekspansi-fase6-tam6/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR
  || join(process.env.HOME, 'workspace/design-screenshots/ekspansi-fase6-tam6');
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
const port = 12100 + Math.floor(Math.random() * 200);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu',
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
    await sleep(200);
  }
  throw new Error('timeout: ' + label);
}
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__salin = null; window.__unduh = null;
  try {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: (t) => { window.__salin = t; return Promise.resolve(); } },
    });
  } catch { /* clipboard asli */ }
  const origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.download) {
      window.__unduh = { nama: this.download, href: this.href };
      return;
    }
    return origClick.call(this);
  };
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
  await sleep(800);
}
async function shots(name, rootSel, gulirSel) {
  await setViewport(390, 844);
  await evalJs(
    `(() => { const e = document.querySelector('${rootSel} ${gulirSel}');
       window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 110); })()`);
  await sleep(500);
  let cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-mobile.png`), Buffer.from(cap.result.data, 'base64'));
  await setViewport(1280, 900);
  await evalJs(
    `(() => { const e = document.querySelector('${rootSel} ${gulirSel}');
       window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 110); })()`);
  await sleep(500);
  cap = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}-desktop.png`), Buffer.from(cap.result.data, 'base64'));
  console.log(`  screenshot ${name}-mobile.png + ${name}-desktop.png`);
  await setViewport(390, 844);
}
const klik = (sel) => evalJs(`document.querySelector('${sel}').click()`);
const teks = (sel) => evalJs(
  `document.querySelector('${sel}')?.textContent?.trim() ?? ''`);
const aturNilai = (sel, nilai) => evalJs(`(() => {
  const e = document.querySelector('${sel}');
  e.value = ${JSON.stringify(nilai)};
  e.dispatchEvent(new Event('input', { bubbles: true }));
  return e.value;
})()`);
const overflow390 = () => evalJs(`document.documentElement.scrollWidth <= 391`);
async function sentuhAudit(rootSel, primerAwal) {
  const daftar = await evalJs(
    `[...document.querySelectorAll(
       '${rootSel} button, ${rootSel} select, ${rootSel} input[type="range"],'
       + ' ${rootSel} label.tw-unggah, ${rootSel} label.qr-unggah,'
       + ' ${rootSel} input[type="number"], ${rootSel} input[type="text"]')]
       .filter((b) => !b.hidden && b.getBoundingClientRect().height > 0
         && b.offsetParent !== null)
       .map((b) => ({ teks: (b.textContent || b.value || '').trim().slice(0, 34),
         tinggi: Math.round(b.getBoundingClientRect().height) }))`);
  const kecil = daftar.filter((b) => b.tinggi < 44);
  return {
    daftar, kecil,
    ok: kecil.length === 0
      && primerAwal.every((p) =>
        daftar.some((b) => b.teks.startsWith(p) && b.tinggi >= 52)),
  };
}

const unduhInfo = () => evalJs(`(async () => {
  if (!window.__unduh) return null;
  const r = await fetch(window.__unduh.href);
  const b = await r.blob();
  const buf = new Uint8Array(await b.arrayBuffer());
  return { nama: window.__unduh.nama, ukuran: b.size, tipe: b.type,
    awal: String.fromCharCode(...buf.slice(0, 8)) };
})()`);

try {
  // ---- Mermaid ----
  await goto('/tools/diagram-mermaid/', '[data-file-tool="diagram-mermaid"]');
  await waitFor(`document.querySelector('[data-mm-canvas] svg')`, 30000, 'mermaid svg');
  check('mermaid contoh flowchart ter-render', true, await teks('[data-mm-stat]'));
  check('mermaid unduh berlabel ukuran', /Unduh diagram\.svg · \d+ KB/.test(await teks('[data-mm-unduh-svg]')), await teks('[data-mm-unduh-svg]'));
  await evalJs(`[...document.querySelectorAll('[data-mm-contoh] button')].find(b=>b.textContent==='Sequence').click()`);
  await waitFor(`document.querySelector('[data-mm-kode]').value.includes('sequenceDiagram') && document.querySelector('[data-mm-canvas] svg')`, 30000, 'sequence');
  await sleep(900);
  check('mermaid chip Sequence render', (await teks('[data-mm-status]')).includes('ter-render'));
  await klik('[data-mm-tema="dark"]'); await sleep(1200);
  check('mermaid tema gelap render', Boolean(await evalJs(`document.querySelector('[data-mm-canvas] svg')`)));
  const svgSebelum = await evalJs(`document.querySelector('[data-mm-canvas]').innerHTML.length`);
  await aturNilai('[data-mm-kode]', 'flowchart TD\n  A -->');
  await waitFor(`!document.querySelector('[data-mm-warn]').hidden`, 30000, 'error mermaid');
  check('mermaid sintaks rusak: peringatan + pratinjau valid utuh',
    (await evalJs(`document.querySelector('[data-mm-canvas]').innerHTML.length`)) === svgSebelum,
    await teks('[data-mm-warn]'));
  await aturNilai('[data-mm-kode]', "%%{init: {'flowchart': {'layout': 'elk'}}}%%\nflowchart TD\n A-->B");
  await waitFor(`document.querySelector('[data-mm-warn]').textContent.includes('ELK tidak ditawarkan')`, 30000, 'elk ditolak');
  check('mermaid ELK ditolak berpesan', true);
  await aturNilai('[data-mm-kode]', 'flowchart TD\n  A["<img src=x onerror=alert(1)>"] --> B["aman"]');
  await sleep(1800);
  check('mermaid label berbahaya tidak menyuntik',
    !(await evalJs(`Boolean(document.querySelector('[data-mm-canvas] img, [data-mm-canvas] script, [data-mm-canvas] foreignObject'))`)));
  await klik('[data-mm-zoom-in]');
  check('mermaid zoom tombol', (await teks('[data-mm-zoomval]')) !== '100%', await teks('[data-mm-zoomval]'));
  await klik('[data-mm-fit]');
  await evalJs(`window.__unduh=null`); await klik('[data-mm-unduh-svg]');
  let u = await unduhInfo();
  check('mermaid unduh SVG asli', u?.nama === 'diagram.svg' && u.ukuran > 500, JSON.stringify(u));
  await evalJs(`window.__unduh=null`); await klik('[data-mm-unduh-png]'); await sleep(1200);
  u = await unduhInfo();
  check('mermaid unduh PNG asli', u?.nama === 'diagram.png' && u.ukuran > 1000, JSON.stringify(u));
  await klik('[data-mm-salin]');
  check('mermaid salin kode', (await evalJs(`window.__salin`))?.includes('flowchart'));
  await aturNilai('[data-mm-kode]', 'flowchart TD\n  Mulai([Mulai]) --> Cek{Valid?}\n  Cek -- Ya --> Simpan[Simpan]\n  Cek -- Tidak --> Mulai\n  Simpan --> Selesai([Selesai])');
  await sleep(1500);
  let audit = await sentuhAudit('[data-file-tool="diagram-mermaid"]', ['Unduh diagram.svg', 'Unduh diagram.png']);
  check('mermaid sentuh >=44 primer >=52', audit.ok, JSON.stringify(audit.kecil));
  await setViewport(390, 844);
  check('mermaid overflow 390 nol', await overflow390());
  await klik('[data-mm-tema="default"]'); await sleep(1200);
  await klik('[data-mm-tab="pratinjau"]'); await sleep(400);
  await shots('diagram-mermaid', '[data-file-tool="diagram-mermaid"]', '[data-mm-stage]');

  // ---- Graphviz ----
  await goto('/tools/graphviz/', '[data-file-tool="graphviz"]');
  await waitFor(`document.querySelector('[data-gv-canvas] svg')`, 60000, 'graphviz svg');
  check('graphviz contoh dependensi ter-render (worker)', true, await teks('[data-gv-stat]'));
  for (const e of ['neato', 'fdp', 'circo', 'twopi', 'dot']) {
    await klik(`[data-gv-engine="${e}"]`); await sleep(1000);
    check(`graphviz engine ${e}`, (await teks('[data-gv-status]')).includes(e));
  }
  await evalJs(`[...document.querySelectorAll('[data-gv-contoh] button')].find(b=>b.textContent==='State machine').click()`);
  await sleep(1200);
  check('graphviz chip State machine', Boolean(await evalJs(`document.querySelector('[data-gv-canvas] svg')`)));
  const gvSebelum = await evalJs(`document.querySelector('[data-gv-canvas]').innerHTML.length`);
  await aturNilai('[data-gv-kode]', 'digraph { a -> }');
  await waitFor(`!document.querySelector('[data-gv-warn]').hidden`, 30000, 'error gv');
  check('graphviz sintaks rusak: peringatan + pratinjau utuh',
    (await evalJs(`document.querySelector('[data-gv-canvas]').innerHTML.length`)) === gvSebelum,
    await teks('[data-gv-warn]'));
  await aturNilai('[data-gv-kode]', 'digraph { a [label="x", URL="https://evil.example"]; a -> b; }');
  await sleep(1500);
  check('graphviz URL eksternal dibuang sanitasi',
    !(await evalJs(`document.querySelector('[data-gv-canvas]').innerHTML.includes('evil.example')`)));
  await klik('[data-gv-zoom-out]');
  check('graphviz zoom tombol', (await teks('[data-gv-zoomval]')) !== '100%');
  await klik('[data-gv-fit]');
  await evalJs(`window.__unduh=null`); await klik('[data-gv-unduh-svg]');
  u = await unduhInfo();
  check('graphviz unduh SVG asli', u?.nama === 'diagram.svg' && u.ukuran > 300, JSON.stringify(u));
  await evalJs(`window.__unduh=null`); await klik('[data-gv-unduh-png]'); await sleep(1200);
  u = await unduhInfo();
  check('graphviz unduh PNG asli', u?.nama === 'diagram.png' && u.ukuran > 1000, JSON.stringify(u));
  await klik('[data-gv-salin]');
  check('graphviz salin DOT', (await evalJs(`window.__salin`))?.includes('digraph'));
  await setViewport(1280, 900);
  audit = await sentuhAudit('[data-file-tool="graphviz"]', ['Unduh diagram.svg', 'Unduh diagram.png']);
  check('graphviz sentuh >=44 primer >=52', audit.ok, JSON.stringify(audit.kecil));
  await setViewport(390, 844);
  check('graphviz overflow 390 nol', await overflow390());
  await evalJs(`[...document.querySelectorAll('[data-gv-contoh] button')].find(b=>b.textContent==='Dependensi').click()`); await sleep(1200);
  await klik('[data-gv-tab="pratinjau"]'); await sleep(400);
  await shots('graphviz', '[data-file-tool="graphviz"]', '[data-gv-stage]');

  check('0 console error', consoleErrors.length === 0, consoleErrors.join(' | '));
  check('0 request eksternal', externalReqs.length === 0, externalReqs.join(' | '));
} finally {
  console.log(`\n${results.filter(Boolean).length}/${results.length} smoke lolos`);
  try { ws.close(); } catch {}
  proc.kill(); server.close();
}
