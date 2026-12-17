// Tes Sprint TAM-12 (Fase 6): potong-video §5.7.1 +
// kompres-video §5.7.2 + buat-gif §5.7.4
// (261/18/280/281, census 843).
// Unit: format/parse waktu mm:ss.ms, jepit rentang,
// perkiraan potong/kompres/GIF, resolusi chip tanpa
// upscale, bitrate kualitas/target MB, urutan
// ping-pong, geser bingkai, rect isi/potong, kanvas
// GIF cap. BUKTI encoder: gifenc 1.0.3 (pilihan probe
// melawan modern-gif 2.1.0: 9x cepat, lebih kecil,
// MSE setara) meng-encode fixture 4 bingkai menjadi
// GIF89a loop dengan delay benar. Registry
// keywords=tags FAQ 5 gradien D-11/glyph; pencarian
// dua jalur posisi 0; dist aritmetika/FAQ=schema/
// silang dua arah/nol tautan mati/engine lazy/CSP.
// Smoke transcode nyata: tam-tam12-smoke.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  bitrateDariKualitas, bitrateUntukTargetMb, formatWaktu,
  geserBingkai, jepitDelayGif, jepitRentang, kanvasGif,
  labelCodec, namaHasil, parseWaktu, perkiraanGif,
  perkiraanKompres, perkiraanPotong, rectIsiPotong,
  resolusiTarget, urutanPingPong,
} from '../src/lib/tambahan-pipeline/video.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''),
    ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
const enc = new TextEncoder(); const dec = new TextDecoder();

test('waktu mm:ss.ms: format, parse, koma Indonesia, tolak rusak', () => {
  assert.equal(formatWaktu(0), '00:00.000');
  assert.equal(formatWaktu(61.5), '01:01.500');
  assert.equal(formatWaktu(3723.25), '1:02:03.250');
  assert.equal(formatWaktu(59.9999), '01:00.000');
  assert.equal(parseWaktu('01:01.500'), 61.5);
  assert.equal(parseWaktu('1:02:03,250'), 3723.25);
  assert.equal(parseWaktu('90'), 90);
  assert.equal(parseWaktu('90.5'), 90.5);
  assert.equal(parseWaktu('00:75.000'), null);
  assert.equal(parseWaktu('abc'), null);
  assert.equal(parseWaktu(''), null);
  assert.equal(parseWaktu('-5'), null);
});

test('jepit rentang potong: batas durasi + lebar minimum', () => {
  assert.deepEqual(jepitRentang(1, 5, 8), { awal: 1, akhir: 5 });
  assert.deepEqual(jepitRentang(-2, 99, 8), { awal: 0, akhir: 8 });
  const sempit = jepitRentang(7.99, 8, 8);
  assert.ok(sempit.akhir - sempit.awal >= 0.1 - 1e-9);
  assert.ok(sempit.akhir <= 8);
  const terbalik = jepitRentang(5, 2, 8);
  assert.ok(terbalik.akhir > terbalik.awal);
});

test('perkiraan potong salin proporsional, presisi dari bitrate', () => {
  assert.equal(perkiraanPotong({
    ukuranSumber: 8_000_000, durasiSumber: 8, durasiPotong: 2, mode: 'salin',
  }), 2_000_000);
  assert.equal(perkiraanPotong({
    ukuranSumber: 8_000_000, durasiSumber: 8, durasiPotong: 2,
    mode: 'presisi', bitrateTargetBps: 4_000_000,
  }), 1_000_000);
});

test('resolusi chip: sisi pendek, genap, tanpa upscale, potret', () => {
  assert.deepEqual(resolusiTarget(1920, 1080, 720), { lebar: 1280, tinggi: 720 });
  assert.deepEqual(resolusiTarget(1920, 1080, 480), { lebar: 854, tinggi: 480 });
  assert.deepEqual(resolusiTarget(1080, 1920, 720), { lebar: 720, tinggi: 1280 });
  assert.deepEqual(resolusiTarget(640, 360, 720), { lebar: 640, tinggi: 360 });
  assert.deepEqual(resolusiTarget(641, 361, 'asli'), { lebar: 642, tinggi: 362 });
});

test('bitrate kualitas monoton, target MB tepat, perkiraan kompres', () => {
  const rendah = bitrateDariKualitas(10, 1280, 720, 30);
  const tinggi = bitrateDariKualitas(90, 1280, 720, 30);
  assert.ok(tinggi > rendah * 3, `${rendah} -> ${tinggi}`);
  assert.ok(bitrateDariKualitas(0, 320, 240, 30) >= 50_000);
  // 10 MB / 60 dtk = 1,398 Mbps total; audio 128 kbps
  const bv = bitrateUntukTargetMb(10, 60, 128_000);
  assert.ok(Math.abs(perkiraanKompres(bv, 128_000, 60) - 10 * 1048576) < 1024);
  assert.equal(bitrateUntukTargetMb(1, 3600, 128_000), 50_000);
});

