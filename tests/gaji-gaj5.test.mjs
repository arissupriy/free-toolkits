// Tes Sprint GAJ-5 (Kategori 14): kalkulator-pesangon + kwitansi-umkm.
// Fixture rumus resmi (peraturan tidak memuat contoh rupiah resmi):
// tangga UP/UPMK Pasal 40 ambang +-1 bulan, faktor per alasan
// Pasal 41-57 mengubah total, lapisan PPh final PP 68/2009 Pasal 4,
// integer rupiah persis; kwitansi kembalian + terbilang menutup
// persis, nomor urut harian, profil opt-in. Dataset hash cocok meta
// + banner basi jam dimock. Registry keywords=tags FAQ 5, gradien/
// glyph, pencarian dua jalur, dan (bila dist ada) aritmetika
// 252/18/271/272, FAQ tampil=schema, nol tautan mati, dataset lazy,
// CSP utuh.
// Jalankan: node --test tests/gaji-gaj5.test.mjs (sesudah build)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ALASAN_PHK, bulanUpahUp, bulanUpahUpmk, buildPesangonDocument,
  hitungPesangon, pesangonBasi, pphFinalPesangon, PESANGON_META,
} from '../src/lib/id-payroll/pesangon.ts';
import {
  buildNotaDocument, clearProfilToko, formatNomorNota, hitungNota,
  loadProfilToko, saveProfilToko, teksNotaWhatsApp, urutBerikutnya,
  PERINGATAN_KWITANSI,
} from '../src/lib/kwitansi-umkm.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CAT = 'Kalkulator Gaji, Pajak & UMKM';
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json')).sort()
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
const bySlug = new Map(registry.map((t) => [t.slug, t]));

// ---------- Dataset beku ----------
test('dataset id-pesangon: hash payload + sumber cocok meta, provenans lengkap', () => {
  const d = JSON.parse(readFileSync(join(root, 'src/data/id-pesangon.json'), 'utf8'));
  const { meta, ...payload } = d;
  assert.equal(createHash('sha256').update(JSON.stringify(payload)).digest('hex'), meta.sha256);
  const srcBuf = readFileSync(join(root, 'scripts/data/id-pesangon-source.json'));
  assert.equal(createHash('sha256').update(srcBuf).digest('hex'), meta.sourceSha256);
  assert.equal(meta.dataset, 'id-pesangon');
  assert.ok(meta.sumberResmi.some((u) => u.includes('peraturan.go.id/files/pp35-2021bt.pdf')));
  assert.ok(meta.sumberResmi.some((u) => u.includes('peraturan.go.id/files/pp68-2009bt.pdf')));
  assert.ok(meta.sumberResmi.some((u) => u.includes('pajak.go.id')));
  assert.ok(meta.nomorAturan.some((n) => n.includes('PP 35/2021')));
  assert.ok(meta.nomorAturan.some((n) => n.includes('PP 68/2009')));
  assert.ok(meta.unverified.some((u) => u.includes('UU Pelindungan Ketenagakerjaan 2026')), 'U2 UNVERIFIED');
  assert.equal(PESANGON_META.sha256, meta.sha256);
  assert.equal(ALASAN_PHK.length, 23);
});

test('banner basi pesangon: jam dimock melewati validUntil', () => {
  assert.equal(pesangonBasi(new Date('2026-12-13T00:00:00+07:00')), false);
  assert.equal(pesangonBasi(new Date('2027-12-12T00:00:00+07:00')), false);
  assert.equal(pesangonBasi(new Date('2027-12-13T00:00:00+07:00')), true);
});

// ---------- Tangga UP/UPMK ambang +-1 bulan ----------
test('tangga UP Pasal 40 ayat (2): ambang tahun +-1 bulan', () => {
  assert.equal(bulanUpahUp(0), 1);
  assert.equal(bulanUpahUp(11), 1);
  assert.equal(bulanUpahUp(12), 2);
  assert.equal(bulanUpahUp(35), 3);
  assert.equal(bulanUpahUp(36), 4);
  assert.equal(bulanUpahUp(95), 8);
  assert.equal(bulanUpahUp(96), 9);
  assert.equal(bulanUpahUp(360), 9, 'puncak 9x sejak 8 tahun');
});

