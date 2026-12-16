// Tes Sprint GAJ-4 (Kategori 14): kalkulator-thr + kalkulator-lembur.
// Fixture rumus resmi: THR proporsional 8/12, ambang 1/12 bulan,
// PPh THR selisih TER; lembur tangga PP 35/2021 Pasal 31 empat pola
// (hari kerja, libur pola 6, terpendek pola 6, pola 5), dasar 75%,
// batas jam peringatan bukan penolakan, integer rupiah persis.
// Dataset hash cocok meta + banner basi jam dimock. Registry
// keywords=tags FAQ 5, gradien/glyph, pencarian dua jalur, dan (bila
// dist ada) aritmetika 252/18/271/272, FAQ tampil=schema, nol tautan
// mati, dataset lazy, CSP utuh.
// Jalankan: node --test tests/gaji-gaj4.test.mjs (sesudah build)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  hitungThr, hitungLembur, masaKerjaBulan, tenggatThr, pengaliJamKe,
  thrLemburBasi, THR_LEMBUR_META,
} from '../src/lib/id-payroll/thr-lembur.ts';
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
test('dataset id-thr-lembur: hash payload + sumber cocok meta, provenans lengkap', () => {
  const d = JSON.parse(readFileSync(join(root, 'src/data/id-thr-lembur.json'), 'utf8'));
  const { meta, ...payload } = d;
  assert.equal(createHash('sha256').update(JSON.stringify(payload)).digest('hex'), meta.sha256);
  const srcBuf = readFileSync(join(root, 'scripts/data/id-thr-lembur-source.json'));
  assert.equal(createHash('sha256').update(srcBuf).digest('hex'), meta.sourceSha256);
  assert.equal(meta.dataset, 'id-thr-lembur');
  assert.ok(meta.sumberResmi.some((u) => u.includes('peraturan.go.id')), 'PP35 peraturan.go.id');
  assert.ok(meta.nomorAturan.some((n) => n.includes('Permenaker 6/2016')));
  assert.ok(meta.nomorAturan.some((n) => n.includes('PP 35/2021')));
  assert.ok(meta.unverified.some((u) => u.includes('UU Pelindungan Ketenagakerjaan 2026')), 'U2 UNVERIFIED');
  assert.equal(THR_LEMBUR_META.sha256, meta.sha256);
});

test('banner basi THR/lembur: jam dimock melewati validUntil', () => {
  assert.equal(thrLemburBasi(new Date('2026-12-13T00:00:00+07:00')), false);
  assert.equal(thrLemburBasi(new Date('2027-12-12T00:00:00+07:00')), false);
  assert.equal(thrLemburBasi(new Date('2027-12-13T00:00:00+07:00')), true);
});

// ---------- THR ----------
test('THR proporsional 8/12 fixture + PPh selisih TER menutup persis', () => {
  const h = hitungThr({ upahSebulan: 6000000, masaKerjaBulan: 8, status: 'TK/0' });
  assert.equal(h.statusThr, 'proporsional');
  assert.equal(h.thrKotor, 4000000);
  // Bruto 6jt TER A 0% (ambang 5,4jt? tarif lapisan kedua) — dihitung
  // mesin; yang di-assert: selisih + bersih menutup kotor persis.
  assert.equal(h.pphThr, h.pphBulanDenganThr - h.pphBulanTanpaThr);
  assert.equal(h.thrBersih + h.pphThr, h.thrKotor);
  assert.ok(Number.isInteger(h.thrKotor) && Number.isInteger(h.pphThr) && Number.isInteger(h.thrBersih));
});

test('THR ambang: <1 bulan belum berhak, 1 bulan 1/12, 12+ penuh', () => {
  const belum = hitungThr({ upahSebulan: 6000000, masaKerjaBulan: 0.9, status: 'TK/0' });
  assert.deepEqual([belum.berhak, belum.statusThr, belum.thrKotor, belum.pphThr], [false, 'belum', 0, 0]);
  const satu = hitungThr({ upahSebulan: 6000000, masaKerjaBulan: 1, status: 'TK/0' });
  assert.deepEqual([satu.statusThr, satu.thrKotor], ['proporsional', 500000]);
  const sebelas = hitungThr({ upahSebulan: 6000000, masaKerjaBulan: 11.99, status: 'TK/0' });
  assert.equal(sebelas.statusThr, 'proporsional');
  assert.ok(sebelas.thrKotor < 6000000);
  const penuh = hitungThr({ upahSebulan: 6000000, masaKerjaBulan: 12, status: 'TK/0' });
  assert.deepEqual([penuh.statusThr, penuh.thrKotor], ['penuh', 6000000]);
  const lama = hitungThr({ upahSebulan: 6000000, masaKerjaBulan: 37, status: 'TK/0' });
  assert.equal(lama.thrKotor, 6000000, 'masa >12 tetap 1x upah');
});

