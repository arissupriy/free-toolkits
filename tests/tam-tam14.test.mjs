// Tes Sprint TAM-14 (Fase 6): hapus-background
// §5.1.3 + sensor-wajah §5.1.4 (265/18/284/285,
// census 855). Unit: label unduhan D-3, tensor matte,
// normalisasi, alpha kelembutan, cap kuas, decode+NMS
// YuNet, perluas kotak, BUKTI BAKAR sensor (piksel
// asli hancur di keluaran, di luar kotak utuh).
// BUKTI dependensi/model: onnxruntime-web pin eksak
// 1.31.1 MIT varian tunggal, u2netp/YuNet vendoring
// hash SHA-256 manifest D-13, notice lisensi.
// Keputusan probe: YuNet di atas ORT bersama
// menggantikan MediaPipe+BlazeFace (angka di
// ai-gambar.ts + adendum rencana). Registry
// keywords=tags FAQ 5 gradien D-11/glyph; pencarian
// dua jalur posisi 0; dist aritmetika/FAQ=schema/
// silang dua arah/nol tautan mati/ORT+model hanya
// halaman pemakai/CSP utuh. Smoke nyata:
// tam-tam14-smoke.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MODEL, ORT, alphaDariMatte, bakarSensor, capKuas,
  decodeYunet, normalisasiMatte, perluasKotak,
  tensorMatte, unduhanPertamaAi,
} from '../src/lib/tambahan-pipeline/ai-gambar.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''),
    ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
const enc = new TextEncoder(); const dec = new TextDecoder();
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

test('label unduhan pertama D-3: angka mentah terukur', () => {
  assert.equal(unduhanPertamaAi('u2netp'), 19_502_176);
  assert.equal(unduhanPertamaAi('yunet'), 15_159_904);
  // Engine dari cache: tinggal modelnya.
  assert.equal(unduhanPertamaAi('u2netp', true), 4_574_861);
  assert.equal(unduhanPertamaAi('yunet', true), 232_589);
});

test('tensor matte: normalisasi ImageNet 320² NCHW', () => {
  const rgba = new Uint8ClampedArray(320 * 320 * 4).fill(255);
  const t = tensorMatte(rgba);
  assert.equal(t.length, 3 * 320 * 320);
  assert.ok(Math.abs(t[0] - (1 - 0.485) / 0.229) < 0.01);
  assert.ok(Math.abs(t[320 * 320] - (1 - 0.456) / 0.224) < 0.01);
});

test('matte: normalisasi min-max + alpha kelembutan', () => {
  const m = normalisasiMatte(new Float32Array([2, 4, 6]));
  assert.deepEqual([...m], [0, 0.5, 1]);
  const keras = alphaDariMatte(new Float32Array([0, 0.49, 0.51, 1]), 0);
  assert.equal(keras[0], 0); assert.equal(keras[3], 255);
  assert.ok(keras[1] < 128 && keras[2] > 128);
  const lembut = alphaDariMatte(new Float32Array([0.375, 0.5, 0.625]), 100);
  assert.ok(lembut[0] > 0 && lembut[0] < 128);
  assert.equal(lembut[1], 128);
  assert.ok(lembut[2] > 128 && lembut[2] < 255);
});

test('cap kuas: tambah/hapus dengan tepi lunak', () => {
  const alpha = new Uint8ClampedArray(100 * 100);
  capKuas(alpha, 100, 100, 50, 50, 10, true);
  assert.equal(alpha[50 * 100 + 50], 255);
  assert.equal(alpha[0], 0);
  assert.ok(alpha[50 * 100 + 59] > 0 && alpha[50 * 100 + 59] < 255);
  capKuas(alpha, 100, 100, 50, 50, 10, false);
  assert.equal(alpha[50 * 100 + 50], 0);
});

function keluaranYunetPalsu() {
  // Satu wajah kuat di stride 16 sel (20,15), satu
  // duplikat tumpang-tindih, sisanya di bawah ambang.
  const out = {};
  for (const s of [8, 16, 32]) {
    const n = (640 / s) * (640 / s);
    out[`cls_${s}`] = { data: new Float32Array(n) };
    out[`obj_${s}`] = { data: new Float32Array(n) };
    out[`bbox_${s}`] = { data: new Float32Array(n * 4) };
  }
  const cols = 40; const i = 15 * cols + 20;
  out.cls_16.data[i] = 0.95; out.obj_16.data[i] = 0.95;
  out.bbox_16.data.set([0.5, 0.5, Math.log(6), Math.log(7)], i * 4);
  const j = 15 * cols + 21;
  out.cls_16.data[j] = 0.9; out.obj_16.data[j] = 0.9;
  out.bbox_16.data.set([-0.5, 0.5, Math.log(6), Math.log(7)], j * 4);
  out.cls_8.data[0] = 0.5; out.obj_8.data[0] = 0.5; // skor 0,5 < 0,6
  return out;
}