test('tangga UPMK Pasal 40 ayat (3): mulai 3 tahun, lompatan 8->10 di 24 tahun', () => {
  assert.equal(bulanUpahUpmk(35), 0);
  assert.equal(bulanUpahUpmk(36), 2);
  assert.equal(bulanUpahUpmk(71), 2);
  assert.equal(bulanUpahUpmk(72), 3);
  assert.equal(bulanUpahUpmk(107), 3);
  assert.equal(bulanUpahUpmk(108), 4);
  assert.equal(bulanUpahUpmk(120), 4);
  assert.equal(bulanUpahUpmk(287), 8);
  assert.equal(bulanUpahUpmk(288), 10);
});

// ---------- Faktor per alasan ----------
test('fixture efisiensi cegah rugi 10 tahun upah 8jt: UP 72jt UPMK 32jt', () => {
  const h = hitungPesangon({ upahSebulan: 8000000, masaKerjaBulan: 120, alasanId: 'efisiensi-cegah-rugi' });
  assert.deepEqual([h.bulanUp, h.bulanUpmk, h.up, h.upmk, h.kotor], [9, 4, 72000000, 32000000, 104000000]);
  assert.equal(h.pph, 3100000);
  assert.equal(h.bersih, 100900000);
  assert.equal(h.up + h.upmk + h.uph + h.uangPisah, h.kotor, 'komponen menutup kotor persis');
  assert.equal(h.bersih + h.pph, h.kotor);
});

test('faktor alasan mengubah total: rugi 0,5x vs cegah rugi 1x vs pensiun 1,75x vs sakit 2x', () => {
  const dasar = { upahSebulan: 8000000, masaKerjaBulan: 120 };
  const rugi = hitungPesangon({ ...dasar, alasanId: 'efisiensi-rugi' });
  const cegah = hitungPesangon({ ...dasar, alasanId: 'efisiensi-cegah-rugi' });
  const pensiun = hitungPesangon({ ...dasar, alasanId: 'pensiun' });
  const sakit = hitungPesangon({ ...dasar, alasanId: 'sakit-cacat' });
  assert.equal(rugi.up, 36000000);
  assert.equal(cegah.up, 72000000);
  assert.equal(pensiun.up, 126000000);
  assert.equal(pensiun.kotor, 158000000);
  assert.equal(pensiun.pph, 11200000);
  assert.equal(sakit.up, 144000000);
  for (const h of [rugi, cegah, pensiun, sakit]) assert.equal(h.upmk, 32000000, 'UPMK tetap 1x');
});

test('resign/mangkir/mendesak: UP dan UPMK nol, UPH + uang pisah manual', () => {
  for (const alasanId of ['mengundurkan-diri', 'mangkir', 'pelanggaran-mendesak', 'putusan-phi-tidak-terbukti']) {
    const h = hitungPesangon({
      upahSebulan: 8000000, masaKerjaBulan: 120, alasanId,
      uphBaris: [{ label: 'Sisa cuti', jumlah: 2000000 }], uangPisah: 5000000,
    });
    assert.deepEqual([h.up, h.upmk, h.uph, h.uangPisah, h.kotor], [0, 0, 2000000, 5000000, 7000000], alasanId);
    assert.equal(h.pph, 0);
  }
  // Uang pisah di alasan tanpa hak pisah diabaikan, bukan ditambahkan diam-diam.
  const cegah = hitungPesangon({ upahSebulan: 8000000, masaKerjaBulan: 120, alasanId: 'efisiensi-cegah-rugi', uangPisah: 5000000 });
  assert.equal(cegah.uangPisah, 0);
  // Ditahan tidak merugikan: UPMK saja.
  const ditahan = hitungPesangon({ upahSebulan: 8000000, masaKerjaBulan: 120, alasanId: 'ditahan-tidak-merugikan' });
  assert.deepEqual([ditahan.up, ditahan.upmk], [0, 32000000]);
});

