// Tes Node Sprint KAR-4: generator-surat-resmi (template per jenis
// memuat field wajibnya, tanggal Indonesia, terbilang nominal,
// meterai + gambar tanda tangan di layout/PDF, justify) +
// tanda-tangan (ketebalan kecepatan, bounding box goresan fixture,
// threshold foto kontras rendah dilaporkan, font OFL self-host) +
// registry/gradien/glyph/pencarian dua jalur.
// Jalankan: node --test tests/karier-kar4.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  SURAT_TEMPLATES, templateSurat, emptyCommon, exampleSurat,
  buildSurat, previewSurat, formatNominal,
} from '../src/lib/karier-pipeline/surat-resmi.ts';
import {
  strokeWidths, alphaBBox, thresholdPhoto, colorizeAlpha, HANDWRITING_STYLES,
} from '../src/lib/karier-pipeline/tanda-tangan.ts';
import { renderA4Pdf } from '../src/lib/karier-pipeline/a4.ts';
import { TOOL_GRADIENTS, CATEGORY_GRADIENTS } from '../src/lib/categories.ts';
import { GLYPHS } from '../src/lib/glyphs.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { jumlahTool } from './helpers/aritmetika.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// PNG transparan 1x1 valid untuk fixture gambar tanda tangan.
const PNG_1PX = new Uint8Array(Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=',
  'base64',
));

test('surat: 7 jenis template, contoh tiap jenis lengkap 1 halaman', () => {
  assert.deepEqual(SURAT_TEMPLATES.map((t) => t.id),
    ['izin-kerja', 'izin-sekolah', 'kuasa', 'resign', 'cuti', 'keterangan', 'pernyataan']);
  for (const t of SURAT_TEMPLATES) {
    const { values, common } = exampleSurat(t);
    const built = buildSurat(t, values, common);
    assert.deepEqual(built.missing, [], `${t.id} missing=${built.missing}`);
    assert.equal(previewSurat(built.blocks).length, 1, `${t.id} halaman`);
    assert.ok(built.plainText.length > 200, t.id);
  }
});

test('surat: field wajib per jenis (kuasa pemberi/penerima, resign tanggal efektif)', () => {
  const kuasa = templateSurat('kuasa');
  const keys = kuasa.fields.filter((x) => x.required).map((x) => x.key);
  assert.ok(keys.includes('pemberiNama') && keys.includes('penerimaNama') && keys.includes('keperluan'));
  assert.equal(kuasa.meteraiDefault, true);
  assert.equal(templateSurat('pernyataan').meteraiDefault, true);
  assert.ok(templateSurat('resign').fields.some((x) => x.key === 'tanggalEfektif' && x.type === 'date'));
  assert.ok(templateSurat('izin-sekolah').fields.some((x) => x.key === 'namaAnak'));
});

test('surat: field kosong tersorot placeholder, tidak memblokir build', () => {
  const t = templateSurat('izin-kerja');
  const built = buildSurat(t, {}, emptyCommon(t));
  assert.ok(built.missing.includes('Nama lengkap'));
  assert.ok(built.missing.includes('Kota'));
  assert.match(built.plainText, /\[Nama lengkap\]/);
  assert.ok(built.blocks.length > 5);
});

test('surat: tanggal Indonesia otomatis + kop/nomor/perihal', () => {
  const t = templateSurat('keterangan');
  const { values, common } = exampleSurat(t);
  common.tanggalISO = '2026-12-12';
  common.nomor = '001/RT-001/XII/2026';
  const built = buildSurat(t, values, common);
  assert.match(built.plainText, /Jakarta, 12 Desember 2026/);
  assert.match(built.plainText, /SURAT KETERANGAN/);
  assert.match(built.plainText, /Nomor: 001\/RT-001\/XII\/2026/);
  assert.match(built.plainText, /RT 001 \/ RW 002 KELURAHAN CONTOH/); // kop
});