test('PPh THR fixture TER: bruto 10jt TK/0 + THR penuh 10jt', () => {
  // TER A: 10jt -> 2% (200rb); 20jt -> 9% (1,8jt); selisih 1,6jt.
  const h = hitungThr({ upahSebulan: 10000000, masaKerjaBulan: 24, status: 'TK/0' });
  assert.equal(h.tarifTerTanpaThrPersen, 2);
  assert.equal(h.tarifTerDenganThrPersen, 9);
  assert.equal(h.pphThr, 1600000);
  assert.equal(h.thrBersih, 8400000);
});

test('masa kerja kalender + tenggat H-7', () => {
  assert.equal(masaKerjaBulan(new Date(2026, 6, 10), new Date(2027, 2, 10)), 8);
  assert.equal(masaKerjaBulan(new Date(2026, 0, 31), new Date(2026, 1, 28)), 1);
  const pecahan = masaKerjaBulan(new Date(2026, 0, 15), new Date(2026, 1, 14));
  assert.ok(pecahan > 0.9 && pecahan < 1, `pecahan ${pecahan}`);
  assert.equal(masaKerjaBulan(new Date(2027, 0, 1), new Date(2026, 0, 1)), 0);
  assert.equal(tenggatThr(new Date(2027, 2, 10)).getTime(), new Date(2027, 2, 3).getTime());
});

// ---------- Lembur ----------
const SEJAM_BULAT = { upahPokok: 5190000, tunjanganTetap: 0, tunjanganTidakTetap: 0 };

test('lembur hari kerja: jam 1 x1,5 berikutnya x2 (Pasal 31 ayat 1)', () => {
  const h = hitungLembur({ ...SEJAM_BULAT, pola: 5, baris: [{ jenis: 'kerja', jam: 3 }] });
  assert.equal(h.upahSejamTampil, 30000);
  assert.deepEqual(h.baris[0].perJam, [1.5, 2, 2]);
  assert.equal(h.total, 165000);
  assert.deepEqual(h.peringatan, []);
});

test('lembur libur pola 6: 2 s.d. jam 7, 3 jam 8, 4 jam 9-11', () => {
  const h = hitungLembur({ ...SEJAM_BULAT, pola: 6, baris: [{ jenis: 'libur', jam: 9 }] });
  assert.deepEqual(h.baris[0].perJam, [2, 2, 2, 2, 2, 2, 2, 3, 4]);
  assert.equal(h.total, 630000);
  assert.equal(pengaliJamKe('libur', 6, 11), 4);
  assert.equal(pengaliJamKe('libur', 6, 12), 4, 'di luar tangga meneruskan x4');
});

test('lembur libur terpendek pola 6: 2 s.d. jam 5, 3 jam 6, 4 jam 7-9', () => {
  const h = hitungLembur({ ...SEJAM_BULAT, pola: 6, baris: [{ jenis: 'liburTerpendek', jam: 6 }] });
  assert.deepEqual(h.baris[0].perJam, [2, 2, 2, 2, 2, 3]);
  assert.equal(h.total, 390000);
});

test('lembur libur pola 5: 2 s.d. jam 8, 3 jam 9, 4 jam 10-12', () => {
  const h = hitungLembur({ ...SEJAM_BULAT, pola: 5, baris: [{ jenis: 'libur', jam: 10 }] });
  assert.deepEqual(h.baris[0].perJam, [2, 2, 2, 2, 2, 2, 2, 2, 3, 4]);
  assert.equal(h.total, 690000);
});

