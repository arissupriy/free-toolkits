// Tes Node untuk modul domain img-lite (TinyGo) & img-pro (Go).
// Jalankan: node tests/img-modules.test.mjs  (setelah npm run build:wasm)
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let glueSeq = 0;
const root = new URL('..', import.meta.url).pathname;
const manifest = JSON.parse(readFileSync(root + 'src/generated/wasm-manifest.json', 'utf8'));

async function runModule(file, gluePath, execName, tool, input, options = {}) {
  const tmp = `/tmp/glue-${process.pid}-${glueSeq++}.cjs`;
  writeFileSync(tmp, readFileSync(gluePath, 'utf8'));
  delete require.cache[tmp];
  require(tmp);
  const Go = globalThis.Go;
  if (!Go) throw new Error('glue tidak memasang global Go: ' + gluePath);
  const go = new Go();
  const bytes = readFileSync(file);
  const { instance } = await WebAssembly.instantiate(bytes, go.importObject);
  void go.run(instance);
  for (let i = 0; i < 200 && !globalThis[execName]; i++) await new Promise((r) => setTimeout(r, 10));
  if (!globalThis[execName]) throw new Error(execName + ' tidak terdaftar');
  return globalThis[execName](tool, input, JSON.stringify(options));
}

let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log('  ok', name); } else { fail++; console.log('  FAIL', name, extra); }
}

const exifJpg = readFileSync(root + 'tests/fixtures/exif.jpg');
const plainPng = readFileSync(root + 'tests/fixtures/plain.png');

// --- img-lite ---
{
  const file = root + 'public/wasm/' + manifest['img-lite'];
  const glue = process.env.HOME + '/.local/toolchains/tinygo/targets/wasm_exec.js';
  const view = await runModule(file, glue, '__imgLiteExec', 'exif-view', new Uint8Array(exifJpg));
  check('exif-view ok', view.ok, view.error);
  const meta = JSON.parse(view.metaJson);
  check('exif-view Make=Canon', meta.fields?.Make === 'Canon', JSON.stringify(meta.fields));
  check('exif-view Model', meta.fields?.Model === 'EOS Test');
  const strip = await runModule(file, glue, '__imgLiteExec', 'exif-strip', new Uint8Array(exifJpg));
  check('exif-strip ok', strip.ok, strip.error);
  check('exif-strip smaller', strip.data.length < exifJpg.length);
  const view2 = await runModule(file, glue, '__imgLiteExec', 'exif-view', strip.data);
  check('exif-strip removes EXIF', !view2.ok);
  const unknown = await runModule(file, glue, '__imgLiteExec', 'nope', new Uint8Array(4));
  check('dispatcher unknown tool error', !unknown.ok && /unknown tool/.test(unknown.error));
  console.log('img-lite size KB:', (readFileSync(file).length / 1024).toFixed(1));
}

// --- img-pro ---
{
  const file = root + 'public/wasm/' + manifest['img-pro'];
  const glue = process.env.HOME + '/.local/toolchains/go/lib/wasm/wasm_exec.js';
  const res = await runModule(file, glue, '__imgProExec', 'image-resize', new Uint8Array(plainPng), { width: 32, format: 'image/png' });
  check('resize ok', res.ok, res.error);
  const meta = JSON.parse(res.metaJson);
  check('resize dims 32x24', meta.width === 32 && meta.height === 24, JSON.stringify(meta));
  check('resize output PNG magic', res.data[0] === 0x89 && res.data[1] === 0x50);
  // zip-create: frame 2 payloads
  const parts = [new Uint8Array([1, 2, 3]), new Uint8Array([4, 5])];
  let total = 0; for (const p of parts) total += 4 + p.length;
  const framed = new Uint8Array(total); const dv = new DataView(framed.buffer); let off = 0;
  for (const p of parts) { dv.setUint32(off, p.length, true); off += 4; framed.set(p, off); off += p.length; }
  const zip = await runModule(file, glue, '__imgProExec', 'zip-create', framed, { names: ['a.bin', 'b.bin'] });
  check('zip ok', zip.ok, zip.error);
  check('zip magic PK', zip.data[0] === 0x50 && zip.data[1] === 0x4b);
  console.log('img-pro size KB:', (readFileSync(file).length / 1024).toFixed(1));
}