test('GIF: ping-pong, geser, rect isi/potong, kanvas cap, delay', () => {
  assert.deepEqual(urutanPingPong(5), [0, 1, 2, 3, 4, 3, 2, 1]);
  assert.deepEqual(urutanPingPong(2), [0, 1]);
  assert.deepEqual(urutanPingPong(1), [0]);
  assert.deepEqual(geserBingkai(['a', 'b', 'c'], 0, 1),
    { arr: ['b', 'a', 'c'], indeks: 1 });
  assert.deepEqual(geserBingkai(['a', 'b'], 0, -1),
    { arr: ['a', 'b'], indeks: 0 });
  const isi = rectIsiPotong(360, 480, 480, 360, 'isi');
  assert.ok(Math.abs(isi.tinggi - 360) < 1e-9 && isi.x > 0);
  const potong = rectIsiPotong(360, 480, 480, 360, 'potong');
  assert.ok(Math.abs(potong.lebar - 480) < 1e-9 && potong.y < 0);
  assert.deepEqual(kanvasGif(480, 480, 360), { lebar: 480, tinggi: 360 });
  assert.deepEqual(kanvasGif(800, 360, 480), { lebar: 600, tinggi: 800 });
  assert.equal(jepitDelayGif(5), 20);
  assert.equal(jepitDelayGif(99999), 5000);
  assert.ok(perkiraanGif(12, 480, 360) > 500_000);
  assert.equal(labelCodec('hevc'), 'H.265 (HEVC)');
  assert.equal(labelCodec(null), 'tidak dikenali');
  assert.equal(namaHasil('liburan.mp4', 'potong', 'webm'), 'liburan-potong.webm');
});

test('BUKTI gifenc 1.0.3: GIF89a loop, 4 bingkai, delay 160ms', async () => {
  const gifenc = await import('gifenc');
  const { GIFEncoder, quantize, applyPalette } = gifenc.default ?? gifenc;
  const W = 64, H = 48;
  const encoder = GIFEncoder();
  for (let f = 0; f < 4; f++) {
    const rgba = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      rgba[i] = (x / W) * 255;
      rgba[i + 1] = (y / H) * 255;
      rgba[i + 2] = f * 60;
      rgba[i + 3] = 255;
    }
    const palet = quantize(rgba, 256);
    encoder.writeFrame(applyPalette(rgba, palet), W, H,
      { palette: palet, delay: 160, repeat: 0 });
  }
  encoder.finish();
  const bytes = encoder.bytes();
  assert.equal(dec.decode(bytes.slice(0, 6)), 'GIF89a');
  assert.equal(bytes[bytes.length - 1], 0x3b, 'trailer GIF');
  // NETSCAPE2.0 loop extension + 4 graphic control extension
  const teks = dec.decode(bytes);
  assert.ok(teks.includes('NETSCAPE2.0'), 'ekstensi loop');
  let gce = 0;
  for (let i = 0; i < bytes.length - 2; i++) {
    if (bytes[i] === 0x21 && bytes[i + 1] === 0xf9) {
      gce++;
      const delayCs = bytes[i + 4] | (bytes[i + 5] << 8);
      assert.equal(delayCs, 16, 'delay 160ms = 16cs');
    }
  }
  assert.equal(gce, 4, '4 bingkai');
});