test('dasar lembur 75% keseluruhan bila pokok+tetap di bawah 75%', () => {
  const h = hitungLembur({
    upahPokok: 3000000, tunjanganTetap: 1000000, tunjanganTidakTetap: 4000000,
    pola: 5, baris: [{ jenis: 'kerja', jam: 1 }],
  });
  assert.equal(h.pakai75, true);
  assert.equal(h.dasarSebulan, 6000000);
  const normal = hitungLembur({
    upahPokok: 5000000, tunjanganTetap: 1000000, tunjanganTidakTetap: 1000000,
    pola: 5, baris: [{ jenis: 'kerja', jam: 1 }],
  });
  assert.equal(normal.pakai75, false);
  assert.equal(normal.dasarSebulan, 6000000);
});

test('batas jam: peringatan kuning, bukan penolakan; libur di luar batas', () => {
  const h = hitungLembur({
    ...SEJAM_BULAT, pola: 5,
    baris: [
      { jenis: 'kerja', jam: 5 }, { jenis: 'kerja', jam: 4 }, { jenis: 'kerja', jam: 4 },
      { jenis: 'kerja', jam: 4 }, { jenis: 'kerja', jam: 4 },
      { jenis: 'libur', jam: 12 },
    ],
  });
  assert.equal(h.jamHariKerja, 21);
  assert.equal(h.peringatan.length, 2);
  assert.ok(h.peringatan[0].includes('Pasal 26'));
  assert.ok(h.total > 0, 'hitungan tetap jalan');
  assert.equal(h.total, h.baris.reduce((s, b) => s + b.jumlah, 0), 'total = jumlah baris persis');
});

test('pengali kustom menandai hasil + integer rupiah', () => {
  const h = hitungLembur({
    upahPokok: 6000000, pola: 5, baris: [{ jenis: 'kerja', jam: 2 }],
    pengaliKustom: { kali15: 2 },
  });
  assert.equal(h.tarifKustom, true);
  assert.deepEqual(h.baris[0].perJam, [2, 2]);
  assert.ok(Number.isInteger(h.total));
});