test('surat: nominal terbilang mesin existing di kuasa/pernyataan', () => {
  assert.equal(formatNominal('10000000'), 'Rp10.000.000 (sepuluh juta rupiah)');
  assert.equal(formatNominal(''), '');
  const t = templateSurat('kuasa');
  const { values, common } = exampleSurat(t);
  values.nominal = '2500000';
  const built = buildSurat(t, values, common);
  assert.match(built.plainText, /Rp2\.500\.000 \(dua juta lima ratus ribu rupiah\)/);
});

test('surat: kotak meterai + gambar tanda tangan terposisi di layout, justify aktif', () => {
  const t = templateSurat('kuasa');
  const { values, common } = exampleSurat(t);
  const sig = { src: 'data:image/png;base64,x', png: PNG_1PX, width: 150, height: 56 };
  const built = buildSurat(t, values, common, sig);
  const pages = previewSurat(built.blocks);
  assert.equal(pages[0].images.length, 1);
  assert.match(pages[0].images[0].sideBox.label, /Meterai/);
  assert.ok(pages[0].lines.some((l) => l.justify && l.targetWidth > 400), 'baris justify');
  // Tanpa gambar: kotak meterai berdiri sendiri.
  const noSig = previewSurat(buildSurat(t, values, common).blocks);
  assert.equal(noSig[0].boxes.length, 1);
  assert.match(noSig[0].boxes[0].label, /Rp10\.000/);
});

test('surat: PDF teks terekstrak memuat judul + nama, gambar tertanam', async () => {
  const t = templateSurat('kuasa');
  const { values, common } = exampleSurat(t);
  const sig = { src: 'data:image/png;base64,x', png: PNG_1PX, width: 150, height: 56 };
  const bytes = await renderA4Pdf(buildSurat(t, values, common, sig).blocks, {
    fontFamily: 'times', lineHeight: 1.5, title: 'Surat Kuasa fixture',
  });
  assert.ok(bytes.length > 1000 && bytes.length < 80_000, `bytes=${bytes.length}`);
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: false }).promise;
  let text = '';
  for (let p = 1; p <= doc.numPages; p++) {
    const content = await (await doc.getPage(p)).getTextContent();
    text += content.items.map((it) => it.str).join(' ');
  }
  assert.equal(doc.numPages, 1);
  assert.match(text, /SURAT KUASA/);
  assert.match(text, /Budi Contoh Santoso/);
  assert.match(text, /Sari Contoh Wulandari/);
});

test('tanda-tangan: goresan lambat lebih tebal dari cepat, dalam batas', () => {
  const slow = strokeWidths(
    [{ x: 0, y: 0, t: 0 }, { x: 2, y: 0, t: 50 }, { x: 4, y: 0, t: 100 }, { x: 6, y: 0, t: 150 }], 3);
  const fast = strokeWidths(
    [{ x: 0, y: 0, t: 0 }, { x: 60, y: 0, t: 16 }, { x: 120, y: 0, t: 32 }, { x: 180, y: 0, t: 48 }], 3);
  assert.ok(slow.at(-1) > fast.at(-1), `slow=${slow.at(-1)} fast=${fast.at(-1)}`);
  for (const w of [...slow, ...fast]) assert.ok(w >= 3 * 0.4 && w <= 3 * 1.65, `w=${w}`);
});

test('tanda-tangan: bounding box goresan fixture + padding dijepit tepi', () => {
  const w = 20, h = 10;
  const alpha = new Uint8ClampedArray(w * h);
  for (let y = 3; y <= 5; y++) for (let x = 5; x <= 12; x++) alpha[y * w + x] = 255;
  assert.deepEqual(alphaBBox(alpha, w, h), { x: 5, y: 3, width: 8, height: 3 });
  assert.deepEqual(alphaBBox(alpha, w, h, 8, 10), { x: 0, y: 0, width: 20, height: 10 });
  assert.equal(alphaBBox(new Uint8ClampedArray(w * h), w, h), null);
});

