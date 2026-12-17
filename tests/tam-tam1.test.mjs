// Tes Sprint TAM-1 (Fase 6 tambahan kategori lama):
// twibbon spec §5.1.5 + bionic-reading §5.5.1 +
// kalkulator-ipk §5.8.1 + qris-decoder §5.9.3
// (252/18/271/272, census 777). Unit: parser EMVCo TLV +
// CRC16 dikunci fixture payload valid/rusak/bukan-QRIS,
// fiksasi bionic, hitung IPS/IPK/target + parse transkrip
// fixture format umum, geometri twibbon + transparansi
// frame. Registry keywords=tags FAQ 5, gradien D-11/glyph,
// CROSS_LINKS dua arah, pencarian dua jalur, dist
// aritmetika/FAQ tampil=schema/nol tautan mati/chunk lazy/
// CSP. Smoke CDP: tam-tam1-smoke.mjs. Safari/Firefox/
// perangkat nyata/kamera nyata UNVERIFIED headless.
// Jalankan: node --test tests/tam-tam1.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { crc16Ccitt, uraiQris, ringkasanQris }
  from '../src/lib/tambahan-pipeline/qris.ts';
import { panjangFiksasi, fiksasiKata, fiksasiParagraf, pisahParagraf, htmlBionic }
  from '../src/lib/tambahan-pipeline/bionic.ts';
import {
  SKALA_PRESET, CONTOH_BARIS, hitungIps, ipkGabungan, kebutuhanTarget,
  parseTranskrip, csvIpk,
} from '../src/lib/tambahan-pipeline/ipk.ts';
import {
  RASIO_TWIBBON, jepitTransform, ukuranFotoDiKanvas, fotoTerlaluKecil,
  pecahanTransparan,
} from '../src/lib/tambahan-pipeline/twibbon.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));

// ---------- QRIS: fixture payload ----------
const tlv = (t, v) => t + String(v.length).padStart(2, '0') + v;
function buatFixture({ jenis = '12', nominal = '25000', merchant = 'WARUNG MAKMUR',
  kota = 'BANDUNG', gui = 'ID.CO.QRIS.WWW', negara = 'ID', mataUang = '360' } = {}) {
  const mai = tlv('00', gui) + tlv('01', '936009143123456789')
    + tlv('02', '123456789012345') + tlv('03', 'UMI');
  let p = tlv('00', '01') + tlv('01', jenis) + tlv('26', mai)
    + tlv('52', '5411') + tlv('53', mataUang)
    + (nominal ? tlv('54', nominal) : '')
    + tlv('58', negara) + tlv('59', merchant)
    + (kota ? tlv('60', kota) : '') + tlv('61', '40115')
    + tlv('62', tlv('03', 'CABANG DAGO') + tlv('07', 'TERM01')) + '6304';
  return p + crc16Ccitt(p);
}

test('CRC16-CCITT vektor baku + fixture QRIS dinamis valid terurai penuh', () => {
  assert.equal(crc16Ccitt('123456789'), '29B1', 'vektor cek CRC16-CCITT-FALSE');
  const payload = buatFixture();
  const h = uraiQris(payload);
  assert.equal(h.emvco, true);
  assert.equal(h.qris, true);
  assert.equal(h.crc.valid, true);
  assert.equal(h.merchant, 'WARUNG MAKMUR');
  assert.equal(h.kota, 'BANDUNG');
  assert.equal(h.nominal, 25000);
  assert.equal(h.jenis, 'dinamis');
  assert.equal(h.mcc, '5411');
  assert.deepEqual(h.peringatan, []);
  const akun = h.segmen.find((s) => s.tag === '26');
  assert.equal(akun.anak.find((a) => a.tag === '00').nilai, 'ID.CO.QRIS.WWW');
  assert.equal(akun.anak.find((a) => a.tag === '03').nilai, 'UMI');
  const tambahan = h.segmen.find((s) => s.tag === '62');
  assert.equal(tambahan.anak.find((a) => a.tag === '03').nilai, 'CABANG DAGO');
  for (const s of h.segmen) assert.ok(s.penjelasan.length > 20, `penjelasan tag ${s.tag}`);
  const laporan = ringkasanQris(h, payload);
  assert.match(laporan, /WARUNG MAKMUR/);
  assert.match(laporan, /CRC valid hanya berarti payload utuh/);
});

