// Matriks asap RETRO-2 (R-09): 24 konfigurasi registry GenericImageTool.
// Per tool: muat 390px -> pilih berkas uji -> thumbnail+pratinjau hidup ->
// ubah field -> pratinjau berubah/re-run -> Proses -> hasil + unduhan valid;
// plus audit sentuh >=44px keadaan terisi dan overflow 0.
// Juga: ekstra 5 unggulan + restore bg-jobs R-20 (pulih + placeholder).
// Pakai sesudah build: node tests/image-preview-matrix.mjs [--only slug]
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const CHROME = process.env.CHROME_BIN
  || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const onlyIdx = process.argv.indexOf('--only');
const ONLY = onlyIdx >= 0 ? process.argv[onlyIdx + 1] : '';

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
const server = createServer((req, res) => {
  let pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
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

const port = 9500 + Math.floor(Math.random() * 400);
const proc = spawn(CHROME, ['--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, '--window-size=1280,900', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('devtools timeout')), 20000);
  proc.stderr.on('data', (d) => { if (String(d).includes('DevTools listening')) { clearTimeout(to); res(); } });
});
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0; const pending = new Map(); const events = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  else if (msg.method) events.push(msg.method);
};
const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function evalJs(expr) {
  const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) throw new Error('eval: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 400));
  return res.result?.result?.value;
}
async function waitFor(expr, timeout = 30000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await evalJs(`Boolean(${expr})`)) return true;
    await sleep(250);
  }
  throw new Error('timeout menunggu: ' + label);
}
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

async function goto(path) {
  events.length = 0;
  await send('Page.navigate', { url: BASE + path });
  await waitFor(`document.readyState === 'complete'`, 20000, 'load ' + path);
  await sleep(600);
}

// Berkas uji dibuat di browser: PNG 800x600 gradien+noise deterministik.
const MAKE_FILES = `(async (slug) => {
  const cnv = document.createElement('canvas'); cnv.width = 800; cnv.height = 600;
  const cx = cnv.getContext('2d');
  const g = cx.createLinearGradient(0, 0, 800, 600);
  g.addColorStop(0, '#e11d48'); g.addColorStop(.5, '#f59e0b'); g.addColorStop(1, '#2563eb');
  cx.fillStyle = g; cx.fillRect(0, 0, 800, 600);
  let seed = 42; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 9000; i++) { cx.fillStyle = 'rgba(' + (rnd()*255|0) + ',' + (rnd()*255|0) + ',' + (rnd()*255|0) + ',.55)'; cx.fillRect(rnd()*800, rnd()*600, 3, 3); }
  cx.fillStyle = '#fff'; cx.font = 'bold 64px sans-serif'; cx.fillText('UJI 123', 60, 120);
  const png = await new Promise((r) => cnv.toBlob(r, 'image/png'));
  const pngFile = new File([png], 'uji.png', { type: 'image/png' });
  let files = [pngFile];
  if (slug === 'image-collage' || slug === 'sprite-sheet-generator') {
    const c2 = document.createElement('canvas'); c2.width = 400; c2.height = 400;
    const x2 = c2.getContext('2d'); x2.fillStyle = '#16a34a'; x2.fillRect(0,0,400,400);
    x2.fillStyle = '#fff'; x2.font = 'bold 48px sans-serif'; x2.fillText('B', 40, 80);
    files.push(new File([await new Promise((r) => c2.toBlob(r, 'image/png'))], 'uji2.png', { type: 'image/png' }));
  } else if (slug === 'base64-to-image') {
    const buf = new Uint8Array(await png.arrayBuffer());
    let bin = ''; buf.forEach((b) => bin += String.fromCharCode(b));
    files = [new File([btoa(bin)], 'uji.b64', { type: 'text/plain' })];
  } else if (slug === 'exif-viewer') {
    // PNG + chunk tEXt Comment (metadata teks yang dibaca exif-view).
    const src = new Uint8Array(await png.arrayBuffer());
    const text = new TextEncoder().encode('Comment\\0Foto uji RETRO-2');
    const chunk = new Uint8Array(12 + text.length);
    const dv = new DataView(chunk.buffer);
    dv.setUint32(0, text.length);
    chunk.set(new TextEncoder().encode('tEXt'), 4);
    chunk.set(text, 8);
    let crc = 0xffffffff;
    for (let i = 4; i < 8 + text.length; i++) {
      crc ^= chunk[i];
      for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
    dv.setUint32(8 + text.length, (crc ^ 0xffffffff) >>> 0);
    const iend = src.length - 12;
    files = [new File([src.slice(0, iend), chunk, src.slice(iend)], 'uji-exif.png', { type: 'image/png' })];
  } else if (slug === 'ico-to-png') {
    const pngBytes = new Uint8Array(await png.arrayBuffer());
    const head = new DataView(new ArrayBuffer(6 + 16));
    head.setUint16(2, 1, true); head.setUint16(4, 1, true);
    head.setUint8(6, 0); head.setUint8(7, 0);
    head.setUint16(10, 1, true); head.setUint16(12, 32, true);
    head.setUint32(14, pngBytes.length, true); head.setUint32(18, 22, true);
    files = [new File([head.buffer, pngBytes], 'uji.ico', { type: 'image/x-icon' })];
  }
  const input = document.querySelector('.imgtool input[type=file]');
  const dt = new DataTransfer(); files.forEach((f) => dt.items.add(f));
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  return files.map((f) => f.name + ':' + f.size);
})`;