// ---------- Registry ----------
test('registry GAJ-4: 246 tool / 18 kategori, thr+lembur keywords=tags FAQ 5 SEO spec', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  const thr = bySlug.get('kalkulator-thr');
  const lembur = bySlug.get('kalkulator-lembur');
  for (const t of [thr, lembur]) {
    assert.equal(t.category, CAT);
    assert.equal(t.compiler, 'js');
    assert.ok(!t.wasm);
    assert.deepEqual(t.keywords, t.tags);
    assert.equal(t.faq.length, 5);
  }
  assert.equal(thr.title, 'Kalkulator THR (Tunjangan Hari Raya)');
  assert.equal(thr.seoTitle, 'Kalkulator THR — Proporsional & Penuh + Pajaknya');
  assert.deepEqual(thr.keywords, ['kalkulator thr', 'hitung thr', 'thr proporsional', 'thr karyawan baru', 'pajak thr pph 21', 'tunjangan hari raya']);
  assert.equal(lembur.title, 'Kalkulator Lembur');
  assert.equal(lembur.seoTitle, 'Kalkulator Lembur — Upah per Jam (÷173) Hari Kerja & Hari Libur');
  assert.deepEqual(lembur.keywords, ['kalkulator lembur', 'hitung uang lembur', 'upah lembur 173', 'lembur hari libur', 'pengali lembur']);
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

test('gradien thr+lembur nol tabrakan dua arah + glyph unik', () => {
  const src = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const toolGrad = parsePairs(src, 'TOOL_GRADIENTS');
  const catGrad = parsePairs(src, 'CATEGORY_GRADIENTS');
  for (const slug of ['kalkulator-thr', 'kalkulator-lembur']) {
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
  for (const slug of ['kalkulator-thr', 'kalkulator-lembur']) {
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
  ['kalkulator thr', 'kalkulator-thr'], ['hitung thr', 'kalkulator-thr'],
  ['thr proporsional', 'kalkulator-thr'],
  ['kalkulator lembur', 'kalkulator-lembur'], ['hitung uang lembur', 'kalkulator-lembur'],
  ['upah lembur 173', 'kalkulator-lembur'],
];

test('pencarian palet GAJ-4: posisi 0 kueri thr+lembur', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect, `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});

test('pencarian wasm GAJ-4: posisi 0 kueri thr+lembur', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-gaj4-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/kalkulator-thr/index.html'));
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

test('dist GAJ-4: aritmetika 271 sitemap / 272 halaman, llms.txt', { skip: !hasDist && 'dist kalkulator-thr belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
  assert.ok(locs.some((u) => u.includes('/tools/kalkulator-thr')));
  assert.ok(locs.some((u) => u.includes('/tools/kalkulator-lembur')));
  assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  assert.ok(llms.includes('kalkulator-thr') && llms.includes('kalkulator-lembur'), 'llms thr+lembur');
  const cat = readFileSync(join(DIST, 'kategori/kalkulator-gaji-pajak-umkm/index.html'), 'utf8');
  assert.ok(cat.includes('/tools/kalkulator-thr') && cat.includes('/tools/kalkulator-lembur'), 'kartu kategori');
  assert.ok(!cat.includes('.wasm'), 'kategori 0 .wasm');
});

test('dist GAJ-4: FAQ tampil = schema = registry, title/H1/meta, tautan dua arah', { skip: !hasDist && 'dist kalkulator-thr belum dibangun' }, () => {
  for (const slug of ['kalkulator-thr', 'kalkulator-lembur']) {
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
    for (const sibling of ['gaji-bersih', 'slip-gaji']) {
      assert.ok(html.includes(`/tools/${sibling}`), `${slug} -> ${sibling}`);
      const sib = readFileSync(join(DIST, `tools/${sibling}/index.html`), 'utf8');
      assert.ok(sib.includes(`/tools/${slug}`), `${sibling} -> ${slug}`);
    }
  }
  const thr = readFileSync(join(DIST, 'tools/kalkulator-thr/index.html'), 'utf8');
  assert.ok(thr.includes('/tools/kalkulator-lembur'), 'thr -> lembur');
  const lembur = readFileSync(join(DIST, 'tools/kalkulator-lembur/index.html'), 'utf8');
  assert.ok(lembur.includes('/tools/kalkulator-thr'), 'lembur -> thr');
});

test('dist GAJ-4: nol tautan mati seluruh dist + CSP utuh', { skip: !hasDist && 'dist kalkulator-thr belum dibangun' }, () => {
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

test('dist GAJ-4: dataset thr-lembur lazy hanya halaman pemilik (D-8)', { skip: !hasDist && 'dist kalkulator-thr belum dibangun' }, () => {
  const astroDir = join(DIST, '_astro');
  const chunks = readdirSync(astroDir).filter((f) => f.endsWith('.js'));
  const datasetChunks = chunks.filter((f) => {
    const s = readFileSync(join(astroDir, f), 'utf8');
    return s.includes('id-thr-lembur') || s.includes('liburPola6Terpendek');
  });
  assert.ok(datasetChunks.length >= 1, 'chunk dataset thr-lembur ada');
  for (const [slug, prefix] of [['kalkulator-thr', 'KalkulatorThrTool'], ['kalkulator-lembur', 'KalkulatorLemburTool']]) {
    const chunk = chunks.find((x) => x.startsWith(prefix));
    assert.ok(chunk, `chunk ${prefix} ada`);
    const js = readFileSync(join(astroDir, chunk), 'utf8');
    assert.ok(datasetChunks.some((c) => js.includes(c) || c === chunk), `${prefix} menjangkau chunk dataset`);
    const raw = statSync(join(astroDir, chunk)).size;
    const gz = gzipSync(readFileSync(join(astroDir, chunk))).length;
    console.log(`  ${slug} chunk ${chunk}: raw ${raw} B, gzip ${gz} B`);
  }
  for (const c of datasetChunks) {
    const raw = statSync(join(astroDir, c)).size;
    const gz = gzipSync(readFileSync(join(astroDir, c))).length;
    console.log(`  dataset thr-lembur chunk ${c}: raw ${raw} B, gzip ${gz} B`);
  }
  for (const [label, file] of [
    ['beranda', join(DIST, 'index.html')],
    ['kategori', join(DIST, 'kategori/kalkulator-gaji-pajak-umkm/index.html')],
    ['invoice', join(DIST, 'tools/invoice-receipt-generator/index.html')],
  ]) {
    const html = readFileSync(file, 'utf8');
    for (const c of datasetChunks) assert.ok(!html.includes(c), `${label} tidak memuat chunk dataset`);
    assert.ok(!html.includes('.wasm') && !html.includes('wasm_exec'), `${label} 0 wasm`);
  }
});