// ================= Sprint 2-4 =================
function frame(parts) {
  let total = 0; for (const p of parts) total += 4 + p.length;
  const out = new Uint8Array(total); const dv = new DataView(out.buffer); let off = 0;
  for (const p of parts) { dv.setUint32(off, p.length, true); off += 4; out.set(p, off); off += p.length; }
  return out;
}
const rgba = new Uint8Array(4 * 2 * 4);
for (let i = 0; i < 8; i++) { const c = i < 4 ? [255, 0, 0] : [0, 0, 255]; rgba.set([...c, 255], i * 4); }

{
  const file = root + 'public/wasm/' + manifest['img-lite'];
  const glue = process.env.HOME + '/.local/toolchains/tinygo/targets/wasm_exec.js';
  const set = await runModule(file, glue, '__imgLiteExec', 'dpi-set', new Uint8Array(plainPng), { dpi: 300 });
  check('dpi-set ok', set.ok, set.error);
  const insp = await runModule(file, glue, '__imgLiteExec', 'dpi-inspect', set.data);
  const dm = JSON.parse(insp.metaJson);
  check('dpi-inspect 300', dm.hasDensity && Math.abs(dm.xDpi - 300) < 1, insp.metaJson);
  const b64 = await runModule(file, glue, '__imgLiteExec', 'image-base64', new Uint8Array(plainPng), { dataUri: true });
  check('image-base64 data uri', b64.ok && new TextDecoder().decode(b64.data).startsWith('data:image/png;base64,'), b64.error);
  const back = await runModule(file, glue, '__imgLiteExec', 'base64-image', b64.data);
  check('base64 roundtrip', back.ok && back.data.length === plainPng.length && back.data[0] === 0x89);
  const pal = await runModule(file, glue, '__imgLiteExec', 'color-palette', frame([rgba]), { width: 4, height: 2, count: 2 });
  const pm = JSON.parse(pal.metaJson);
  check('palette 2 colors', pal.ok && pm.colors.length === 2 && pm.colors[0].hex.toLowerCase() === '#ff0000', pal.metaJson);
  const asc = await runModule(file, glue, '__imgLiteExec', 'ascii-art', frame([rgba]), { width: 4, height: 2, cols: 4 });
  check('ascii ok', asc.ok && new TextDecoder().decode(asc.data).length > 0, asc.error);
}

{
  const file = root + 'public/wasm/' + manifest['img-pro'];
  const glue = process.env.HOME + '/.local/toolchains/go/lib/wasm/wasm_exec.js';
  const q = await runModule(file, glue, '__imgProExec', 'png-quantize', new Uint8Array(plainPng), { colors: 16 });
  check('quantize ok + png', q.ok && q.data[0] === 0x89, q.error);
  const f = await runModule(file, glue, '__imgProExec', 'image-filters', frame([rgba]), { width: 4, height: 2, mode: 'grayscale' });
  check('filters grayscale', f.ok && f.data[0] === f.data[1] && f.data[2] === f.data[1], f.error);
  const bmp = await runModule(file, glue, '__imgProExec', 'bmp-convert', new Uint8Array(plainPng), { to: 'bmp' });
  check('bmp encode BM', bmp.ok && bmp.data[0] === 0x42 && bmp.data[1] === 0x4d, bmp.error);
  const png2 = await runModule(file, glue, '__imgProExec', 'bmp-convert', bmp.data, { to: 'png' });
  check('bmp decode -> png', png2.ok && png2.data[0] === 0x89, png2.error);
  const ico = await runModule(file, glue, '__imgProExec', 'png-to-ico', frame([new Uint8Array(plainPng)]), {});
  check('ico encode', ico.ok && ico.data[2] === 1 && ico.data[4] === 7, ico.error); // type=1, count=7
  const layers = await runModule(file, glue, '__imgProExec', 'ico-to-png', ico.data, {});
  check('ico decode zip', layers.ok && layers.data[0] === 0x50 && layers.data[1] === 0x4b, layers.error);
  const fav = await runModule(file, glue, '__imgProExec', 'favicon-pack', frame([new Uint8Array(plainPng)]), { name: 'Test' });
  check('favicon pack zip', fav.ok && fav.data[0] === 0x50 && fav.data[1] === 0x4b, fav.error);
}

