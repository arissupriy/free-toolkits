// Tes Sprint TAM-8 (Fase 6): heic-ke-jpg §5.1.1 +
// ocr-gambar §5.1.2 (252/18/271/272, census 816).
// Unit: vonis brand HEIF (fixture HEIC asli sintetis,
// AVIF/JPG ditolak), EXIF ringkas rotasi/tanggal/GPS,
// nama hasil, statistik/kata OCR, manifest hash data
// bahasa vs node_modules, OCR tesseract asli Bahasa
// Indonesia pada fixture (angka fixture, bukan klaim
// umum — U3), isHeic engine asli; registry
// keywords=tags FAQ 5 gradien D-11/glyph; CROSS_LINKS
// dua arah; pencarian dua jalur posisi 0; dist
// aritmetika/FAQ=schema/nol tautan mati/engine lazy/
// CSP/lisensi LGPL+Apache. Smoke: tam-tam8-smoke.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HEIC_TO, TESSERACT, bacaExifRingkas, kataDariBlocks, namaHasil,
  statistikOcr, unduhanPertamaOcr, vonisHeic }
  from '../src/lib/tambahan-pipeline/heic-ocr.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''),
    ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
const enc = new TextEncoder(); const dec = new TextDecoder();
const HARAP = { 'heic-ke-jpg': {}, 'ocr-gambar': {} };
const fixture = (n) => new Uint8Array(readFileSync(join(root, 'tests/fixtures', n)));

test('vonis HEIC: fixture asli lolos, AVIF/JPG/rusak ditolak beralasan', () => {
  assert.equal(vonisHeic(fixture('contoh.heic')).heic, true);
  assert.equal(vonisHeic(fixture('contoh.heic')).brand, 'heic');
  assert.equal(vonisHeic(fixture('contoh-rotasi.heic')).heic, true);
  const avif = new Uint8Array(24);
  avif.set([0, 0, 0, 24], 0);
  avif.set(enc.encode('ftypavif'), 4); avif.set(enc.encode('avifmif1'), 16);
  const v = vonisHeic(avif);
  assert.equal(v.heic, false); assert.match(v.alasan, /AVIF/);
  assert.equal(vonisHeic(fixture('plain.jpg')).heic, false);
  assert.match(vonisHeic(new Uint8Array(4)).alasan, /terlalu kecil/);
  assert.equal(namaHasil('IMG_0001.HEIC', 'jpg'), 'IMG_0001.jpg');
  assert.equal(namaHasil('a/b/foto:1.heif', 'png'), 'foto-1.png');
});

test('EXIF ringkas: orientasi/tanggal terbaca, GPS hanya kehadiran', () => {
  const ex = bacaExifRingkas(fixture('contoh-rotasi.heic'));
  assert.equal(ex.adaExif, true);
  assert.equal(ex.orientasi, 6);
  assert.match(ex.tanggal ?? '', /^2026:12:14/);
  assert.equal(ex.adaGps, false);
  const polos = bacaExifRingkas(fixture('contoh.heic'));
  assert.equal(polos.adaGps, false);
  assert.equal(bacaExifRingkas(new Uint8Array(64)).adaExif, false);
});

test('isHeic engine asli: fixture true, JPG false', async () => {
  const { isHeic } = await import('heic-to/csp');
  assert.equal(await isHeic(new File([fixture('contoh.heic')], 'contoh.heic')), true);
  assert.equal(await isHeic(new File([fixture('plain.jpg')], 'plain.jpg')), false);
});

test('statistik + kata OCR: ambang rendah, blocks diratakan', () => {
  const blocks = [{ paragraphs: [{ lines: [{ words: [
    { text: 'Surat', confidence: 95, bbox: { x0: 0, y0: 0, x1: 10, y1: 5 } },
    { text: 'ragu', confidence: 42, bbox: { x0: 12, y0: 0, x1: 20, y1: 5 } },
    { text: '  ', confidence: 99, bbox: { x0: 0, y0: 0, x1: 1, y1: 1 } },
  ] }] }] }];
  const kata = kataDariBlocks(blocks);
  assert.equal(kata.length, 2);
  const st = statistikOcr(kata, 'Surat ragu');
  assert.deepEqual([st.kata, st.keyakinanRata, st.rendah], [2, 69, 1]);
  assert.deepEqual(kataDariBlocks(null), []);
  assert.ok(unduhanPertamaOcr(['ind']) > 4_500_000);
  assert.ok(unduhanPertamaOcr(['ind', 'eng']) > unduhanPertamaOcr(['ind']));
});

