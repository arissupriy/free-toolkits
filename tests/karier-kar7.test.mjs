// Tes Node Sprint KAR-7: label-pengiriman (layout 100×150 + font
// menyusut bertahap + peringatan meluber, barcode Code128 mengkode
// teks resi persis, batch CSV pemetaan + baris duplikat/kosong
// ditandai, PDF thermal persis mm + A4 4-up berskala jujur) +
// registry/gradien/glyph/pencarian dua jalur. Semua data SINTETIS.
// Jalankan: node --test tests/karier-kar7.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument } from 'pdf-lib';

import {
  LABEL_MM, MM, A4_4UP_SCALE, A4_4UP_LABEL_MM, EXAMPLE_LABEL, emptyLabel,
  validateLabel, code128Modules, layoutLabel,
  guessMapping, mapCsvRows, CSV_TEMPLATE,
} from '../src/lib/karier-pipeline/label-pengiriman.ts';
import { renderLabelsPdf } from '../src/lib/karier-pipeline/label-pdf.ts';
import { TOOL_GRADIENTS, CATEGORY_GRADIENTS } from '../src/lib/categories.ts';
import { GLYPHS } from '../src/lib/glyphs.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { jumlahTool } from './helpers/aritmetika.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sender = { pengirim: 'Toko Contoh', pengirimAlamat: 'Jl. Asia Afrika No. 8, Bandung', pengirimHp: '082100000000', ekspedisi: 'JNE', layanan: 'REG' };

test('layout contoh: rasio 100×150 persis, tanpa menyusut/meluber', () => {
  const lay = layoutLabel(EXAMPLE_LABEL);
  assert.ok(Math.abs(lay.width - 100 * MM) < 0.01);
  assert.ok(Math.abs(lay.height - 150 * MM) < 0.01);
  assert.equal(lay.shrinkStep, 0);
  assert.equal(lay.overflow, false);
  assert.ok(lay.penerima.lines.some((l) => l.text.includes('Sari Contoh')));
  assert.ok(lay.pengirim.lines.some((l) => l.text.includes('Toko Contoh')));
});

test('alamat panjang: font menyusut bertahap sebelum dinyatakan meluber', () => {
  const long = {
    ...EXAMPLE_LABEL,
    penerimaAlamat: 'Jl. Panjang Sekali Nomor 123 RT 10 RW 20 Kelurahan Sukamaju Kecamatan Coblong Kota Bandung Provinsi Jawa Barat 40135 dekat pasar dan masjid besar sebelah gang kedua dari ujung jalan utama kota, patokan warung kopi di pojok perempatan besar, masuk gang ketiga rumah cat hijau nomor dua puluh lima dari ujung',
    catatan: 'Isi: paket contoh dengan catatan yang cukup panjang untuk memakan ruang label thermal ini',
  };
  const lay = layoutLabel(long);
  assert.ok(lay.shrinkStep > 0, `step ${lay.shrinkStep}`);
  const huge = { ...long, penerimaAlamat: long.penerimaAlamat.repeat(4), catatan: long.catatan.repeat(3) };
  const lay2 = layoutLabel(huge);
  assert.equal(lay2.overflow, true);
  assert.ok(lay2.truncatedLines > 0);
});

test('validasi: penerima/alamat kosong fatal; resi kosong/non-ASCII peringatan', () => {
  const v = validateLabel(emptyLabel());
  assert.equal(v.fatal.length, 2);
  assert.ok(v.warn.some((w) => w.includes('Tanpa nomor resi')));
  const v2 = validateLabel({ ...EXAMPLE_LABEL, resi: 'RESI-É-123' });
  assert.ok(v2.warn.some((w) => w.includes('non-ASCII')));
  assert.deepEqual(validateLabel(EXAMPLE_LABEL), { fatal: [], warn: [] });
});