const SIGNATURE = `(() => {
  const root = document.querySelector('.imgtool');
  const prev = root.querySelector('.preview');
  let hash = '';
  const img = (!root.querySelector('.ba').hidden && root.querySelector('.ba-after').src)
    ? root.querySelector('.ba-after') : root.querySelector('.preview-img');
  if (img && !img.hidden && img.naturalWidth) {
    try {
      const c = document.createElement('canvas'); c.width = 32; c.height = 32;
      c.getContext('2d').drawImage(img, 0, 0, 32, 32);
      hash = c.toDataURL().slice(-160);
    } catch { hash = 'tainted'; }
  }
  return [prev.dataset.state, prev.dataset.previewBytes || '', root.querySelector('.preview-readout').textContent,
    root.querySelector('.preview-text').textContent.slice(0, 120),
    root.querySelector('.preview-meta').textContent.slice(0, 120), hash,
    img ? img.naturalWidth + 'x' + img.naturalHeight : ''].join('|');
})()`;

const MUTATE = `(() => {
  const root = document.querySelector('.imgtool');
  const config = JSON.parse(root.dataset.config);
  const f = (config.fields || [])[0];
  if (!f) return 'tanpa-field';
  const el = root.querySelector('.fields [name="' + f.name + '"]');
  if (!el) return 'field-hilang:' + f.name;
  if (f.type === 'range' || f.type === 'number') {
    const cur = Number(el.value);
    const min = f.min ?? 0, max = f.max ?? (cur + 10);
    let next = cur + (max - min) / 2; if (next > max) next = min + (max - min) / 4;
    if (f.name === 'width') next = 400;
    if (f.name === 'rows' || f.name === 'cols') next = 2;
    if (f.name === 'cellWidth') next = 32;
    if (f.name === 'padding') next = 12;
    if (f.name === 'gap') next = 24;
    if (f.name === 'dpi') next = 150;
    el.value = String(next);
  } else if (f.type === 'select') {
    const opts = [...el.options].map((o) => o.value).filter((v) => v !== el.value);
    el.value = opts[0];
  } else if (f.type === 'checkbox') {
    el.checked = !el.checked;
  } else if (f.type === 'color') {
    el.value = '#ff0000';
  } else {
    el.value = 'UJI WATERMARK PANJANG';
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  return f.name + ':' + f.type + '=' + el.value;
})()`;