test('decode YuNet: skor, koordinat letterbox, NMS', () => {
  const kotak = decodeYunet(keluaranYunetPalsu(), 0.5, 0, 80);
  assert.equal(kotak.length, 1, 'duplikat ditekan NMS, lemah dibuang');
  const k = kotak[0];
  // cx=(20+0,5)*16=328, cy=(15+0,5)*16=248, w=96, h=112
  // gambar asli: skala 0,5, offsetY 80.
  assert.ok(Math.abs(k.x - (328 - 48) / 0.5) < 0.01);
  assert.ok(Math.abs(k.y - (248 - 56 - 80) / 0.5) < 0.01);
  assert.ok(Math.abs(k.w - 192) < 0.01);
  assert.ok(Math.abs(k.skor - 0.95) < 0.01);
  const lebar = perluasKotak(k, 1280, 960);
  assert.ok(lebar.w > k.w && lebar.x < k.x);
  assert.ok(lebar.x >= 0 && lebar.x + lebar.w <= 1280);
});

function polaWajah(w, h) {
  // Pola kontras tinggi mirip fitur wajah: papan catur
  // + garis; piksel asli mudah dikenali bila bocor.
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const v = ((x >> 2) + (y >> 2)) % 2 ? 240 : 15;
    px[i] = v; px[i + 1] = 255 - v; px[i + 2] = (x * 7 + y * 13) % 256;
    px[i + 3] = 255;
  }
  return px;
}
function varians(px, w, x0, y0, x1, y1) {
  let n = 0; let sum = 0; let sum2 = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const v = px[(y * w + x) * 4];
    n++; sum += v; sum2 += v * v;
  }
  return sum2 / n - (sum / n) ** 2;
}

test('BUKTI BAKAR sensor: piksel asli hancur di keluaran', () => {
  const w = 200; const h = 200;
  const asli = polaWajah(w, h);
  const kotak = [{ x: 50, y: 50, w: 100, h: 100, skor: 1 }];
  for (const mode of ['blur', 'pixelate']) {
    const out = bakarSensor(asli, w, h, kotak,
      { mode, kuat: 70, bentuk: 'kotak' });
    // Di dalam kotak: varians runtuh, pola catur hilang.
    const vAsli = varians(asli, w, 60, 60, 140, 140);
    const vOut = varians(out, w, 60, 60, 140, 140);
    assert.ok(vOut < vAsli * 0.02,
      `${mode}: varians ${vOut.toFixed(1)} vs asli ${vAsli.toFixed(1)}`);
    // Tidak ada piksel keluaran yang sama persis dengan
    // piksel asli di posisi yang sama (inti kotak).
    let sama = 0;
    for (let y = 70; y < 130; y++) for (let x = 70; x < 130; x++) {
      const i = (y * w + x) * 4;
      if (out[i] === asli[i] && out[i + 1] === asli[i + 1]
        && out[i + 2] === asli[i + 2]) sama++;
    }
    assert.equal(sama, 0, `${mode}: piksel asli bocor ${sama}`);
    // Di luar kotak: utuh persis. Sumber tidak diubah.
    assert.equal(out[0], asli[0]);
    assert.equal(out[(199 * w + 199) * 4], asli[(199 * w + 199) * 4]);
  }
  const oval = bakarSensor(asli, w, h, kotak,
    { mode: 'pixelate', kuat: 70, bentuk: 'oval' });
  // Sudut kotak di luar oval tetap asli (bentuk memang
  // begitu); tengah hancur.
  assert.equal(oval[(52 * w + 52) * 4], asli[(52 * w + 52) * 4]);
  assert.ok(varians(oval, w, 80, 80, 120, 120)
    < varians(asli, w, 80, 80, 120, 120) * 0.02);
  // Sumber tidak pernah dimutasi.
  assert.deepEqual([...asli.slice(0, 8)], [...polaWajah(w, h).slice(0, 8)]);
});