test('QRIS statis tanpa nominal + tanda bahaya terdeteksi beralasan', () => {
  const statis = uraiQris(buatFixture({ jenis: '11', nominal: '' }));
  assert.equal(statis.jenis, 'statis');
  assert.equal(statis.nominal, null);
  assert.deepEqual(statis.peringatan, []);

  const statisBerNominal = uraiQris(buatFixture({ jenis: '11', nominal: '50000' }));
  assert.ok(statisBerNominal.peringatan.some((p) => /statis tetapi nominal/.test(p)));

  const namaMengecoh = uraiQris(buatFixture({ merchant: 'QRIS DANA RESMI' }));
  assert.ok(namaMengecoh.peringatan.some((p) => /mengecoh/.test(p)));

  const bukanQris = uraiQris(buatFixture({ gui: 'SG.SGQR.WWW', negara: 'SG', mataUang: '702' }));
  assert.equal(bukanQris.emvco, true);
  assert.equal(bukanQris.qris, false);
  assert.ok(bukanQris.peringatan.some((p) => /bukan QRIS Indonesia/.test(p)));
  assert.ok(bukanQris.peringatan.some((p) => /Negara merchant/.test(p)));
});

test('payload rusak/bukan EMVCo dinyatakan apa adanya, tidak melempar', () => {
  const valid = buatFixture();
  const rusak = valid.slice(0, -1) + (valid.endsWith('0') ? '1' : '0');
  const h = uraiQris(rusak);
  assert.equal(h.crc.valid, false);
  assert.ok(h.peringatan.some((p) => /CRC tidak cocok/.test(p)));

  const terpotong = uraiQris(valid.slice(0, 40));
  assert.equal(terpotong.emvco, false);
  assert.ok(terpotong.galat.length > 0);

  for (const bukan of ['https://example.com', 'WIFI:T:WPA;S:Rumah;;', '', 'halo']) {
    const x = uraiQris(bukan);
    assert.equal(x.emvco, false, bukan);
    assert.equal(x.qris, false, bukan);
  }
});

// ---------- Bionic ----------
test('fiksasi bionic: proporsi, tanda baca, kata pendek, HTML aman', () => {
  assert.equal(panjangFiksasi(1, 0.45), 1);
  assert.equal(panjangFiksasi(2, 0.45), 1);
  assert.equal(panjangFiksasi(10, 0.5), 5);
  assert.equal(panjangFiksasi(10, 0.85), 9, 'tidak menebalkan seluruh kata panjang');
  assert.deepEqual(fiksasiKata('membaca', 0.45), { tebal: 'mem', sisa: 'baca' });
  assert.deepEqual(fiksasiKata('"halo,"', 0.5), { tebal: '"ha', sisa: 'lo,"' });
  assert.deepEqual(fiksasiKata('di', 0.45), { tebal: 'd', sisa: 'i' });
  const par = fiksasiParagraf('satu dua', 0.5);
  assert.equal(par.map((k) => k.tebal + k.sisa).join(''), 'satu dua',
    'rekonstruksi persis teks asal');
  assert.deepEqual(pisahParagraf('a\nb\n\nc'), ['a b', 'c']);
  const html = htmlBionic('<script>alert(1)</script> membaca', 0.45, 19, 1.7, false);
  assert.ok(!html.includes('<script>alert'), 'HTML hasil ter-escape');
  assert.ok(html.includes('<strong>'), 'fiksasi jadi strong');
});