test('registry TAM-12: 265/18, Audio/Video 13, keywords=tags, FAQ 5', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.equal(
    registry.filter((t) => t.category === 'Audio, Video & Media Lokal').length,
    jumlahToolKategori('Audio, Video & Media Lokal'), 'jumlah tool kategori dinamis dari registry');
  assert.ok(jumlahToolKategori('Audio, Video & Media Lokal') >= 13,
    'kategori tidak menyusut dari 13 tool saat sprint ini');
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  for (const slug of ['potong-video', 'kompres-video', 'buat-gif']) {
    const t = registry.find((x) => x.slug === slug);
    assert.ok(t, slug);
    assert.equal(t.category, 'Audio, Video & Media Lokal');
    assert.deepEqual(t.keywords, t.tags);
    assert.equal(t.faq.length, 5);
    const meta = metaDescription(t.description);
    assert.ok(meta.length >= 100 && meta.length <= 170, `${slug} meta ${meta.length}`);
    assert.ok(glyphs.includes(`'${slug}':`), `glyph ${slug}`);
  }
  assert.ok(cats.includes("'potong-video': ['#8b5cf6', '#7e22ce']"));
  assert.ok(cats.includes("'kompres-video': ['#c084fc', '#7c3aed']"));
  assert.ok(cats.includes("'buat-gif': ['#d946ef', '#be185d']"));
  assert.ok(cats.includes('{n} tool gratis untuk audio, video'));
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies.gifenc, '1.0.3');
  assert.equal(pkg.dependencies.mediabunny, '1.66.6');
  const pv = readFileSync(join(root, 'src/components/tools/PotongVideoTool.astro'), 'utf8');
  const kv = readFileSync(join(root, 'src/components/tools/KompresVideoTool.astro'), 'utf8');
  const gf = readFileSync(join(root, 'src/components/tools/BuatGifTool.astro'), 'utf8');
  for (const [nama, isi] of [['potong', pv], ['kompres', kv]]) {
    assert.ok(isi.includes('/licenses/mediabunny-MPL-2.0.txt'), nama);
    assert.ok(isi.includes('isConfigSupported'), `${nama} probe dinyatakan`);
    assert.ok(!/console\.(log|info|debug)/.test(isi), nama);
  }
  assert.ok(gf.includes('/licenses/gifenc-MIT.txt'));
  assert.ok(pv.includes('keyframe'), 'batas keyframe dinyatakan');
  assert.ok(kv.includes('tanpa janji waktu'), 'tanpa ETA dinyatakan');
  assert.ok(gf.includes('256 warna'), 'kuantisasi dinyatakan');
  const engine = readFileSync(
    join(root, 'src/lib/tambahan-pipeline/video-engine.ts'), 'utf8');
  assert.ok(!/https?:\/\//.test(engine), 'engine tanpa URL eksternal');
  assert.ok(existsSync(join(root, 'public/licenses/mediabunny-MPL-2.0.txt')));
  assert.ok(existsSync(join(root, 'public/licenses/gifenc-MIT.txt')));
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
  ['potong video online', 'potong-video'], ['trim video', 'potong-video'],
  ['cut video online', 'potong-video'], ['potong mp4', 'potong-video'],
  ['kompres video online', 'kompres-video'], ['perkecil video', 'kompres-video'],
  ['video untuk whatsapp', 'kompres-video'], ['kecilkan mp4', 'kompres-video'],
  ['buat gif online', 'buat-gif'], ['gambar jadi gif', 'buat-gif'],
  ['gif maker', 'buat-gif'], ['foto jadi gif', 'buat-gif'],
];
test('pencarian palet TAM-12: posisi 0', () => {
  for (const [q, e] of QUERIES)
    assert.equal(paletteSearch(q)[0]?.slug, e, `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
});
test('pencarian wasm TAM-12: posisi 0', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-tam12-${process.pid}.cjs`;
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
const hasDist = ['potong-video', 'kompres-video', 'buat-gif']
  .every((s) => existsSync(join(DIST, `tools/${s}/index.html`)));
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
const norm = (s) => unesc(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
function walkFiles(d, ext) { const out = [];
  for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name);
    if (e.isDirectory()) out.push(...walkFiles(p, ext));
    else if (e.name.endsWith(ext)) out.push(p); } return out; }

test('dist TAM-12: aritmetika 280/281, llms, FAQ=schema, silang dua arah',
  { skip: !hasDist && 'dist TAM-12 belum dibangun' }, () => {
    const locs = [...readFileSync(join(DIST, 'sitemap.xml'), 'utf8')
      .matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.equal(walkFiles(DIST, '.html').length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.match(llms, regexJumlahAlat());
    for (const slug of ['potong-video', 'kompres-video', 'buat-gif']) {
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
      'potong-video': ['kompres-video', 'video-frame-extractor', 'audio-trimmer', 'subtitle-converter-time-shifter'],
      'kompres-video': ['potong-video', 'kompres-target-kb', 'image-compressor'],
      'buat-gif': ['image-collage', 'sprite-sheet-generator', 'twibbon', 'video-frame-extractor'] };
    for (const [slug, saudara] of Object.entries(pasangan)) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      for (const s of saudara) assert.ok(html.includes(`/tools/${s}/`), `${slug} -> ${s}`);
    }
    for (const [saudara, slug] of [['video-frame-extractor', 'potong-video'],
      ['audio-trimmer', 'potong-video'], ['subtitle-converter-time-shifter', 'potong-video'],
      ['kompres-target-kb', 'kompres-video'], ['image-compressor', 'kompres-video'],
      ['image-collage', 'buat-gif'], ['sprite-sheet-generator', 'buat-gif'],
      ['twibbon', 'buat-gif'], ['video-frame-extractor', 'buat-gif']]) {
      const html = readFileSync(join(DIST, `tools/${saudara}/index.html`), 'utf8');
      assert.ok(html.includes(`/tools/${slug}/`), `${saudara} -> ${slug} (balik)`);
    }
  });

test('dist TAM-12: nol tautan mati, engine lazy, CSP utuh',
  { skip: !hasDist && 'dist TAM-12 belum dibangun' }, () => {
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
    for (const halaman of ['index.html', 'kategori/audio-video-media-lokal/index.html']) {
      const h = readFileSync(join(DIST, halaman), 'utf8');
      assert.ok(!h.includes('.wasm'), `${halaman} tanpa wasm`);
      assert.ok(!/_astro\/[^"']*(video-engine|gif-engine|gif-worker)/.test(h), `${halaman} tanpa chunk TAM-12`);
    }
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"));
    assert.ok(headers.includes("default-src 'self';"));
    assert.ok(headers.includes("worker-src 'self' blob:;"));
  });