test('BUKTI ORT 1.31.1 MIT pin + varian tunggal + model hash', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies['onnxruntime-web'], '1.31.1');
  assert.ok(!('@mediapipe/tasks-vision' in pkg.dependencies),
    'keputusan probe: tanpa runtime MediaPipe kedua');
  const nm = join(root, 'node_modules/onnxruntime-web');
  const pkgNm = JSON.parse(readFileSync(join(nm, 'package.json'), 'utf8'));
  assert.equal(pkgNm.version, '1.31.1');
  assert.equal(pkgNm.license, 'MIT');
  assert.equal(statSync(join(nm, 'dist', ORT.wasm.nama)).size, ORT.wasm.bytes);
  assert.equal(statSync(join(nm, 'dist', ORT.js.nama)).size, ORT.js.bytes);
  assert.equal(statSync(join(nm, 'dist', ORT.glue.nama)).size, ORT.glue.bytes);
  for (const m of Object.values(MODEL)) {
    const berkas = join(root, 'public', m.berkas);
    const buf = readFileSync(berkas);
    assert.equal(buf.length, m.bytes, m.berkas);
    assert.equal(sha256(buf), m.sha256, `hash ${m.berkas}`);
  }
  for (const lisensi of ['onnxruntime-MIT.txt', 'u2netp-Apache-2.0.txt',
    'yunet-BSD-3-Clause.txt']) {
    assert.ok(existsSync(join(root, 'public/licenses', lisensi)), lisensi);
  }
  const yunetNotice = readFileSync(
    join(root, 'public/licenses/yunet-BSD-3-Clause.txt'), 'utf8');
  assert.ok(yunetNotice.includes(MODEL.yunet.sha256));
  assert.ok(yunetNotice.includes('domain publik'));
});

test('registry TAM-14: 265/18, Gambar 32, keywords=tags, FAQ 5', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.ok(
    registry.filter((t) => t.category === 'Gambar & Grafik').length >= 32);
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  for (const slug of ['hapus-background', 'sensor-wajah']) {
    const t = registry.find((x) => x.slug === slug);
    assert.ok(t, slug);
    assert.equal(t.category, 'Gambar & Grafik');
    assert.deepEqual(t.keywords, t.tags);
    assert.equal(t.faq.length, 5);
    const meta = metaDescription(t.description);
    assert.ok(meta.length >= 100 && meta.length <= 170, `${slug} meta ${meta.length}`);
    assert.ok(glyphs.includes(`'${slug}':`), `glyph ${slug}`);
  }
  assert.ok(cats.includes("'hapus-background': ['#d946ef', '#7e22ce']"));
  assert.ok(cats.includes("'sensor-wajah': ['#ef4444', '#be123c']"));
  assert.ok(cats.includes('Kumpulan {n} tool gratis untuk mengolah gambar'));
  const hb = readFileSync(join(root,
    'src/components/tools/HapusBackgroundTool.astro'), 'utf8');
  const sw = readFileSync(join(root,
    'src/components/tools/SensorWajahTool.astro'), 'utf8');
  assert.ok(hb.includes('/licenses/onnxruntime-MIT.txt'));
  assert.ok(hb.includes('/licenses/u2netp-Apache-2.0.txt'));
  assert.ok(hb.includes('di bawah layanan studio/remove.bg'));
  assert.ok(sw.includes('/licenses/yunet-BSD-3-Clause.txt'));
  assert.ok(sw.includes('bukan jaminan anonim'));
  assert.ok(sw.includes('tanpa identifikasi biometrik')
    || sw.includes('tanpa pengenalan siapa orangnya'));
  assert.ok(sw.includes('plat nomor bukan cakupan'));
  for (const [nama, isi] of [['hapus-background', hb], ['sensor-wajah', sw]]) {
    assert.ok(!/console\.(log|info|debug)/.test(isi), nama);
    assert.ok(isi.includes('tidak diunggah'), nama);
    assert.ok(isi.includes('labelUnduhan'), `${nama} label sebelum fetch`);
  }
});

function paletteSearch(q, limit = 12) {
  q = q.toLowerCase();
  return registry.map((t) => { const title = t.title.toLowerCase(); let s = 0;
      if (title.startsWith(q)) s = 3; else if (title.includes(q)) s = 2;
      else if ((searchTerms(t.keywords, t.tags).join(' ') + ' ' + t.category).toLowerCase().includes(q)) s = 1;
      return { slug: t.slug, score: s, title: t.title }; })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}