// ---------- IPK ----------
test('hitung IPS contoh + baris bermasalah ditandai bukan NaN', () => {
  const skala = SKALA_PRESET[0];
  const h = hitungIps(CONTOH_BARIS, skala);
  // 3*4 + 3*3.5 + 2*3 + 2*4 + 3*2.5 = 44 poin / 13 SKS
  assert.equal(h.totalSks, 13);
  assert.equal(h.totalPoin, 44);
  assert.ok(Math.abs(h.ips - 44 / 13) < 1e-9);
  const campur = hitungIps([
    { nama: 'A', sks: 3, nilai: 'A' },
    { nama: 'B', sks: 0, nilai: 'B' },
    { nama: 'C', sks: 2, nilai: '' },
    { nama: '', sks: 0, nilai: '' },
  ], skala);
  assert.deepEqual(campur.barisBermasalah, [1, 2], 'baris kosong total tidak ditandai');
  assert.equal(campur.ips, 4);
  assert.equal(hitungIps([], skala).ips, null);
  const gabungan = ipkGabungan(40, 3.0, h);
  assert.ok(Math.abs(gabungan - (120 + 44) / 53) < 1e-9);
});

test('simulasi target: vonis realistis sampai mustahil', () => {
  assert.equal(kebutuhanTarget(120, 40, 60, 3.0).vonis, 'realistis');
  assert.equal(kebutuhanTarget(160, 40, 20, 2.5).vonis, 'tercapai');
  assert.equal(kebutuhanTarget(100, 40, 20, 3.5).vonis, 'mustahil');
  const menantang = kebutuhanTarget(130, 40, 40, 3.375);
  assert.ok(Math.abs(menantang.perlu - 3.5) < 1e-9);
  assert.equal(menantang.vonis, 'menantang');
  assert.equal(kebutuhanTarget(0, 0, 0, 3.5), null);
});

test('parse transkrip fixture format umum + baris gagal beralasan', () => {
  const hasil = parseTranskrip([
    'No\tKode\tMata Kuliah\tSKS\tNilai',
    'IF101\tAlgoritma dan Pemrograman\t3\tA',
    'Kalkulus I;3;AB',
    'Bahasa Indonesia, 2, B',
    'Fisika Dasar 3 BC',
    'A 3 Struktur Data',
    'Baris rusak tanpa nilai',
    'Kimia Dasar 9 A',
  ].join('\n'));
  const ok = hasil.filter((p) => p.baris);
  assert.equal(ok.length, 5, JSON.stringify(hasil));
  assert.deepEqual(ok[0].baris, { nama: 'Algoritma dan Pemrograman', sks: 3, nilai: 'A' });
  assert.deepEqual(ok[2].baris, { nama: 'Bahasa Indonesia', sks: 2, nilai: 'B' });
  assert.deepEqual(ok[4].baris, { nama: 'Struktur Data', sks: 3, nilai: 'A' });
  const gagal = hasil.filter((p) => !p.baris);
  assert.equal(gagal.length, 2);
  for (const g of gagal) assert.ok(g.alasan.length > 5, g.mentah);
  const csv = csvIpk(CONTOH_BARIS, SKALA_PRESET[0],
    hitungIps(CONTOH_BARIS, SKALA_PRESET[0]), 3.09);
  assert.match(csv, /Algoritma & Pemrograman,3,A,4,00,12,00/);
  assert.match(csv, /IPS,3,38/);
});