function photoFixture(w, h, bg, inkValue) {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = bg;
    rgba[i * 4 + 3] = 255;
  }
  // Goresan diagonal gelap di tengah.
  for (let x = 10; x < w - 10; x++) {
    const y = Math.round(h / 2 + Math.sin(x / 8) * 6);
    for (let dy = -1; dy <= 1; dy++) {
      const i = (y + dy) * w + x;
      rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = inkValue;
    }
  }
  return rgba;
}

test('tanda-tangan: threshold foto kertas putih bersih, latar terhapus', () => {
  const w = 120, h = 60;
  const result = thresholdPhoto(photoFixture(w, h, 245, 30), w, h, 50);
  assert.equal(result.lowContrast, false);
  assert.equal(result.tooDark, false);
  assert.ok(result.inkRatio > 0.01 && result.inkRatio < 0.2, `ink=${result.inkRatio}`);
  assert.equal(result.alpha[0], 0); // sudut kertas = transparan
  const box = alphaBBox(result.alpha, w, h, 8, 4);
  assert.ok(box && box.width > 80 && box.height < 30, JSON.stringify(box));
  const colored = colorizeAlpha(result.alpha, [29, 63, 160]);
  assert.equal(colored.length, w * h * 4);
});

test('tanda-tangan: foto kontras rendah dilaporkan, bukan diam-diam', () => {
  const w = 120, h = 60;
  const result = thresholdPhoto(photoFixture(w, h, 205, 188), w, h, 50);
  assert.equal(result.lowContrast, true, `contrast=${result.contrast}`);
  const dark = thresholdPhoto(photoFixture(w, h, 60, 20), w, h, 100);
  assert.equal(dark.tooDark, true, `ink=${dark.inkRatio}`);
});

test('tanda-tangan: font tulisan tangan OFL self-host + berkas lisensi (U-3)', () => {
  assert.equal(HANDWRITING_STYLES.length, 3);
  for (const style of HANDWRITING_STYLES) {
    const file = join(root, 'public', style.file);
    assert.ok(existsSync(file), style.file);
    const bytes = readFileSync(file);
    assert.equal(bytes.subarray(0, 4).toString('latin1'), 'wOF2', style.file);
  }
  for (const lic of ['OFL-Caveat.txt', 'OFL-DancingScript.txt', 'OFL-GreatVibes.txt']) {
    const text = readFileSync(join(root, 'public/fonts', lic), 'utf8');
    assert.match(text, /SIL Open Font License, Version 1\.1/, lic);
  }
});

test('registry KAR-4: dua tool keywords=tags spec, FAQ, total 246', () => {
  const surat = JSON.parse(readFileSync(join(root, 'src/content/tools/generator-surat-resmi.json'), 'utf8'));
  const tanda = JSON.parse(readFileSync(join(root, 'src/content/tools/tanda-tangan.json'), 'utf8'));
  for (const e of [surat, tanda]) {
    assert.equal(e.category, 'Karier & Administrasi Indonesia');
    assert.equal(e.compiler, 'js');
    assert.deepEqual(e.keywords, e.tags);
    assert.ok(e.faq.length >= 4);
    for (const f of e.faq) assert.ok(f.q.length > 10 && f.a.length > 30, f.q);
    assert.ok(e.howTo.length >= 3);
  }
  assert.deepEqual(surat.keywords,
    ['surat resmi', 'surat izin kerja', 'surat kuasa', 'surat resign', 'surat cuti', 'contoh surat', 'format surat', 'surat keterangan']);
  assert.equal(surat.title, 'Generator Surat Resmi');
  assert.equal(surat.seoTitle, 'Generator Surat Resmi Gratis — Izin, Kuasa, Resign, Cuti (PDF)');
  assert.deepEqual(tanda.keywords,
    ['tanda tangan', 'tanda tangan online', 'tanda tangan png', 'ttd digital', 'buat tanda tangan', 'signature']);
  assert.equal(tanda.title, 'Pembuat Tanda Tangan Online');
  assert.equal(tanda.seoTitle, 'Buat Tanda Tangan PNG Transparan Online — Gratis, Tanpa Upload');
  assert.match(tanda.description, /bukan TTE tersertifikasi/);
  assert.ok(GLYPHS['generator-surat-resmi'] && GLYPHS['tanda-tangan']);
  const files = readdirSync(join(root, 'src/content/tools')).filter((f) => f.endsWith('.json'));
  assert.equal(files.length, jumlahTool(), 'total tool dinamis dari registry');
});