test('faktor kustom menandai hasil + integer rupiah', () => {
  const h = hitungPesangon({
    upahSebulan: 7777777, masaKerjaBulan: 50, alasanId: 'efisiensi-rugi',
    faktorUpKustom: 1.25, uphBaris: [{ label: 'Ongkos pulang', jumlah: 1234567 }],
  });
  assert.equal(h.faktorKustom, true);
  for (const v of [h.up, h.upmk, h.uph, h.kotor, h.pph, h.bersih]) assert.ok(Number.isInteger(v));
  assert.equal(h.up + h.upmk + h.uph, h.kotor);
});

// ---------- PPh final PP 68/2009 ----------
test('lapisan PPh final: ambang 50/100/500 juta persis', () => {
  assert.equal(pphFinalPesangon(0).pph, 0);
  assert.equal(pphFinalPesangon(50000000).pph, 0);
  assert.equal(pphFinalPesangon(100000000).pph, 2500000);
  assert.equal(pphFinalPesangon(175000000).pph, 13750000);
  assert.equal(pphFinalPesangon(500000000).pph, 62500000);
  assert.equal(pphFinalPesangon(600000000).pph, 87500000);
  const h = pphFinalPesangon(104000000);
  assert.deepEqual(h.lapisan.map((l) => [l.tarifPersen, l.dasar, l.pajak]),
    [[0, 50000000, 0], [5, 50000000, 2500000], [15, 4000000, 600000], [25, 0, 0]]);
});

test('dokumen rincian pesangon: disclaimer + bukan dokumen resmi di kaki cetak', () => {
  const h = hitungPesangon({ upahSebulan: 8000000, masaKerjaBulan: 120, alasanId: 'pensiun' });
  const doc = buildPesangonDocument({ hasil: h, masaKerjaTeks: '10 tahun' });
  assert.ok(doc.includes('bukan nasihat hukum'));
  assert.ok(doc.includes('bukan dokumen resmi perusahaan'));
  assert.ok(doc.includes('Disnaker'));
});

// ---------- Kwitansi ----------
test('kwitansi: total, kembalian, kurang, terbilang menutup persis', () => {
  const items = [
    { nama: 'Nasi ayam geprek', qty: 2, harga: 15000 },
    { nama: 'Es teh manis', qty: 2, harga: 5000 },
    { nama: 'Kerupuk', qty: 1, harga: 3000 },
  ];
  const h = hitungNota(items, 50000);
  assert.deepEqual([h.total, h.kembalian, h.kurang], [43000, 7000, false]);
  assert.equal(h.baris.reduce((s, b) => s + b.jumlah, 0), h.total);
  assert.equal(h.terbilangTotal, 'empat puluh tiga ribu');
  const kurang = hitungNota(items, 40000);
  assert.deepEqual([kurang.kembalian, kurang.kurang], [-3000, true]);
  const pas = hitungNota([{ nama: 'X', qty: 1, harga: 1000 }], 1000);
  assert.equal(pas.terbilangTotal, 'seribu');
});

test('kwitansi: nomor urut harian naik + reset hari baru', () => {
  const hari = new Date(2026, 11, 13);
  assert.equal(formatNomorNota(hari, 7), '20261213-007');
  assert.equal(urutBerikutnya(null, hari), 1);
  assert.equal(urutBerikutnya({ nomorTanggal: '2026-12-13', nomorUrut: 7 }, hari), 8);
  assert.equal(urutBerikutnya({ nomorTanggal: '2026-12-12', nomorUrut: 40 }, hari), 1);
});

test('kwitansi: profil toko opt-in simpan/muat/hapus', () => {
  const store = new Map();
  const storage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
    removeItem: (k) => store.delete(k),
  };
  assert.equal(loadProfilToko(storage), null);
  saveProfilToko(storage, { toko: 'Warung A', alamat: 'Jl. B', telepon: '08', nomorTanggal: '2026-12-13', nomorUrut: 3 });
  assert.equal(loadProfilToko(storage).toko, 'Warung A');
  clearProfilToko(storage);
  assert.equal(loadProfilToko(storage), null);
});