// ---------- Twibbon ----------
test('geometri twibbon: rasio, cover, jepit, transparansi frame', () => {
  assert.deepEqual(RASIO_TWIBBON.map((r) => [r.w, r.h]),
    [[1080, 1080], [1080, 1350], [1080, 1920]]);
  assert.deepEqual(ukuranFotoDiKanvas(2000, 1000, 1080, 1080, 1),
    { w: 2160, h: 1080 }, 'cover menutupi kanvas');
  assert.equal(fotoTerlaluKecil(800, 800, 1080, 1080), true);
  assert.equal(fotoTerlaluKecil(2000, 2000, 1080, 1080), false);
  assert.deepEqual(jepitTransform({ zoom: 99, dx: 5, dy: -5, putar: 90 }),
    { zoom: 4, dx: 0.6, dy: -0.6, putar: 45 });
  assert.equal(pecahanTransparan([255, 255, 255]), 0, 'frame buram penuh');
  assert.equal(pecahanTransparan([0, 255, 0, 255]), 0.5);
});

// ---------- Komponen: pola wajib ----------
test('komponen TAM-1 memuat konsep + pembeda + tanpa fetch', () => {
  const harap = {
    TwibbonTool: ['data-tw-kanvas', 'data-tw-foto', 'data-tw-frame-file',
      'data-tw-rasio', 'data-tw-zoom', 'data-tw-putar', 'data-tw-nudge',
      'data-tw-garis', 'data-tw-unduh-png', 'data-tw-unduh-jpg',
      'tidak menyediakan tautan kampanye bersama', 'Frame ditolak',
      '/tools/image-collage/', '/tools/meme-generator/'],
    BionicReadingTool: ['data-br-teks', 'data-br-kuat', 'data-br-ukuran',
      'data-br-jarak', 'data-br-fokus', 'data-br-gelap', 'data-br-salin-teks',
      'data-br-salin-html', 'data-br-unduh-html', 'data-br-unduh-txt',
      'buktinya campuran', 'bukan alat terapi disleksia',
      '/tools/word-counter/', ':global'],
    KalkulatorIpkTool: ['data-ip-list', 'data-ip-skala', 'data-ip-kustom',
      'data-ip-transkrip', 'data-ip-parse', 'data-ip-target', 'data-ip-sisa',
      'data-ip-vonis', 'data-ip-unduh', 'data-ip-meter',
      'bukan transkrip resmi', '/tools/percentage-calculator/', ':global'],
    QrisDecoderTool: ['data-qr-file', 'data-qr-kamera', 'data-qr-payload',
      'data-qr-verdict', 'data-qr-segmen', 'data-qr-peringatan',
      'data-qr-salin', 'data-qr-unduh', 'CRC valid ≠ QRIS resmi',
      'bukan pembuat', 'decodeScanSource', '/tools/qr-barcode-scanner/',
      '/tools/qr-code-generator/', ':global'],
  };
  for (const [nama, pola] of Object.entries(harap)) {
    const komp = readFileSync(join(root, `src/components/tools/${nama}.astro`), 'utf8');
    for (const p of pola) assert.ok(komp.includes(p), `${nama} memuat ${p}`);
    assert.ok(!komp.includes('fetch('), `${nama} tanpa fetch`);
    assert.ok(komp.includes('prefers-reduced-motion'), `${nama} reduced-motion`);
  }
});