const QUERIES = [
  ['hapus background', 'hapus-background'],
  ['remove background', 'hapus-background'],
  ['ganti background foto', 'hapus-background'],
  ['background transparan', 'hapus-background'],
  ['remove bg online', 'hapus-background'],
  ['sensor wajah', 'sensor-wajah'],
  ['blur wajah online', 'sensor-wajah'],
  ['samarkan muka', 'sensor-wajah'],
  ['blur muka foto', 'sensor-wajah'],
  ['privasi foto anak', 'sensor-wajah'],
];
test('pencarian palet TAM-14: posisi 0', () => {
  for (const [q, e] of QUERIES)
    assert.equal(paletteSearch(q)[0]?.slug, e, `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
});
test('pencarian wasm TAM-14: posisi 0', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-tam14-${process.pid}.cjs`;
  writeFileSync(tmp, readFileSync(process.env.HOME + '/.local/toolchains/tinygo/targets/wasm_exec.js', 'utf8'));
  require(tmp);
  const go = new globalThis.Go();
  const { instance } = await WebAssembly.instantiate(
    readFileSync(join(root, 'public/wasm', manifest.search)), go.importObject);
  void go.run(instance);
  for (let i = 0; i < 200 && typeof globalThis.wasmRun !== 'function'; i++)
    await new Promise((r) => setTimeout(r, 10));
  const search = (q) => { const res = globalThis.wasmRun(enc.encode(q), JSON.stringify({ limit: 12 }));
    assert.ok(res.ok, res.error); return JSON.parse(dec.decode(res.data)).hits; };
  for (const [q, e] of QUERIES)
    assert.equal(search(q)[0]?.id, e, `wasm "${q}" -> ${JSON.stringify(search(q).slice(0, 3))}`);
});

// ---------- Dist ----------
const DIST = join(root, 'dist');
const hasDist = ['hapus-background', 'sensor-wajah']
  .every((s) => existsSync(join(DIST, `tools/${s}/index.html`)));
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
const norm = (s) => unesc(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
function walkFiles(d, ext) { const out = [];
  for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name);
    if (e.isDirectory()) out.push(...walkFiles(p, ext));
    else if (e.name.endsWith(ext)) out.push(p); } return out; }