test('kwitansi: dokumen thermal 58/80 + A5, cap LUNAS, meterai ruang tempel, peringatan', () => {
  const model = {
    toko: 'Warung A', nomor: '20261213-001', tanggalTeks: 'Minggu, 13 Desember 2026',
    items: [{ nama: 'Kopi', qty: 1, harga: 10000 }], dibayar: 10000,
    metode: 'QRIS', lunas: true, meterai: true, format: '58',
  };
  const doc58 = buildNotaDocument(model);
  assert.ok(doc58.includes('@page { size: 58mm auto'));
  assert.ok(doc58.includes('LUNAS'));
  assert.ok(doc58.includes('tempel di sini'));
  assert.ok(doc58.includes('bukan faktur pajak'));
  assert.ok(buildNotaDocument({ ...model, format: '80' }).includes('@page { size: 80mm auto'));
  assert.ok(buildNotaDocument({ ...model, format: 'A5' }).includes('@page { size: A5'));
  assert.ok(PERINGATAN_KWITANSI.includes('tidak membuat meterai'));
  const teks = teksNotaWhatsApp(model);
  assert.ok(teks.includes('Total: *Rp\u00a010.000*'));
  assert.ok(teks.includes('Status: LUNAS'));
});

// ---------- Registry ----------
test('registry GAJ-5: 246 tool / 18 kategori, pesangon+kwitansi keywords=tags FAQ 5 SEO spec', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  const pes = bySlug.get('kalkulator-pesangon');
  const kwi = bySlug.get('kwitansi-umkm');
  for (const t of [pes, kwi]) {
    assert.equal(t.category, CAT);
    assert.equal(t.compiler, 'js');
    assert.ok(!t.wasm);
    assert.deepEqual(t.keywords, t.tags);
    assert.equal(t.faq.length, 5);
  }
  assert.equal(pes.title, 'Kalkulator Pesangon (PHK)');
  assert.equal(pes.seoTitle, 'Kalkulator Pesangon PHK — UP, UPMK, UPH + Pajaknya');
  assert.deepEqual(pes.keywords, ['kalkulator pesangon', 'hitung pesangon phk', 'uang pesangon upmk uph', 'pesangon pensiun', 'pajak pesangon']);
  assert.equal(kwi.title, 'Kwitansi & Nota UMKM');
  assert.equal(kwi.seoTitle, 'Kwitansi & Nota UMKM — Cetak Thermal 58/80 mm, Terbilang Otomatis');
  assert.deepEqual(kwi.keywords, ['kwitansi online', 'nota penjualan umkm', 'nota thermal 58mm 80mm', 'buat kwitansi', 'struk kasir']);
});

function parsePairs(src, name) {
  const start = src.indexOf(name);
  const body = src.slice(start, src.indexOf('\n};', start));
  const out = new Map();
  for (const m of body.matchAll(/'([^']+)':\s*\['(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'\]/g)) {
    out.set(m[1], [m[2], m[3]]);
  }
  return out;
}