// ---------- Registry ----------
const HARAP = {
  twibbon: {
    kategori: 'Gambar & Grafik',
    seo: 'Pembuat Twibbon Online — Pasang Foto ke Frame Kampanye',
    kw: ['buat twibbon', 'twibbon online gratis', 'twibbon maker', 'frame foto', 'twibbon kampanye'],
    faq: [/frame dari panitia/, /Instagram/, /watermark/, /diunggah/, /ditolak/],
  },
  'bionic-reading': {
    kategori: 'Manipulasi Teks & Penulisan',
    seo: 'Bionic Reading Online — Baca Teks Lebih Terpandu',
    kw: ['bionic reading', 'baca cepat', 'tebalkan awal kata', 'reading mode', 'fokus membaca'],
    faq: [/lebih cepat/, /disimpan/, /menyalin/, /terapi disleksia/, /kekuatan fiksasi/],
  },
  'kalkulator-ipk': {
    kategori: 'Matematika, Statistik & Konversi',
    seo: 'Kalkulator IPK & IPS Online — Simulasi Target IPK',
    kw: ['kalkulator ipk', 'hitung ipk online', 'kalkulator ips', 'simulasi ipk', 'ipk mahasiswa'],
    faq: [/Skala nilai/, /tempel transkrip/, /disimpan/, /simulasi target/, /transkrip resmi/],
  },
  'qris-decoder': {
    kategori: 'Keuangan, Bisnis & Produktivitas',
    seo: 'Pembaca Payload QRIS — Cek Merchant, Nominal & CRC',
    kw: ['cek qris', 'decode qris', 'payload qris', 'qris palsu', 'cek merchant qris'],
    faq: [/membuktikan QRIS resmi/, /diunggah/, /nominal sudah terisi/, /membuat QRIS/, /bukan QRIS/],
  },
};
test('registry TAM-1: 236/18, keywords=tags, FAQ 5, meta, kategori rumah', () => {
  for (const [slug, h] of Object.entries(HARAP)) {
    const t = registry.find((x) => x.slug === slug);
    assert.ok(t, slug);
    assert.equal(t.category, h.kategori, slug);
    assert.equal(t.compiler, 'js');
    assert.equal(t.component, slug);
    assert.equal(t.wasm, '');
    assert.equal(t.seoTitle, h.seo);
    assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
    for (const k of h.kw) assert.ok(t.keywords.includes(k), `keyword spec ${slug}: ${k}`);
    assert.equal(t.faq.length, 5);
    h.faq.forEach((pola, i) => assert.match(`${t.faq[i].q} ${t.faq[i].a}`, pola, `FAQ ${slug} ${i}`));
    assert.ok(t.howTo.length >= 3);
    const meta = metaDescription(t.description);
    assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${slug} ${meta.length}`);
  }
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  const cats = new Map();
  for (const x of registry) cats.set(x.category, (cats.get(x.category) ?? 0) + 1);
  assert.equal(cats.size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.ok(cats.get('Gambar & Grafik') >= 32);
  assert.equal(cats.get('Manipulasi Teks & Penulisan'), jumlahToolKategori('Manipulasi Teks & Penulisan'),
    'jumlah tool kategori dinamis dari registry');
  assert.ok(cats.get('Manipulasi Teks & Penulisan') >= 17,
    'kategori tidak menyusut dari 17 tool saat sprint ini');
  assert.equal(cats.get('Matematika, Statistik & Konversi'), jumlahToolKategori('Matematika, Statistik & Konversi'),
    'jumlah tool kategori dinamis dari registry');
  assert.ok(cats.get('Matematika, Statistik & Konversi') >= 11,
    'kategori tidak menyusut dari 11 tool saat sprint ini');
  assert.equal(cats.get('Keuangan, Bisnis & Produktivitas'), jumlahToolKategori('Keuangan, Bisnis & Produktivitas'),
    'jumlah tool kategori dinamis dari registry');
  assert.ok(cats.get('Keuangan, Bisnis & Produktivitas') >= 9,
    'kategori tidak menyusut dari 9 tool saat sprint ini');
});

test('gradien D-11 + glyph + CROSS_LINKS dua arah TAM-1', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'\]/g)]
    .map((m) => `${m[1]}>${m[2]}`);
  for (const [slug, pair, balik] of [
    ['twibbon', '#ec4899>#b45309', '#b45309>#ec4899'],
    ['bionic-reading', '#38bdf8>#3b82f6', '#3b82f6>#38bdf8'],
    ['kalkulator-ipk', '#6366f1>#6d28d9', '#6d28d9>#6366f1'],
    ['qris-decoder', '#10b981>#0f766e', '#0f766e>#10b981'],
  ]) {
    assert.ok(cats.includes(`'${slug}': ['${pair.split('>')[0]}', '${pair.split('>')[1]}']`));
    assert.equal(pairs.filter((p) => p === pair).length, 1, pair);
    assert.equal(pairs.filter((p) => p === balik).length, 0, balik);
  }
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/'([a-z0-9-]+)': '([^']+)'/g)].map((m) => m[2]);
  for (const slug of Object.keys(HARAP)) {
    const glyph = glyphs.match(new RegExp(`'${slug}': '([^']+)'`))?.[1];
    assert.ok(glyph && glyph.length > 40, `glyph ${slug}`);
    assert.equal(semua.filter((g) => g === glyph).length, 1, `glyph ${slug} unik`);
  }
  const slugPage = readFileSync(join(root, 'src/pages/tools/[slug].astro'), 'utf8');
  for (const [slug, komp] of [['twibbon', 'TwibbonTool'],
    ['bionic-reading', 'BionicReadingTool'], ['kalkulator-ipk', 'KalkulatorIpkTool'],
    ['qris-decoder', 'QrisDecoderTool']]) {
    assert.ok(slugPage.includes(`'${slug}': '${komp}.astro'`), `map ${slug}`);
  }
  const tautan = (slug) => {
    const m = slugPage.match(new RegExp(`  '${slug}': \\[([^\\]]*)\\]`));
    return m ? [...m[1].matchAll(/'([a-z0-9-]+)'/g)].map((x) => x[1]) : [];
  };
  const pasangan = [
    ['twibbon', 'image-collage'], ['twibbon', 'meme-generator'],
    ['twibbon', 'image-cropper'], ['twibbon', 'image-compressor'],
    ['twibbon', 'og-image-generator'],
    ['bionic-reading', 'word-counter'], ['bionic-reading', 'scratchpad-notes'],
    ['bionic-reading', 'case-converter'],
    ['kalkulator-ipk', 'percentage-calculator'],
    ['kalkulator-ipk', 'statistics-calculator'], ['kalkulator-ipk', 'csv-viewer'],
    ['kalkulator-ipk', 'pomodoro-timer'],
    ['qris-decoder', 'qr-barcode-scanner'], ['qris-decoder', 'qr-code-generator'],
    ['qris-decoder', 'invoice-receipt-generator'], ['qris-decoder', 'barcode-generator'],
  ];
  for (const [a, b] of pasangan) {
    assert.ok(tautan(a).includes(b), `${a} -> ${b}`);
    assert.ok(tautan(b).includes(a), `${b} -> ${a} (tautan balik)`);
  }
});