test('manifest aset: hash + ukuran data bahasa cocok node_modules', () => {
  for (const [kode, info] of Object.entries(TESSERACT.bahasa)) {
    const p = join(root, 'node_modules', '@tesseract.js-data', kode,
      '4.0.0_best_int', `${kode}.traineddata.gz`);
    const bytes = readFileSync(p);
    assert.equal(bytes.length, info.bytes, kode);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), info.sha256, kode);
  }
  const heic = readFileSync(join(root, 'node_modules/heic-to/dist/csp/heic-to.min.js'));
  assert.equal(heic.length, HEIC_TO.bytes);
  assert.equal(gzipSync(heic).length, HEIC_TO.gzipBytes);
  for (const c of TESSERACT.core) {
    assert.equal(statSync(join(root, 'node_modules/tesseract.js-core', c.nama)).size, c.bytes, c.nama);
    assert.ok(c.bytes < 25 * 1024 * 1024);
  }
});

test('OCR asli Bahasa Indonesia pada fixture (angka fixture, U3)', async () => {
  const Tesseract = (await import('tesseract.js')).default;
  const worker = await Tesseract.createWorker('ind', 1, {
    langPath: join(root, 'node_modules/@tesseract.js-data/ind/4.0.0_best_int'),
    cacheMethod: 'none',
  });
  try {
    const { data } = await worker.recognize(
      join(root, 'tests/fixtures/ocr-contoh.png'), {}, { blocks: true });
    assert.match(data.text, /SURAT KETERANGAN/);
    assert.match(data.text, /Budi Santoso/);
    assert.match(data.text, /Jalan Merdeka/);
    const kata = kataDariBlocks(data.blocks);
    assert.ok(kata.length >= 15, `kata ${kata.length}`);
    const st = statistikOcr(kata, data.text);
    console.log(`fixture OCR ind: ${st.kata} kata, keyakinan rata-rata ${st.keyakinanRata}%, rendah ${st.rendah}`);
    assert.ok(st.keyakinanRata >= 80, `keyakinan fixture ${st.keyakinanRata}`);
  } finally { await worker.terminate(); }
});