test('barcode Code128 mengkode teks resi persis (start/stop/panjang modul)', () => {
  const m = code128Modules('JNE1234567890CONTOH');
  assert.ok(m && /^[01]+$/.test(m));
  // Simbol Code128 = 11 modul; stop = 13 modul di ekor.
  assert.equal((m.length - 13) % 11, 0);
  assert.equal(m.slice(-13), '1100011101011'); // pola stop Code128
  assert.ok(['11010010000', '11010011100', '11010000100'].includes(m.slice(0, 11)), 'start A/B/C');
  // Resi berbeda satu karakter -> pola berbeda; resi sama -> identik.
  assert.notEqual(code128Modules('JNE1234567890CONTOH'), code128Modules('JNE1234567890CONTOI'));
  assert.equal(code128Modules('ABC123'), code128Modules('ABC123'));
  assert.equal(code128Modules(''), null);
  assert.equal(code128Modules('RESI-É'), null);
});

test('pemetaan kolom CSV ditebak dari header Indonesia/Inggris', () => {
  const map = guessMapping(['Nama Penerima', 'Alamat Lengkap', 'No HP', 'No Resi', 'Kurir', 'Layanan', 'Catatan']);
  assert.deepEqual(map, {
    penerima: 'Nama Penerima', penerimaAlamat: 'Alamat Lengkap', penerimaHp: 'No HP',
    resi: 'No Resi', ekspedisi: 'Kurir', layanan: 'Layanan', catatan: 'Catatan',
  });
  const en = guessMapping(['recipient', 'address', 'phone', 'awb']);
  assert.equal(en.penerima, 'recipient');
  assert.equal(en.resi, 'awb');
});

test('batch CSV: baris kosong fatal, resi duplikat ditandai, pengirim terisi', () => {
  const rows = [
    { penerima: 'Sari Contoh', alamat: 'Jl. Merdeka 10, Bandung', hp: '081200000000', resi: 'JNE001CONTOH', ekspedisi: '', layanan: '', catatan: '' },
    { penerima: '', alamat: '', hp: '', resi: 'JNE002CONTOH', ekspedisi: '', layanan: '', catatan: '' },
    { penerima: 'Budi Contoh', alamat: 'Jl. Sudirman 25, Jakarta', hp: '', resi: 'jne001contoh', ekspedisi: 'SiCepat', layanan: 'BEST', catatan: 'Fragile' },
  ];
  const map = guessMapping(Object.keys(rows[0]));
  const batch = mapCsvRows(rows, map, sender);
  assert.equal(batch.length, 3);
  assert.deepEqual(batch[0].fatal, []);
  assert.equal(batch[0].label.pengirim, 'Toko Contoh');
  assert.equal(batch[0].label.ekspedisi, 'JNE'); // fallback profil
  assert.ok(batch[1].fatal.length >= 2);
  assert.ok(batch[2].warn.some((w) => w.includes('duplikat dengan baris 1')));
  assert.equal(batch[2].label.ekspedisi, 'SiCepat');
});

test('template CSV contoh berheader yang dikenali pemetaan', () => {
  const headers = CSV_TEMPLATE.split('\n')[0].split(',');
  const map = guessMapping(headers);
  assert.equal(Object.keys(map).length, 7);
  assert.match(CSV_TEMPLATE, /CONTOH/);
});

test('PDF thermal: halaman persis 100×150 mm, teks resi+penerima terekstrak', async () => {
  const bytes = await renderLabelsPdf([EXAMPLE_LABEL, { ...EXAMPLE_LABEL, penerima: 'Budi Contoh', resi: 'JNE999CONTOH' }], 'thermal');
  const doc = await PDFDocument.load(bytes);
  assert.equal(doc.getPageCount(), 2);
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    assert.ok(Math.abs(width / MM - 100) < 0.05, `lebar ${width / MM}mm`);
    assert.ok(Math.abs(height / MM - 150) < 0.05, `tinggi ${height / MM}mm`);
  }
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: false }).promise;
  const text = (await (await pdf.getPage(1)).getTextContent()).items.map((i) => i.str).join(' ');
  assert.match(text, /Sari Contoh/);
  assert.match(text, /JNE1234567890CONTOH/);
  assert.match(text, /Bukan label resmi ekspedisi/);
});