test('gradien KAR-4 bebas tabrakan dua arah vs semua pasangan terdaftar', () => {
  for (const slug of ['generator-surat-resmi', 'tanda-tangan']) {
    const pair = TOOL_GRADIENTS[slug];
    assert.ok(pair, `gradien ${slug}`);
    const key = pair.join('>');
    const rev = [...pair].reverse().join('>');
    for (const [other, g] of Object.entries(TOOL_GRADIENTS)) {
      if (other === slug) continue;
      assert.notEqual(g.join('>'), key, `${slug} tabrakan searah ${other}`);
      assert.notEqual(g.join('>'), rev, `${slug} tabrakan berbalik ${other}`);
    }
    for (const [cat, g] of Object.entries(CATEGORY_GRADIENTS)) {
      assert.notEqual(g.join('>'), key, `${slug} tabrakan kategori ${cat}`);
      assert.notEqual(g.join('>'), rev, `${slug} tabrakan kategori berbalik ${cat}`);
    }
  }
});

function paletteSearch(query) {
  const registry = readdirSync(join(root, 'src/content/tools')).filter((f) => f.endsWith('.json'))
    .map((f) => ({ slug: f.replace(/\.json$/, ''), ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
  const q = query.toLowerCase();
  return registry.map((t) => {
    const title = t.title.toLowerCase();
    const score = title.startsWith(q) ? 3 : title.includes(q) ? 2
      : (searchTerms(t.keywords, t.tags).join(' ') + ' ' + t.category).toLowerCase().includes(q) ? 1 : 0;
    return { slug: t.slug, score, title: t.title };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
}

test('pencarian palet: kueri kepala KAR-4 posisi 0', () => {
  assert.equal(paletteSearch('surat kuasa')[0]?.slug, 'generator-surat-resmi');
  assert.equal(paletteSearch('surat izin kerja')[0]?.slug, 'generator-surat-resmi');
  assert.equal(paletteSearch('tanda tangan')[0]?.slug, 'tanda-tangan');
});

test('pencarian wasm: kueri kepala KAR-4 posisi 0', async () => {
  const { createRequire } = await import('node:module');
  const { writeFileSync } = await import('node:fs');
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-search-kar4-${process.pid}.cjs`;
  writeFileSync(tmp, readFileSync(join(process.env.HOME, '.local/toolchains/tinygo/targets/wasm_exec.js'), 'utf8'));
  delete require.cache[tmp];
  require(tmp);
  const go = new globalThis.Go();
  const bytes = readFileSync(join(root, 'public/wasm', manifest['search']));
  const { instance } = await WebAssembly.instantiate(bytes, go.importObject);
  void go.run(instance);
  for (let i = 0; i < 200 && typeof globalThis.wasmRun !== 'function'; i++) {
    await new Promise((r) => setTimeout(r, 10));
  }
  assert.equal(typeof globalThis.wasmRun, 'function');
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const search = (q) => {
    const res = globalThis.wasmRun(enc.encode(q), JSON.stringify({ limit: 8 }));
    assert.ok(res.ok, res.error);
    return JSON.parse(dec.decode(res.data)).hits;
  };
  assert.equal(search('surat kuasa')[0]?.id, 'generator-surat-resmi');
  assert.equal(search('tanda tangan')[0]?.id, 'tanda-tangan');
});