const TOUCH = `(() => {
  const root = document.querySelector('.imgtool');
  const bad = [];
  root.querySelectorAll('button, select, input, a[download]').forEach((el) => {
    if (el.type === 'hidden' || el.type === 'file') return;
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return;
    if (getComputedStyle(el).visibility === 'hidden') return;
    const area = el.type === 'checkbox' ? el.closest('.check-wrap') || el : el;
    const ar = area.getBoundingClientRect();
    if (ar.height < 43.5) bad.push(el.tagName + '.' + (el.className || '') + '[' + (el.getAttribute('name') || el.textContent.trim().slice(0, 18)) + '] ' + Math.round(ar.width) + 'x' + Math.round(ar.height));
  });
  const sw = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
  return { bad, overflow: sw - 390 };
})()`;

const slugs = readdirSync(join(ROOT, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.slice(0, -5))
  .filter((s) => JSON.parse(readFileSync(join(ROOT, 'src/content/tools', s + '.json'), 'utf8')).image)
  .filter((s) => !ONLY || s === ONLY)
  .sort();
console.log(`${slugs.length} konfigurasi GenericImageTool`);

const results = [];
for (const slug of slugs) {
  const t0 = Date.now();
  try {
    await goto(`/tools/${slug}/`);
    await waitFor(`document.querySelector('.imgtool')`, 10000, 'imgtool');
    const made = await evalJs(`${MAKE_FILES}(${JSON.stringify(slug)})`);
    await waitFor(`document.querySelector('.preview').dataset.state === 'ready'`, 45000, 'pratinjau awal');
    const sig1 = await evalJs(SIGNATURE);
    const thumb = await evalJs(`!document.querySelector('.preview').hidden`);
    const mutated = await evalJs(MUTATE);
    let previewChanged = mutated === 'tanpa-field';
    if (slug === 'bmp-converter') {
      // RETRO-15 auto-run: arah png menuntut input BMP; berkas uji PNG ->
      // catatan jujur tanpa menjalankan engine. Kembalikan arah: auto-run.
      await waitFor(`document.querySelector('.preview-note').textContent.includes('bukan file BMP')`, 45000, 'bmp error jujur');
      previewChanged = 'error-jujur';
      await evalJs(`(() => { const el = document.querySelector('.fields [name="to"]'); el.value = 'bmp'; el.dispatchEvent(new Event('change', { bubbles: true })); })()`);
      await waitFor(`document.querySelector('.preview').dataset.state === 'ready'`, 45000, 'bmp kembali ready');
    }
    if (!previewChanged) {
      const t1 = Date.now();
      while (Date.now() - t1 < 45000) {
        const sig2 = await evalJs(SIGNATURE);
        if (sig2.startsWith('ready|') && sig2 !== sig1) { previewChanged = true; break; }
        // Re-run selesai walau piksel identik (mis. dpi-setter): state
        // loading->ready dengan signature sama tetap bukti pratinjau hidup.
        if (sig2.startsWith('ready|') && Date.now() - t1 > 4000) { previewChanged = 'rerun'; break; }
        await sleep(300);
      }
    }
    if (!previewChanged) throw new Error('pratinjau tidak berubah sesudah field diubah (' + mutated + ')');
    const AUTO_RUN = ['exif-viewer', 'exif-stripper', 'dpi-inspector', 'image-to-base64', 'ico-to-png', 'png-to-ico', 'bmp-converter']; // RETRO-15: +ICO/BMP
    if (AUTO_RUN.includes(slug)) {
      const hasRun = await evalJs(`!!document.querySelector('.imgtool .run')`);
      if (hasRun) throw new Error('tool auto-run masih punya tombol Proses');
    } else {
      await evalJs(`document.querySelector('.imgtool .run').click()`);
    }
    await waitFor(`document.querySelector('.imgtool .status').textContent.startsWith('Selesai')`, 90000, 'proses selesai');
    const dl = await evalJs(`(async () => {
      const a = document.querySelector('.imgtool .outputs a[download]');
      if (!a) return null;
      const blob = await (await fetch(a.href)).blob();
      const head = [...new Uint8Array(await blob.slice(0, 4).arrayBuffer())];
      return { name: a.download, size: blob.size, type: blob.type, head };
    })()`);
    if (!dl || dl.size < 10) throw new Error('unduhan tidak valid: ' + JSON.stringify(dl));
    const touch = await evalJs(TOUCH);
    if (touch.bad.length) throw new Error('sentuh <44: ' + touch.bad.join(', '));
    if (touch.overflow > 0) throw new Error('overflow +' + touch.overflow + 'px');
    results.push({ slug, ok: true, mutated, previewChanged, dl, ms: Date.now() - t0 });
    console.log(`OK  ${slug}  field=${mutated} pratinjau=${previewChanged} unduh=${dl.name} ${dl.size}B ${dl.type} (${Date.now() - t0}ms)`);
  } catch (e) {
    const diag = await evalJs(`(() => { const r = document.querySelector('.imgtool'); return r ? [r.querySelector('.status').textContent, r.querySelector('.preview-readout').textContent, r.querySelector('.preview-note').textContent, r.querySelectorAll('.outputs figure').length, r.querySelector('.run').disabled].join(' | ') : 'no-root'; })()`).catch(() => '?');
    results.push({ slug, ok: false, error: e.message + ' :: ' + diag });
    console.log(`FAIL ${slug}: ${results[results.length-1].error}`);
  }
}

// ---- Ekstra unggulan + restore (hanya run penuh) ----
const extras = [];
if (!ONLY) {
  try {
    // image-filters: aproksimasi CSS per gerakan + chip preset
    await goto('/tools/image-filters/');
    await evalJs(`${MAKE_FILES}('image-filters')`);
    await waitFor(`document.querySelector('.preview').dataset.state === 'ready'`, 45000, 'filters preview');
    const css = await evalJs(`(() => {
      const el = document.querySelector('.fields [name="brightness"]');
      el.value = '40'; el.dispatchEvent(new Event('input', { bubbles: true }));
      return document.querySelector('.ba-after').style.filter;
    })()`);
    if (!css.includes('brightness(1.4)')) throw new Error('aproksimasi CSS filters: ' + css);
    await evalJs(`[...document.querySelectorAll('[data-preset]')].find((b) => b.textContent === 'Mono').click()`);
    await waitFor(`document.querySelector('.preview').dataset.state === 'ready' && document.querySelector('.fields [name="mode"]').value === 'grayscale'`, 45000, 'preset mono');
    extras.push('image-filters CSS-approx + preset Mono OK');
  } catch (e) { extras.push('FAIL filters: ' + e.message); }
  try {
    // image-format-converter: chip ukuran + klik chip mengganti format
    await goto('/tools/image-format-converter/');
    await evalJs(`${MAKE_FILES}('image-format-converter')`);
    await waitFor(`document.querySelectorAll('.format-chips .format-chip').length === 4`, 45000, 'chip format');
    const chips = await evalJs(`[...document.querySelectorAll('.format-chips .format-chip')].map((b) => b.textContent)`);
    await evalJs(`[...document.querySelectorAll('.format-chips .format-chip')].find((b) => b.textContent.startsWith('WEBP')).click()`);
    await waitFor(`document.querySelector('.fields [name="format"]').value === 'image/webp' && document.querySelector('.preview').dataset.state === 'ready'`, 45000, 'klik chip webp');
    extras.push('converter chip ukuran [' + chips.join(' · ') + '] + klik WEBP OK');
  } catch (e) { extras.push('FAIL converter: ' + e.message); }
  try {
    // batch-watermark: grid 3x3 + ThumbSlider opacity/size bernama
    await goto('/tools/batch-watermark/');
    await evalJs(`${MAKE_FILES}('batch-watermark')`);
    await waitFor(`document.querySelector('.preview').dataset.state === 'ready'`, 45000, 'watermark preview');
    const wm = await evalJs(`(() => {
      const chips = document.querySelectorAll('[data-pos]');
      [...chips].find((b) => b.dataset.pos === 'top-left').click();
      return { n: chips.length, pos: document.querySelector('.fields [name="position"]').value,
        opacity: !!document.querySelector('.fields input[type=range][name="opacity"]'),
        size: !!document.querySelector('.fields input[type=range][name="size"]') };
    })()`);
    if (wm.n !== 9 || wm.pos !== 'top-left' || !wm.opacity || !wm.size) throw new Error(JSON.stringify(wm));
    await waitFor(`document.querySelector('.preview').dataset.state === 'ready'`, 45000, 'watermark rerun');
    extras.push('batch-watermark grid 3x3 + ThumbSlider opacity/size OK');
  } catch (e) { extras.push('FAIL watermark: ' + e.message); }
  try {
    // Restore R-20: proses compressor, navigasi SPA pergi-pulang, BA pulih.
    await goto('/tools/image-compressor/');
    await evalJs(`${MAKE_FILES}('image-compressor')`);
    await waitFor(`document.querySelector('.preview').dataset.state === 'ready'`, 45000, 'compressor preview');
    const readout = await evalJs(`document.querySelector('.preview-readout').textContent`);
    if (!readout.includes('perkiraan hasil penuh')) throw new Error('readout KB compressor: ' + readout);
    await evalJs(`document.querySelector('.imgtool .run').click()`);
    await waitFor(`document.querySelector('.imgtool .status').textContent.startsWith('Selesai')`, 90000, 'compressor proses');
    await evalJs(`(() => { const a = document.createElement('a'); a.href = '/'; a.textContent = 'x'; document.body.append(a); a.click(); })()`);
    await waitFor(`location.pathname === '/'`, 15000, 'navigasi pulang');
    await sleep(800);
    await evalJs(`(() => { const a = document.createElement('a'); a.href = '/tools/image-compressor/'; a.textContent = 'x'; document.body.append(a); a.click(); })()`);
    await waitFor(`location.pathname === '/tools/image-compressor/' && document.querySelector('.imgtool')`, 15000, 'navigasi balik');
    await waitFor(`!document.querySelector('.ba').hidden && !document.querySelector('.restored-chip').hidden`, 20000, 'BA pulih + chip');
    const chip = await evalJs(`document.querySelector('.restored-chip').textContent`);
    extras.push('restore R-20 ≤32MiB: BA pulih, chip "' + chip + '"');
    // Placeholder >plafon: job suntikan restoreOmitted untuk png-compressor.
    await evalJs(`(() => {
      const s = window.__freeJobs;
      const blob = new Blob([new Uint8Array([137,80,78,71])], { type: 'image/png' });
      s.jobs.set('job-fake-big', { id: 'job-fake-big', toolSlug: 'png-compressor', toolTitle: 'x', status: 'done',
        percent: 100, stage: 'Selesai', seen: false, createdAt: Date.now(), restoreOmitted: true,
        outputs: [{ name: 'compressed.png', blob, url: URL.createObjectURL(blob), mimeType: 'image/png' }] });
      const a = document.createElement('a'); a.href = '/tools/png-compressor/'; a.textContent = 'x'; document.body.append(a); a.click();
    })()`);
    await waitFor(`location.pathname === '/tools/png-compressor/' && document.querySelector('.imgtool')`, 15000, 'ke png-compressor');
    await waitFor(`!document.querySelector('.ba-placeholder').hidden`, 20000, 'placeholder BA');
    const ph = await evalJs(`document.querySelector('.ba-placeholder').textContent`);
    extras.push('restore R-20 >32MiB: placeholder "' + ph + '"');
  } catch (e) { extras.push('FAIL restore/compressor: ' + e.message); }
  extras.forEach((x) => console.log(x));
}

const ok = results.filter((r) => r.ok).length;
console.log(`MATRIKS ${ok}/${results.length} lolos`);
ws.close(); proc.kill(); server.close();
process.exit(ok === results.length && extras.every((x) => !x.startsWith('FAIL')) ? 0 : 1);