// ============ Jalur browser: payload TER-FRAME (regresi SplitPayloads) ============
// Klien browser selalu mengirim payload ter-frame (framePayloads), termasuk
// payload tunggal. Handler yang lupa bridge.SplitPayloads gagal di jalur ini
// walau tes payload mentah di atas lulus.
{
  const file = root + 'public/wasm/' + manifest['img-lite'];
  const glue = process.env.HOME + '/.local/toolchains/tinygo/targets/wasm_exec.js';
  const fview = await runModule(file, glue, '__imgLiteExec', 'exif-view', frame([new Uint8Array(exifJpg)]));
  check('framed exif-view ok', fview.ok, fview.error);
  check('framed exif-view Make=Canon', fview.ok && JSON.parse(fview.metaJson).fields?.Make === 'Canon');
  const fstrip = await runModule(file, glue, '__imgLiteExec', 'exif-strip', frame([new Uint8Array(exifJpg)]));
  check('framed exif-strip ok', fstrip.ok, fstrip.error);
  check('framed exif-strip smaller', fstrip.ok && fstrip.data.length < exifJpg.length);
  const fset = await runModule(file, glue, '__imgLiteExec', 'dpi-set', frame([new Uint8Array(plainPng)]), { dpi: 300 });
  check('framed dpi-set ok', fset.ok, fset.error);
  const finsp = await runModule(file, glue, '__imgLiteExec', 'dpi-inspect', frame([fset.data]), {});
  check('framed dpi-inspect 300', finsp.ok && Math.abs(JSON.parse(finsp.metaJson).xDpi - 300) < 1, finsp.error);
  const fb64 = await runModule(file, glue, '__imgLiteExec', 'image-base64', frame([new Uint8Array(plainPng)]), { dataUri: true });
  check('framed image-base64 data uri', fb64.ok && new TextDecoder().decode(fb64.data).startsWith('data:image/png;base64,'), fb64.error);
  const fback = await runModule(file, glue, '__imgLiteExec', 'base64-image', frame([fb64.data]));
  check('framed base64-image roundtrip', fback.ok && fback.data.length === plainPng.length && fback.data[0] === 0x89, fback.error);
}

{
  const file = root + 'public/wasm/' + manifest['img-pro'];
  const glue = process.env.HOME + '/.local/toolchains/go/lib/wasm/wasm_exec.js';
  const fres = await runModule(file, glue, '__imgProExec', 'image-resize', frame([new Uint8Array(plainPng)]), { width: 32, format: 'image/png' });
  check('framed resize ok', fres.ok, fres.error);
  check('framed resize dims 32x24', fres.ok && JSON.parse(fres.metaJson).width === 32 && JSON.parse(fres.metaJson).height === 24);
  check('framed resize PNG magic', fres.ok && fres.data[0] === 0x89 && fres.data[1] === 0x50);
  const fq = await runModule(file, glue, '__imgProExec', 'png-quantize', frame([new Uint8Array(plainPng)]), { colors: 16 });
  check('framed quantize ok + png', fq.ok && fq.data[0] === 0x89, fq.error);
  const fbmp = await runModule(file, glue, '__imgProExec', 'bmp-convert', frame([new Uint8Array(plainPng)]), { to: 'bmp' });
  check('framed bmp encode BM', fbmp.ok && fbmp.data[0] === 0x42 && fbmp.data[1] === 0x4d, fbmp.error);
  const fpng = await runModule(file, glue, '__imgProExec', 'bmp-convert', frame([fbmp.data]), { to: 'png' });
  check('framed bmp decode -> png', fpng.ok && fpng.data[0] === 0x89, fpng.error);
  const fico = await runModule(file, glue, '__imgProExec', 'png-to-ico', frame([new Uint8Array(plainPng)]), {});
  check('framed png-to-ico ok', fico.ok, fico.error);
  const flayers = await runModule(file, glue, '__imgProExec', 'ico-to-png', frame([fico.data]), {});
  check('framed ico-to-png zip', flayers.ok && flayers.data[0] === 0x50 && flayers.data[1] === 0x4b, flayers.error);
  const ffav = await runModule(file, glue, '__imgProExec', 'favicon-pack', frame([new Uint8Array(plainPng)]), { name: 'Test' });
  check('framed favicon pack zip', ffav.ok && ffav.data[0] === 0x50 && ffav.data[1] === 0x4b, ffav.error);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