// ---------- Pencarian dua jalur ----------
function paletteSearch(q, limit = 12) {
  q = q.toLowerCase();
  return registry
    .map((t) => {
      const title = t.title.toLowerCase();
      let s = 0;
      if (title.startsWith(q)) s = 3;
      else if (title.includes(q)) s = 2;
      else if ((searchTerms(t.keywords, t.tags).join(' ') + ' ' + t.category)
        .toLowerCase().includes(q)) s = 1;
      return { slug: t.slug, score: s, title: t.title };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, limit);
}
const QUERIES = [
  ['twibbon', 'twibbon'], ['buat twibbon', 'twibbon'],
  ['twibbon online', 'twibbon'], ['frame foto', 'twibbon'],
  ['bionic reading', 'bionic-reading'], ['baca cepat', 'bionic-reading'],
  ['tebalkan awal kata', 'bionic-reading'],
  ['kalkulator ipk', 'kalkulator-ipk'], ['hitung ipk', 'kalkulator-ipk'],
  ['simulasi ipk', 'kalkulator-ipk'],
  ['cek qris', 'qris-decoder'], ['decode qris', 'qris-decoder'],
  ['payload qris', 'qris-decoder'], ['qris palsu', 'qris-decoder'],
];
test('pencarian palet TAM-1: posisi 0 kueri representatif', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm TAM-1: posisi 0 kueri representatif', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(
    readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-tam1-${process.pid}.cjs`;
  writeFileSync(tmp, readFileSync(
    process.env.HOME + '/.local/toolchains/tinygo/targets/wasm_exec.js', 'utf8'));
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
    const res = globalThis.wasmRun(enc.encode(q), JSON.stringify({ limit: 12 }));
    assert.ok(res.ok, res.error);
    return JSON.parse(dec.decode(res.data)).hits;
  };
  for (const [q, expect] of QUERIES) {
    assert.equal(search(q)[0]?.id, expect,
      `wasm "${q}" -> ${JSON.stringify(search(q).slice(0, 3))}`);
  }
});

// ---------- Dist ----------
const DIST = join(root, 'dist');
const hasDist = Object.keys(HARAP)
  .every((slug) => existsSync(join(DIST, `tools/${slug}/index.html`)));
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&nbsp;/g, ' ');
const norm = (s) => unesc(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
function htmlFiles() {
  const out = [];
  (function walk(d) {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.html')) out.push(p);
    }
  })(DIST);
  return out;
}

test('dist TAM-1: aritmetika 271 sitemap / 272 halaman, llms, kategori',
  { skip: !hasDist && 'dist TAM-1 belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    for (const slug of Object.keys(HARAP)) {
      assert.ok(locs.some((u) => u.endsWith(`/tools/${slug}/`)), slug);
    }
    assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    for (const slug of Object.keys(HARAP)) {
      assert.ok(llms.includes(`/tools/${slug}/`), `llms ${slug}`);
    }
    assert.match(llms, regexJumlahAlat());
    for (const [kat, slug] of [['gambar-grafik', 'twibbon'],
      ['manipulasi-teks-penulisan', 'bionic-reading'],
      ['matematika-statistik-konversi', 'kalkulator-ipk'],
      ['keuangan-bisnis-produktivitas', 'qris-decoder']]) {
      const html = readFileSync(join(DIST, `kategori/${kat}/index.html`), 'utf8');
      assert.ok(html.includes(`/tools/${slug}/`), `kategori ${kat} memuat ${slug}`);
    }
  });

test('dist TAM-1: FAQ tampil = schema = registry, title/H1, tautan silang',
  { skip: !hasDist && 'dist TAM-1 belum dibangun' }, () => {
    for (const slug of Object.keys(HARAP)) {
      const t = registry.find((x) => x.slug === slug);
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      assert.ok(html.includes(`<title>${t.seoTitle.replace('&', '&amp;')} | free-toolkits</title>`),
        `title ${slug}`);
      const judulEsc = t.title.replace('&', '&amp;')
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      assert.match(html, new RegExp(`<h1[^>]*>${judulEsc}<\\/h1>`), `H1 ${slug}`);
      const faqBlok = [...html.matchAll(/class="faq-item[^"]*"[^>]*>([\s\S]*?)<\/details>/g)]
        .map((m) => norm(m[1]));
      assert.equal(faqBlok.length, 5, `FAQ tampil ${slug}`);
      const ld = [...html.matchAll(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
        .map((m) => JSON.parse(m[1]));
      const faqLd = ld.flatMap((x) => (Array.isArray(x) ? x : [x]))
        .find((x) => x?.['@type'] === 'FAQPage');
      assert.ok(faqLd, `FAQPage schema ${slug}`);
      assert.equal(faqLd.mainEntity.length, 5);
      t.faq.forEach((f, i) => {
        assert.equal(faqLd.mainEntity[i].name, f.q);
        assert.equal(faqLd.mainEntity[i].acceptedAnswer.text, f.a);
        assert.ok(faqBlok[i].includes(norm(f.q)), `FAQ tampil ${slug} q${i}`);
        assert.ok(faqBlok[i].includes(norm(f.a).slice(0, 80)), `FAQ tampil ${slug} a${i}`);
      });
    }
    const pasangan = {
      twibbon: ['image-collage', 'meme-generator'],
      'bionic-reading': ['word-counter', 'scratchpad-notes'],
      'kalkulator-ipk': ['percentage-calculator', 'statistics-calculator'],
      'qris-decoder': ['qr-barcode-scanner', 'qr-code-generator'],
    };
    for (const [slug, saudara] of Object.entries(pasangan)) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      for (const s of saudara) assert.ok(html.includes(`/tools/${s}/`), `${slug} -> ${s}`);
    }
    // Tautan balik tampil di halaman saudara existing.
    for (const [saudara, slug] of [['image-collage', 'twibbon'],
      ['word-counter', 'bionic-reading'], ['percentage-calculator', 'kalkulator-ipk'],
      ['qr-barcode-scanner', 'qris-decoder'], ['qr-code-generator', 'qris-decoder']]) {
      const html = readFileSync(join(DIST, `tools/${saudara}/index.html`), 'utf8');
      assert.ok(html.includes(`/tools/${slug}/`), `${saudara} -> ${slug} (balik)`);
    }
  });

test('dist TAM-1: nol tautan mati, chunk lazy, beranda/katalog bersih, CSP',
  { skip: !hasDist && 'dist TAM-1 belum dibangun' }, () => {
    const files = htmlFiles();
    const ada = new Set(files.map((f) => '/' + f.slice(DIST.length + 1)
      .replace(/index\.html$/, '')));
    ada.add('/');
    const mati = [];
    for (const f of files) {
      const html = readFileSync(f, 'utf8');
      for (const m of html.matchAll(/href="(\/[^"#?]*)"/g)) {
        const url = m[1];
        if (url.startsWith('/_astro/') || /\.[a-z0-9]+$/i.test(url)) continue;
        const normUrl = url.endsWith('/') ? url : url + '/';
        if (!ada.has(normUrl)) mati.push(`${f.slice(DIST.length)} -> ${url}`);
      }
    }
    assert.deepEqual(mati.slice(0, 10), [], 'nol tautan mati');

    const penanda = {
      twibbon: ['Frame ditolak', 'Garis aman pratinjau'],
      'bionic-reading': ['Mode fokus aktif', 'bacaan-bionic.html'],
      'kalkulator-ipk': ['Pratinjau: ', 'hasil-ipk.csv'],
      'qris-decoder': ['laporan-qris.txt', 'Payload QRIS terbaca'],
    };
    for (const slug of Object.keys(HARAP)) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      const chunks = [...html.matchAll(/\/_astro\/([A-Za-z0-9._-]+\.js)/g)]
        .map((m) => m[1]);
      let chunkTool = null;
      for (const c of new Set(chunks)) {
        const isi = readFileSync(join(DIST, '_astro', c), 'utf8');
        if (penanda[slug].some((p) => isi.includes(p))) chunkTool = c;
      }
      assert.ok(chunkTool, `chunk ${slug} terpisah (lazy)`);
      const raw = statSync(join(DIST, '_astro', chunkTool)).size;
      const gz = gzipSync(readFileSync(join(DIST, '_astro', chunkTool))).length;
      console.log(`chunk ${slug} ${chunkTool}: ${raw} B raw / ${gz} B gzip`);
      for (const halaman of ['index.html', 'kategori/gambar-grafik/index.html',
        'kategori/manipulasi-teks-penulisan/index.html',
        'kategori/matematika-statistik-konversi/index.html',
        'kategori/keuangan-bisnis-produktivitas/index.html']) {
        const h = readFileSync(join(DIST, halaman), 'utf8');
        assert.ok(!h.includes(chunkTool), `${halaman} tanpa chunk ${slug}`);
        assert.ok(!h.includes('.wasm'), `${halaman} tanpa wasm`);
      }
    }
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"),
      'CSP connect-src tidak berubah');
    assert.ok(headers.includes("default-src 'self';"), 'CSP default-src utuh');
  });