test('gradien pesangon+kwitansi nol tabrakan dua arah + glyph unik', () => {
  const src = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const toolGrad = parsePairs(src, 'TOOL_GRADIENTS');
  const catGrad = parsePairs(src, 'CATEGORY_GRADIENTS');
  for (const slug of ['kalkulator-pesangon', 'kwitansi-umkm']) {
    const pair = toolGrad.get(slug);
    assert.ok(pair, `${slug} tanpa gradien`);
    for (const [k, v] of [...toolGrad, ...catGrad]) {
      if (k === slug) continue;
      assert.notEqual(v.join('>'), pair.join('>'), `tabrakan ${slug} ${k}`);
      assert.notEqual(v.join('>'), [pair[1], pair[0]].join('>'), `tabrakan terbalik ${slug} ${k}`);
    }
  }
  const gsrc = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const glyphs = new Map([...gsrc.matchAll(/^\s*'([a-z0-9-]+)':\s*'([^']*)'/gm)].map((m) => [m[1], m[2]]));
  for (const slug of ['kalkulator-pesangon', 'kwitansi-umkm']) {
    assert.ok(glyphs.has(slug), `glyph ${slug}`);
    assert.deepEqual([...glyphs].filter(([k, v]) => k !== slug && v === glyphs.get(slug)), []);
  }
});

// ---------- Pencarian dua jalur ----------
function paletteSearch(query, limit = 8) {
  const q = query.toLowerCase().trim();
  return registry
    .map((t) => {
      const title = t.title.toLowerCase();
      let s = 0;
      if (title.startsWith(q)) s = 3;
      else if (title.includes(q)) s = 2;
      else if ((searchTerms(t.keywords, t.tags).join(' ') + ' ' + t.category).toLowerCase().includes(q)) s = 1;
      return { slug: t.slug, score: s, title: t.title };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, limit);
}
const QUERIES = [
  ['kalkulator pesangon', 'kalkulator-pesangon'], ['hitung pesangon phk', 'kalkulator-pesangon'],
  ['pesangon pensiun', 'kalkulator-pesangon'],
  ['nota penjualan umkm', 'kwitansi-umkm'], ['nota thermal 58mm', 'kwitansi-umkm'],
  ['struk kasir', 'kwitansi-umkm'],
];

test('pencarian palet GAJ-5: posisi 0 kueri pesangon+kwitansi', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect, `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});

test('pencarian wasm GAJ-5: posisi 0 kueri pesangon+kwitansi', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-gaj5-${process.pid}.cjs`;
  writeFileSync(tmp, readFileSync(process.env.HOME + '/.local/toolchains/tinygo/targets/wasm_exec.js', 'utf8'));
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
    assert.equal(search(q)[0]?.id, expect, `wasm "${q}" -> ${JSON.stringify(search(q).slice(0, 3))}`);
  }
});

// ---------- Dist ----------
const DIST = join(root, 'dist');
const hasDist = existsSync(join(DIST, 'tools/kalkulator-pesangon/index.html'));
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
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

test('dist GAJ-5: aritmetika 271 sitemap / 272 halaman, llms.txt', { skip: !hasDist && 'dist kalkulator-pesangon belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
  assert.ok(locs.some((u) => u.includes('/tools/kalkulator-pesangon')));
  assert.ok(locs.some((u) => u.includes('/tools/kwitansi-umkm')));
  assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  assert.ok(llms.includes('kalkulator-pesangon') && llms.includes('kwitansi-umkm'), 'llms pesangon+kwitansi');
  const cat = readFileSync(join(DIST, 'kategori/kalkulator-gaji-pajak-umkm/index.html'), 'utf8');
  assert.ok(cat.includes('/tools/kalkulator-pesangon') && cat.includes('/tools/kwitansi-umkm'), 'kartu kategori');
  assert.ok(!cat.includes('.wasm'), 'kategori 0 .wasm');
});

test('dist GAJ-5: FAQ tampil = schema = registry, title/H1/meta, tautan dua arah', { skip: !hasDist && 'dist kalkulator-pesangon belum dibangun' }, () => {
  for (const slug of ['kalkulator-pesangon', 'kwitansi-umkm']) {
    const t = bySlug.get(slug);
    const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
    const lds = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map((m) => { try { return JSON.parse(m[1]); } catch { return null; } });
    const faqLd = lds.flatMap((x) => (Array.isArray(x) ? x : [x])).find((x) => x?.['@type'] === 'FAQPage');
    assert.ok(faqLd, `FAQPage schema ${slug}`);
    assert.deepEqual(
      faqLd.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]),
      t.faq.map((f) => [f.q, f.a]),
    );
    const text = norm(html);
    for (const f of t.faq) {
      assert.ok(text.includes(norm(f.q)), `FAQ tampil q ${slug} ${f.q}`);
      assert.ok(text.includes(norm(f.a)), `FAQ tampil a ${slug} ${f.q}`);
    }
    assert.ok(norm(html.match(/<title>([^<]*)<\/title>/)[1]).includes(norm(t.seoTitle)), `title ${slug}`);
    assert.equal(norm(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]), norm(t.title), `H1 ${slug}`);
    assert.equal(unesc(html.match(/<meta name="description" content="([^"]*)"/)[1]), metaDescription(t.description), `meta ${slug}`);
  }
  const pairs = [
    ['kalkulator-pesangon', 'gaji-bersih'], ['kalkulator-pesangon', 'kalkulator-thr'],
    ['kalkulator-pesangon', 'slip-gaji'], ['kwitansi-umkm', 'invoice-receipt-generator'],
    ['kwitansi-umkm', 'barcode-generator'], ['kwitansi-umkm', 'slip-gaji'],
  ];
  for (const [a, b] of pairs) {
    const ha = readFileSync(join(DIST, `tools/${a}/index.html`), 'utf8');
    const hb = readFileSync(join(DIST, `tools/${b}/index.html`), 'utf8');
    assert.ok(ha.includes(`/tools/${b}`), `${a} -> ${b}`);
    assert.ok(hb.includes(`/tools/${a}`), `${b} -> ${a}`);
  }
});