test('dist TAM-14: aritmetika 284/285, llms, FAQ=schema, silang dua arah',
  { skip: !hasDist && 'dist TAM-14 belum dibangun' }, () => {
    const locs = [...readFileSync(join(DIST, 'sitemap.xml'), 'utf8')
      .matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.equal(walkFiles(DIST, '.html').length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.match(llms, regexJumlahAlat());
    for (const slug of ['hapus-background', 'sensor-wajah']) {
      assert.ok(locs.some((u) => u.endsWith(`/tools/${slug}/`)), slug);
      assert.ok(llms.includes(`/tools/${slug}/`), `llms ${slug}`);
      const t = registry.find((x) => x.slug === slug);
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      assert.ok(html.includes(`<title>${t.seoTitle.replace(/&/g, '&amp;')} | free-toolkits</title>`), `title ${slug}`);
      const faqBlok = [...html.matchAll(/class="faq-item[^"]*"[^>]*>([\s\S]*?)<\/details>/g)]
        .map((m) => norm(m[1]));
      assert.equal(faqBlok.length, 5, `FAQ tampil ${slug}`);
      const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
        .map((m) => JSON.parse(m[1]));
      const faqLd = ld.flatMap((x) => (Array.isArray(x) ? x : [x]))
        .find((x) => x?.['@type'] === 'FAQPage');
      assert.ok(faqLd && faqLd.mainEntity.length === 5, `FAQPage ${slug}`);
      t.faq.forEach((f, i) => {
        assert.equal(faqLd.mainEntity[i].name, f.q);
        assert.equal(faqLd.mainEntity[i].acceptedAnswer.text, f.a);
        assert.ok(faqBlok[i].includes(norm(f.q)));
      });
      assert.ok(html.includes('Engine &amp; lisensi'), `lisensi ${slug}`);
    }
    const pasangan = {
      'hapus-background': ['pas-foto', 'twibbon', 'png-transparency-bg', 'image-compressor', 'sensor-wajah'],
      'sensor-wajah': ['pixelate-tool', 'exif-stripper', 'hapus-background', 'pii-redact'] };
    for (const [slug, saudara] of Object.entries(pasangan)) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      for (const s of saudara) assert.ok(html.includes(`/tools/${s}/`), `${slug} -> ${s}`);
    }
    for (const [saudara, slug] of [['pas-foto', 'hapus-background'],
      ['twibbon', 'hapus-background'], ['png-transparency-bg', 'hapus-background'],
      ['image-compressor', 'hapus-background'], ['pixelate-tool', 'sensor-wajah'],
      ['exif-stripper', 'sensor-wajah'], ['pii-redact', 'sensor-wajah']]) {
      const html = readFileSync(join(DIST, `tools/${saudara}/index.html`), 'utf8');
      assert.ok(html.includes(`/tools/${slug}/`), `${saudara} -> ${slug} (balik)`);
    }
    for (const lisensi of ['onnxruntime-MIT.txt', 'u2netp-Apache-2.0.txt',
      'yunet-BSD-3-Clause.txt']) {
      assert.ok(existsSync(join(DIST, 'licenses', lisensi)), lisensi);
    }
  });

test('dist TAM-14: nol tautan mati, ORT/model lazy, CSP utuh',
  { skip: !hasDist && 'dist TAM-14 belum dibangun' }, () => {
    const files = walkFiles(DIST, '.html');
    const ada = new Set(files.map((f) => '/' + f.slice(DIST.length + 1).replace(/index\.html$/, '')));
    ada.add('/');
    const mati = [];
    for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/href="(\/[^"#?]*)"/g)) {
      const url = m[1];
      if (url.startsWith('/_astro/') || /\.[a-z0-9]+$/i.test(url)) continue;
      if (!ada.has(url.endsWith('/') ? url : url + '/')) mati.push(`${f} -> ${url}`);
    }
    assert.deepEqual(mati.slice(0, 10), [], 'nol tautan mati');
    // Aset ORT: tepat varian tunggal; asyncify/jsep/jspi
    // dan MediaPipe absen dari seluruh dist.
    const ortDir = join(DIST, 'ort/1.31.1');
    assert.deepEqual(readdirSync(ortDir).sort(),
      ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm',
        'ort.wasm.min.mjs']);
    assert.equal(statSync(join(ortDir, ORT.wasm.nama)).size, ORT.wasm.bytes);
    const semua = walkFiles(DIST, '');
    for (const f of semua) {
      assert.ok(!/asyncify|jsep|jspi|vision_wasm|mediapipe/i.test(f),
        `varian terlarang di dist: ${f}`);
      assert.ok(statSync(f).size < 25 * 1024 * 1024,
        `berkas >=25 MiB: ${f}`);
    }
    assert.equal(sha256(readFileSync(join(DIST, MODEL.u2netp.berkas))),
      MODEL.u2netp.sha256);
    assert.equal(sha256(readFileSync(join(DIST, MODEL.yunet.berkas))),
      MODEL.yunet.sha256);
    // Beranda/katalog/kategori bersih dari chunk AI.
    for (const halaman of ['index.html', 'kategori/gambar-grafik/index.html',
      'tools/twibbon/index.html', 'tools/pixelate-tool/index.html']) {
      const h = readFileSync(join(DIST, halaman), 'utf8');
      assert.ok(!/_astro\/[^"']*(ai-engine|ai-worker|ai-gambar)/.test(h),
        `${halaman} tanpa chunk TAM-14`);
      assert.ok(!h.includes('/ort/1.31.1/') && !h.includes('/models/'),
        `${halaman} tanpa aset ORT/model`);
    }
    for (const halaman of ['index.html', 'kategori/gambar-grafik/index.html']) {
      const h = readFileSync(join(DIST, halaman), 'utf8');
      assert.ok(!h.includes('.wasm'), `${halaman} tanpa wasm`);
    }
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"));
    assert.ok(headers.includes("default-src 'self';"));
    assert.ok(headers.includes("worker-src 'self' blob:;"));
    assert.ok(headers.includes("'wasm-unsafe-eval'"));
    // Audit unggahan unit 2 (2026-12-24): COOP same-origin ditambah,
    // COEP tetap ditolak (tanpa cross-origin isolation, single-thread jujur).
    assert.ok(headers.includes('Cross-Origin-Opener-Policy: same-origin'),
      'COOP same-origin ada');
    assert.ok(!headers.includes('Cross-Origin-Embedder-Policy'),
      'tanpa COEP: single-thread jujur');
  });