test('registry TAM-8: 252/18, keywords=tags, FAQ 5, meta, gradien/glyph', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.equal(registry.filter((t) => t.category === 'Gambar & Grafik').length, jumlahToolKategori('Gambar & Grafik'), 'jumlah tool kategori dinamis dari registry');
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  for (const slug of Object.keys(HARAP)) {
    const t = registry.find((x) => x.slug === slug);
    assert.ok(t, slug);
    assert.equal(t.category, 'Gambar & Grafik');
    assert.deepEqual(t.keywords, t.tags);
    assert.equal(t.faq.length, 5);
    const meta = metaDescription(t.description);
    assert.ok(meta.length >= 100 && meta.length <= 170, `${slug} meta ${meta.length}`);
    assert.ok(cats.includes(`'${slug}':`), `gradien ${slug}`);
    assert.ok(glyphs.includes(`'${slug}':`), `glyph ${slug}`);
  }
  assert.ok(cats.includes("'heic-ke-jpg': ['#f43f5e', '#be185d']"));
  assert.ok(cats.includes("'ocr-gambar': ['#0ea5e9', '#0e7490']"));
  assert.ok(cats.includes('Kumpulan {n} tool'));
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies['heic-to'], '1.6.7');
  assert.equal(pkg.dependencies['tesseract.js'], '7.0.0');
  assert.equal(pkg.dependencies['tesseract.js-core'], '7.0.0');
  assert.equal(pkg.dependencies['@tesseract.js-data/ind'], '1.0.0');
  assert.equal(pkg.dependencies['@tesseract.js-data/eng'], '1.0.0');
  assert.ok(pkg.scripts.build.includes('prepare-heic.mjs'));
  assert.ok(pkg.scripts.build.includes('prepare-tesseract.mjs'));
  const heic = readFileSync(join(root, 'src/components/tools/HeicKeJpgTool.astro'), 'utf8');
  assert.ok(heic.includes('/licenses/heic-to-LGPL-3.0.txt'));
  assert.ok(!/localStorage|sessionStorage|indexedDB|console\.(log|info|debug)/.test(heic));
  const ocr = readFileSync(join(root, 'src/components/tools/OcrGambarTool.astro'), 'utf8');
  assert.ok(ocr.includes('/licenses/tesseract-Apache-2.0.txt'));
  assert.ok(ocr.includes("cacheMethod: 'none'"));
  assert.ok(!/cdn\.jsdelivr|unpkg\.com|tessdata\.projectnaptha/.test(ocr), 'tanpa CDN');
  const lisensiHeic = readFileSync(join(root, 'public/licenses/heic-to-LGPL-3.0.txt'), 'utf8');
  assert.ok(/LGPL-3\.0-or-later/.test(lisensiHeic) && /libheif/.test(lisensiHeic)
    && /libde265/.test(lisensiHeic) && /dapat diganti/.test(lisensiHeic)
    && /GNU Lesser General Public License/.test(lisensiHeic));
  const lisensiOcr = readFileSync(join(root, 'public/licenses/tesseract-Apache-2.0.txt'), 'utf8');
  assert.ok(/Apache-2\.0/.test(lisensiOcr) && lisensiOcr.includes(TESSERACT.bahasa.ind.sha256));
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
  ['heic ke jpg', 'heic-ke-jpg'], ['convert heic to jpg', 'heic-ke-jpg'],
  ['heic to png', 'heic-ke-jpg'], ['foto iphone ke jpg', 'heic-ke-jpg'],
  ['ubah format heic', 'heic-ke-jpg'],
  ['ocr online', 'ocr-gambar'], ['ocr gambar', 'ocr-gambar'],
  ['foto jadi teks', 'ocr-gambar'], ['ocr bahasa indonesia', 'ocr-gambar'],
  ['ekstrak teks gambar', 'ocr-gambar'],
];
test('pencarian palet TAM-8: posisi 0', () => {
  for (const [q, e] of QUERIES)
    assert.equal(paletteSearch(q)[0]?.slug, e, `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
});
test('pencarian wasm TAM-8: posisi 0', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-tam8-${process.pid}.cjs`;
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
const hasDist = Object.keys(HARAP).every((s) => existsSync(join(DIST, `tools/${s}/index.html`)));
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
const norm = (s) => unesc(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
function walkFiles(d, ext) { const out = [];
  for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name);
    if (e.isDirectory()) out.push(...walkFiles(p, ext));
    else if (e.name.endsWith(ext)) out.push(p); } return out; }

test('dist TAM-8: aritmetika 271/272, llms, FAQ=schema, silang',
  { skip: !hasDist && 'dist TAM-8 belum dibangun' }, () => {
    const locs = [...readFileSync(join(DIST, 'sitemap.xml'), 'utf8')
      .matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.equal(walkFiles(DIST, '.html').length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.match(llms, regexJumlahAlat());
    for (const slug of Object.keys(HARAP)) {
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
      'heic-ke-jpg': ['image-format-converter', 'image-compressor', 'exif-viewer', 'kompres-target-kb', 'ocr-gambar'],
      'ocr-gambar': ['heic-ke-jpg', 'pdf-extract-text', 'word-counter', 'pii-redact'] };
    for (const [slug, saudara] of Object.entries(pasangan)) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      for (const s of saudara) assert.ok(html.includes(`/tools/${s}/`), `${slug} -> ${s}`);
    }
    for (const [saudara, slug] of [['image-format-converter', 'heic-ke-jpg'],
      ['exif-viewer', 'heic-ke-jpg'], ['image-compressor', 'heic-ke-jpg'],
      ['kompres-target-kb', 'heic-ke-jpg'], ['pdf-extract-text', 'ocr-gambar'],
      ['word-counter', 'ocr-gambar'], ['pii-redact', 'ocr-gambar']]) {
      const html = readFileSync(join(DIST, `tools/${saudara}/index.html`), 'utf8');
      assert.ok(html.includes(`/tools/${slug}/`), `${saudara} -> ${slug} (balik)`);
    }
  });

test('dist TAM-8: nol tautan mati, engine lazy, CSP, lisensi',
  { skip: !hasDist && 'dist TAM-8 belum dibangun' }, () => {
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
    for (const halaman of ['index.html', 'kategori/gambar-grafik/index.html']) {
      const h = readFileSync(join(DIST, halaman), 'utf8');
      assert.ok(!h.includes('.wasm'), `${halaman} tanpa wasm`);
      assert.ok(!/heic-to-csp|tesseract|traineddata/.test(h), `${halaman} tanpa chunk TAM-8`);
    }
    const heic = join(DIST, 'heic/heic-to-csp-1.6.7.js');
    assert.ok(existsSync(heic), 'heic-to di dist');
    assert.equal(statSync(heic).size, HEIC_TO.bytes);
    console.log(`heic-to csp: ${statSync(heic).size} B raw / ${gzipSync(readFileSync(heic)).length} B gzip`);
    for (const c of TESSERACT.core) {
      const p = join(DIST, 'tesseract/core', c.nama);
      assert.ok(existsSync(p), c.nama);
      assert.equal(statSync(p).size, c.bytes);
      console.log(`${c.nama}: ${c.bytes} B raw / ${gzipSync(readFileSync(p)).length} B gzip`);
    }
    for (const [kode, info] of Object.entries(TESSERACT.bahasa)) {
      const p = join(DIST, 'tesseract/lang', `${kode}.traineddata.gz`);
      assert.ok(existsSync(p), kode);
      assert.equal(createHash('sha256').update(readFileSync(p)).digest('hex'), info.sha256, kode);
    }
    for (const lisensi of ['heic-to-LGPL-3.0.txt', 'tesseract-Apache-2.0.txt'])
      assert.ok(existsSync(join(DIST, 'licenses', lisensi)), lisensi);
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"));
    assert.ok(headers.includes("default-src 'self';"));
    assert.ok(headers.includes("worker-src 'self' blob:;"));
  });