test('dist GAJ-5: nol tautan mati seluruh dist + CSP utuh', { skip: !hasDist && 'dist kalkulator-pesangon belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const catSlugs = new Set([...sitemap.matchAll(/\/kategori\/([a-z0-9-]+)/g)].map((m) => m[1]));
  const dead = [];
  for (const f of htmlFiles()) {
    for (const m of readFileSync(f, 'utf8').matchAll(/href="(\/[^"#]*)"/g)) {
      const tm = m[1].match(/^\/tools\/([a-z0-9-]+)\/?$/);
      const cm = m[1].match(/^\/kategori\/([a-z0-9-]+)\/?$/);
      if (tm && !bySlug.has(tm[1])) dead.push(`${f} -> ${m[1]}`);
      if (cm && !catSlugs.has(cm[1])) dead.push(`${f} -> ${m[1]}`);
    }
  }
  assert.deepEqual(dead, []);
  assert.equal(
    readFileSync(join(DIST, '_headers'), 'utf8'),
    readFileSync(join(root, 'public/_headers'), 'utf8'),
    '_headers/CSP utuh',
  );
});

test('dist GAJ-5: dataset pesangon lazy hanya halaman pemilik (D-8)', { skip: !hasDist && 'dist kalkulator-pesangon belum dibangun' }, () => {
  const astroDir = join(DIST, '_astro');
  const chunks = readdirSync(astroDir).filter((f) => f.endsWith('.js'));
  const datasetChunks = chunks.filter((f) => {
    const s = readFileSync(join(astroDir, f), 'utf8');
    return s.includes('id-pesangon') || s.includes('efisiensi-cegah-rugi');
  });
  assert.ok(datasetChunks.length >= 1, 'chunk dataset pesangon ada');
  for (const [slug, prefix] of [['kalkulator-pesangon', 'KalkulatorPesangonTool'], ['kwitansi-umkm', 'KwitansiUmkmTool']]) {
    const chunk = chunks.find((x) => x.startsWith(prefix));
    assert.ok(chunk, `chunk ${prefix} ada`);
    const raw = statSync(join(astroDir, chunk)).size;
    const gz = gzipSync(readFileSync(join(astroDir, chunk))).length;
    console.log(`  ${slug} chunk ${chunk}: raw ${raw} B, gzip ${gz} B`);
    if (slug === 'kalkulator-pesangon') {
      const js = readFileSync(join(astroDir, chunk), 'utf8');
      assert.ok(datasetChunks.some((c) => js.includes(c) || c === chunk), `${prefix} menjangkau chunk dataset`);
    }
  }
  for (const c of datasetChunks) {
    const raw = statSync(join(astroDir, c)).size;
    const gz = gzipSync(readFileSync(join(astroDir, c))).length;
    console.log(`  dataset pesangon chunk ${c}: raw ${raw} B, gzip ${gz} B`);
  }
  for (const [label, file] of [
    ['beranda', join(DIST, 'index.html')],
    ['kategori', join(DIST, 'kategori/kalkulator-gaji-pajak-umkm/index.html')],
    ['kwitansi', join(DIST, 'tools/kwitansi-umkm/index.html')],
    ['invoice', join(DIST, 'tools/invoice-receipt-generator/index.html')],
  ]) {
    const html = readFileSync(file, 'utf8');
    for (const c of datasetChunks) assert.ok(!html.includes(c), `${label} tidak memuat chunk dataset pesangon`);
    assert.ok(!html.includes('.wasm') && !html.includes('wasm_exec'), `${label} 0 wasm`);
  }
});