test('PDF A4 4-up: halaman A4, 5 label = 2 halaman, skala dinyatakan <100%', async () => {
  assert.ok(A4_4UP_SCALE < 1 && A4_4UP_SCALE > 0.9, `skala ${A4_4UP_SCALE}`);
  assert.ok(A4_4UP_LABEL_MM.w < 100 && A4_4UP_LABEL_MM.h < 150);
  const five = Array.from({ length: 5 }, (_, i) => ({ ...EXAMPLE_LABEL, resi: `JNE00${i}CONTOH` }));
  const bytes = await renderLabelsPdf(five, 'a4');
  const doc = await PDFDocument.load(bytes);
  assert.equal(doc.getPageCount(), 2);
  const { width, height } = doc.getPage(0).getSize();
  assert.ok(Math.abs(width / MM - 210) < 0.05);
  assert.ok(Math.abs(height / MM - 297) < 0.05);
});

test('privasi konstruksi: hanya profil pengirim lokal, nol kirim/log', () => {
  const comp = readFileSync(join(root, 'src/components/tools/LabelPengirimanTool.astro'), 'utf8');
  const lib = readFileSync(join(root, 'src/lib/karier-pipeline/label-pengiriman.ts'), 'utf8');
  for (const src of [comp, lib]) {
    assert.ok(!/console\.|fetch\(|XMLHttpRequest|sendBeacon|sessionStorage|indexedDB/.test(src));
  }
  // Satu-satunya kunci storage = profil pengirim berlabel dapat dihapus.
  assert.match(comp, /free\.label-pengiriman\.pengirim\.v1|SENDER_STORE_KEY/);
  assert.ok(!/localStorage\.setItem\((?!SENDER_STORE_KEY)/.test(comp));
});

test('registry KAR-7: keywords=tags spec, FAQ 5, seoTitle spec, total 246', () => {
  const files = readdirSync(join(root, 'src/content/tools')).filter((f) => f.endsWith('.json'));
  assert.equal(files.length, jumlahTool(), 'total tool dinamis dari registry');
  const d = JSON.parse(readFileSync(join(root, 'src/content/tools/label-pengiriman.json'), 'utf8'));
  assert.deepEqual(d.keywords, d.tags);
  assert.deepEqual(d.keywords, ['label pengiriman', 'label thermal', 'label olshop', 'cetak label', 'label 100x150', 'resi']);
  assert.equal(d.faq.length, 5);
  assert.equal(d.category, 'Karier & Administrasi Indonesia');
  assert.equal(d.compiler, 'js');
  assert.equal(d.title, 'Pembuat Label Pengiriman');
  assert.equal(d.seoTitle, 'Buat Label Pengiriman 100×150 Gratis — Batch CSV, Tanpa Upload');
  assert.match(d.description, /tidak diunggah/);
});

test('gradien + glyph KAR-7 bebas tabrakan dua arah', () => {
  assert.ok(GLYPHS['label-pengiriman']?.length > 40);
  const pair = TOOL_GRADIENTS['label-pengiriman'];
  assert.ok(pair);
  const key = pair.join('>');
  const rev = [...pair].reverse().join('>');
  for (const [other, g] of Object.entries(TOOL_GRADIENTS)) {
    if (other === 'label-pengiriman') continue;
    assert.notEqual(g.join('>'), key, `tabrakan searah ${other}`);
    assert.notEqual(g.join('>'), rev, `tabrakan berbalik ${other}`);
  }
  for (const [cat, g] of Object.entries(CATEGORY_GRADIENTS)) {
    assert.notEqual(g.join('>'), key, `tabrakan kategori ${cat}`);
    assert.notEqual(g.join('>'), rev, `tabrakan kategori berbalik ${cat}`);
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

test('pencarian palet: kueri kepala KAR-7 posisi 0', () => {
  assert.equal(paletteSearch('label pengiriman')[0]?.slug, 'label-pengiriman');
  assert.equal(paletteSearch('label thermal')[0]?.slug, 'label-pengiriman');
  assert.equal(paletteSearch('label olshop')[0]?.slug, 'label-pengiriman');
});

test('pencarian wasm: kueri kepala KAR-7 posisi 0', async () => {
  const { createRequire } = await import('node:module');
  const { writeFileSync } = await import('node:fs');
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-search-kar7-${process.pid}.cjs`;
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
  assert.equal(search('label pengiriman')[0]?.id, 'label-pengiriman');
  assert.equal(search('label thermal')[0]?.id, 'label-pengiriman');
  assert.equal(search('cetak label olshop')[0]?.id, 'label-pengiriman');
});
