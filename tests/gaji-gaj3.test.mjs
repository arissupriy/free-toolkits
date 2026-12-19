// Tes Sprint GAJ-3 (Kategori 14): slip-gaji. Fixture: total slip
// menutup persis, potongan otomatis = mesin gaji-bersih persis, batch
// CSV (grup ribuan, baris rusak dilaporkan, duplikat, status tidak
// dikenal, pemisah ;), dokumen cetak anti-pemalsuan + escape, profil
// opt-in hanya perusahaan. Registry keywords=tags FAQ 5, gradien/glyph,
// pencarian dua jalur, dan (bila dist ada) aritmetika 252/18/271/272,
// FAQ tampil=schema, nol tautan mati, dataset lazy, CSP utuh.
// Jalankan: node --test tests/gaji-gaj3.test.mjs (sesudah build)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  hitungSlip, barisPotonganOtomatis, parseBatchCsv, parseAngkaCsv,
  slipDariBatch, buildSlipBodyHtml, buildSlipDocument, PERINGATAN_SLIP,
  loadProfilPerusahaan, saveProfilPerusahaan, clearProfilPerusahaan,
  SLIP_PROFIL_KEY,
} from '../src/lib/id-payroll/slip-gaji.ts';
import { hitungGajiBersih } from '../src/lib/id-payroll/gaji-bersih.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CAT = 'Kalkulator Gaji, Pajak & UMKM';
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json')).sort()
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
const bySlug = new Map(registry.map((t) => [t.slug, t]));

// ---------- Hitungan slip ----------
test('total slip menutup persis + terbilang bersih', () => {
  const t = hitungSlip({
    penghasilan: [{ label: 'Gaji pokok', jumlah: 10000000 }, { label: 'Tunjangan', jumlah: 500000 }],
    potongan: [{ label: 'PPh 21', jumlah: 210000 }, { label: 'BPJS', jumlah: 400000 }],
  });
  assert.deepEqual([t.totalPenghasilan, t.totalPotongan, t.bersih], [10500000, 610000, 9890000]);
  assert.equal(t.terbilangBersih, 'sembilan juta delapan ratus sembilan puluh ribu');
});

test('potongan otomatis = mesin gaji-bersih persis (fixture sama GAJ-2)', () => {
  const input = { gajiPokok: 10000000, status: 'TK/0' };
  const { baris, hasil } = barisPotonganOtomatis(input);
  const mesin = hitungGajiBersih(input);
  assert.deepEqual(baris.map((b) => b.jumlah), [200000, 100000, 200000, 100000]);
  assert.equal(baris.reduce((s, b) => s + b.jumlah, 0), mesin.potonganPekerja);
  assert.equal(hasil.bersih, 9400000);
  const slip = hitungSlip({
    penghasilan: [{ label: 'Gaji pokok', jumlah: 10000000 }], potongan: baris,
  });
  assert.equal(slip.bersih, mesin.bersih, 'bersih slip = bersih mesin');
});

test('potongan otomatis dengan tunjangan + iuran pensiun ikut mesin', () => {
  const input = {
    gajiPokok: 8000000, tunjanganTetap: 2000000, tunjanganTidakTetap: 1000000,
    iuranPensiunPekerja: 100000, status: 'K/3',
  };
  const { baris } = barisPotonganOtomatis(input);
  const mesin = hitungGajiBersih(input);
  assert.equal(baris.at(-1).label, 'Iuran pensiun pegawai');
  assert.equal(baris.reduce((s, b) => s + b.jumlah, 0), mesin.potonganPekerja);
});

// ---------- Batch CSV ----------
test('batch CSV: grup ribuan id/US/Rp, pemisah koma, slip per karyawan', () => {
  const csv = [
    'nama,jabatan,nik,status_ptkp,gaji_pokok,tunjangan_tetap,potongan_lain',
    'Budi Santoso,Staff,001,TK/0,10.000.000,500.000,0',
    '"Sari, Dewi",Manager,002,K/3,"Rp15.000.000",0,25000',
    'Andi,,003,,8000000,,',
  ].join('\n');
  const { karyawan, galat } = parseBatchCsv(csv);
  assert.deepEqual(galat, []);
  assert.equal(karyawan.length, 3);
  assert.deepEqual(
    karyawan.map((k) => [k.nama, k.gajiPokok, k.status]),
    [['Budi Santoso', 10000000, 'TK/0'], ['Sari, Dewi', 15000000, 'K/3'], ['Andi', 8000000, 'TK/0']],
  );
  const slip = slipDariBatch(karyawan[0], 'PT Contoh', '', 'Desember 2026', 'A5');
  const mesin = hitungGajiBersih({
    gajiPokok: 10000000, tunjanganTetap: 500000, status: 'TK/0',
  });
  assert.equal(hitungSlip(slip).bersih, mesin.bersih);
  assert.equal(parseAngkaCsv('10,000,000'), 10000000);
  assert.equal(parseAngkaCsv('sepuluh juta'), null);
});

test('batch CSV pemisah titik koma (Excel id-ID)', () => {
  const { karyawan, galat } = parseBatchCsv(
    'nama;gaji_pokok;status_ptkp\nBudi;10.000.000;TK/1\n',
  );
  assert.deepEqual(galat, []);
  assert.deepEqual([karyawan[0].gajiPokok, karyawan[0].status], [10000000, 'TK/1']);
});

test('batch CSV baris rusak dilaporkan per baris, baris baik tetap jalan', () => {
  const csv = [
    'nama,nik,status_ptkp,gaji_pokok',
    'Budi,001,TK/0,10000000',
    ',002,TK/0,9000000',
    'Citra,003,XX,9000000',
    'Dedi,004,TK/0,abc',
    'Eka,005,TK/0,-5000000',
    'Budi,001,TK/0,11000000',
    'Fajar,006,K/1,12000000',
  ].join('\n');
  const { karyawan, galat } = parseBatchCsv(csv);
  assert.deepEqual(karyawan.map((k) => k.nama), ['Budi', 'Fajar']);
  assert.deepEqual(galat.map((g) => g.baris), [3, 4, 5, 6, 7]);
  assert.match(galat[0].pesan, /nama kosong/);
  assert.match(galat[1].pesan, /status_ptkp/);
  assert.match(galat[2].pesan, /bukan angka/);
  assert.match(galat[4].pesan, /duplikat baris 2/);
});

test('batch CSV tanpa header wajib = galat jelas, bukan kosong diam', () => {
  const { karyawan, galat } = parseBatchCsv('foo,bar\n1,2\n');
  assert.equal(karyawan.length, 0);
  assert.match(galat[0].pesan, /nama dan gaji_pokok/);
});

// ---------- Dokumen + anti-pemalsuan ----------
test('dokumen cetak: kaki anti-pemalsuan, tanpa stempel/tanda tangan, escape', () => {
  const model = {
    perusahaan: 'PT <script>alert(1)</script>', karyawan: 'Budi & Rekan',
    periode: 'Desember 2026', kertas: 'A4', contoh: true,
    penghasilan: [{ label: 'Gaji pokok', jumlah: 10000000 }],
    potongan: barisPotonganOtomatis({ gajiPokok: 10000000, status: 'TK/0' }).baris,
  };
  const body = buildSlipBodyHtml(model);
  assert.ok(body.includes('bukan slip resmi perusahaan'));
  assert.ok(body.includes('pemalsuan dokumen adalah tindak pidana'));
  assert.ok(body.includes('CONTOH'));
  assert.ok(!body.includes('<script>alert'), 'input pengguna ter-escape');
  assert.ok(body.includes('Budi &amp; Rekan'));
  assert.ok(!/stempel|tanda tangan/i.test(body.replace(PERINGATAN_SLIP, '')), 'tanpa stempel/TTD palsu');
  assert.match(body, /Sembilan juta empat ratus ribu rupiah/);
  const doc = buildSlipDocument([model, { ...model, karyawan: 'Sari' }]);
  assert.match(doc, /@page \{ size: A4/);
  assert.equal((doc.match(/class="slip"/g) || []).length, 2, 'batch dua slip berurutan');
});

test('profil opt-in hanya nama+alamat perusahaan, dapat dihapus', () => {
  const store = new Map();
  const storage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
    removeItem: (k) => store.delete(k),
  };
  assert.equal(loadProfilPerusahaan(storage), null);
  saveProfilPerusahaan(storage, { perusahaan: 'PT Contoh', alamatPerusahaan: 'Jakarta' });
  assert.deepEqual(loadProfilPerusahaan(storage), { perusahaan: 'PT Contoh', alamatPerusahaan: 'Jakarta' });
  assert.deepEqual(Object.keys(JSON.parse(store.get(SLIP_PROFIL_KEY))).sort(), ['alamatPerusahaan', 'perusahaan']);
  clearProfilPerusahaan(storage);
  assert.equal(loadProfilPerusahaan(storage), null);
});

// ---------- Registry / gradien / glyph ----------
test('registry GAJ-3: 246 tool / 18 kategori, slip-gaji keywords=tags FAQ 5 SEO spec', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.deepEqual(
    registry.filter((t) => t.category === CAT).map((t) => t.slug),
    ['bphtb-pbb', 'gaji-bersih', 'harga-jual-umkm', 'kalkulator-lembur', 'kalkulator-pesangon', 'kalkulator-ppn', 'kalkulator-thr', 'kwitansi-umkm', 'pajak-kendaraan', 'pajak-umkm', 'patungan', 'simulasi-kpr', 'slip-gaji', 'token-listrik'],
  );
  const t = bySlug.get('slip-gaji');
  assert.deepEqual(t.keywords, t.tags);
  assert.deepEqual(t.keywords, [
    'slip gaji online', 'buat slip gaji', 'generator slip gaji',
    'contoh slip gaji', 'slip gaji pdf', 'slip gaji umkm',
  ]);
  assert.equal(t.faq.length, 5);
  assert.equal(t.title, 'Generator Slip Gaji');
  assert.equal(t.seoTitle, 'Generator Slip Gaji Online — Hitung PPh 21 & BPJS Otomatis, Cetak PDF');
  assert.equal(t.compiler, 'js');
  assert.ok(!t.wasm);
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

test('gradien slip-gaji nol tabrakan dua arah + glyph unik', () => {
  const src = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const toolGrad = parsePairs(src, 'TOOL_GRADIENTS');
  const catGrad = parsePairs(src, 'CATEGORY_GRADIENTS');
  const pair = toolGrad.get('slip-gaji');
  assert.ok(pair, 'slip-gaji tanpa gradien');
  for (const [k, v] of [...toolGrad, ...catGrad]) {
    if (k === 'slip-gaji') continue;
    assert.notEqual(v.join('>'), pair.join('>'), `tabrakan ${k}`);
    assert.notEqual(v.join('>'), [pair[1], pair[0]].join('>'), `tabrakan terbalik ${k}`);
  }
  const gsrc = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const glyphs = new Map([...gsrc.matchAll(/^\s*'([a-z0-9-]+)':\s*'([^']*)'/gm)].map((m) => [m[1], m[2]]));
  assert.ok(glyphs.has('slip-gaji'));
  assert.deepEqual([...glyphs].filter(([k, v]) => k !== 'slip-gaji' && v === glyphs.get('slip-gaji')), []);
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
  ['slip gaji', 'slip-gaji'], ['slip gaji online', 'slip-gaji'],
  ['buat slip gaji', 'slip-gaji'], ['contoh slip gaji', 'slip-gaji'],
  ['slip gaji pdf', 'slip-gaji'], ['generator slip gaji', 'slip-gaji'],
];

test('pencarian palet GAJ-3: posisi 0 kueri slip-gaji', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect, `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});

test('pencarian wasm GAJ-3: posisi 0 kueri slip-gaji', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-gaj3-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/slip-gaji/index.html'));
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

test('dist GAJ-3: aritmetika 271 sitemap / 272 halaman, llms.txt', { skip: !hasDist && 'dist slip-gaji belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
  assert.ok(locs.some((u) => u.includes('/tools/slip-gaji')));
  assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  assert.ok(llms.includes('slip-gaji'), 'llms slip-gaji');
  const cat = readFileSync(join(DIST, 'kategori/kalkulator-gaji-pajak-umkm/index.html'), 'utf8');
  assert.ok(cat.includes('/tools/slip-gaji') && cat.includes('/tools/gaji-bersih'), 'kartu kategori');
  assert.ok(!cat.includes('.wasm'), 'kategori 0 .wasm');
});

test('dist GAJ-3: FAQ tampil = schema = registry, title/H1/meta, tautan dua arah', { skip: !hasDist && 'dist slip-gaji belum dibangun' }, () => {
  const t = bySlug.get('slip-gaji');
  const html = readFileSync(join(DIST, 'tools/slip-gaji/index.html'), 'utf8');
  const lds = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map((m) => { try { return JSON.parse(m[1]); } catch { return null; } });
  const faqLd = lds.flatMap((x) => (Array.isArray(x) ? x : [x])).find((x) => x?.['@type'] === 'FAQPage');
  assert.ok(faqLd, 'FAQPage schema');
  assert.deepEqual(
    faqLd.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]),
    t.faq.map((f) => [f.q, f.a]),
  );
  const text = norm(html);
  for (const f of t.faq) {
    assert.ok(text.includes(norm(f.q)), `FAQ tampil q ${f.q}`);
    assert.ok(text.includes(norm(f.a)), `FAQ tampil a ${f.q}`);
  }
  assert.ok(norm(html.match(/<title>([^<]*)<\/title>/)[1]).includes(norm(t.seoTitle)), 'title');
  assert.equal(norm(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]), norm(t.title), 'H1');
  assert.equal(unesc(html.match(/<meta name="description" content="([^"]*)"/)[1]), metaDescription(t.description), 'meta');
  assert.ok(html.includes('/tools/gaji-bersih'), 'slip -> gaji-bersih');
  assert.ok(html.includes('/tools/invoice-receipt-generator'), 'slip -> invoice');
  const gb = readFileSync(join(DIST, 'tools/gaji-bersih/index.html'), 'utf8');
  assert.ok(gb.includes('/tools/slip-gaji'), 'gaji-bersih -> slip');
  assert.ok(text.includes('bukan slip resmi perusahaan'), 'peringatan anti-pemalsuan di workspace');
});

test('dist GAJ-3: nol tautan mati seluruh dist + CSP utuh', { skip: !hasDist && 'dist slip-gaji belum dibangun' }, () => {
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

test('dist GAJ-3: dataset payroll lazy hanya halaman pemilik (D-8)', { skip: !hasDist && 'dist slip-gaji belum dibangun' }, () => {
  const astroDir = join(DIST, '_astro');
  const chunks = readdirSync(astroDir).filter((f) => f.endsWith('.js'));
  const datasetChunks = chunks.filter((f) => {
    const s = readFileSync(join(astroDir, f), 'utf8');
    return s.includes('id-payroll') && s.includes('sangatRendah');
  });
  assert.ok(datasetChunks.length >= 1, 'chunk dataset payroll ada');
  // Chunk dataset dibagi dua halaman pemilik saja: gaji-bersih
  // memuatnya, chunk SlipGajiTool mengimpornya; bukan pemilik = nol.
  const gb = readFileSync(join(DIST, 'tools/gaji-bersih/index.html'), 'utf8');
  assert.ok(datasetChunks.some((c) => gb.includes(c)
    || readFileSync(join(astroDir, chunks.find((x) => x.startsWith('GajiBersihTool'))), 'utf8').includes(c)),
  'gaji-bersih menjangkau chunk dataset');
  const slipChunk = chunks.find((x) => x.startsWith('SlipGajiTool'));
  assert.ok(slipChunk, 'chunk SlipGajiTool ada');
  const slipJs = readFileSync(join(astroDir, slipChunk), 'utf8');
  assert.ok(datasetChunks.some((c) => slipJs.includes(c)), 'SlipGajiTool mengimpor chunk dataset');
  // Ukuran chunk halaman slip-gaji (dataset + papaparse) dilaporkan.
  const slip = readFileSync(join(DIST, 'tools/slip-gaji/index.html'), 'utf8');
  const slipChunks = [...new Set([...slip.matchAll(/_astro\/([\w.-]+\.js)/g)].map((m) => m[1]))].filter((c) => c.startsWith('SlipGajiTool'));
  for (const c of slipChunks) {
    if (!existsSync(join(astroDir, c))) continue;
    const raw = statSync(join(astroDir, c)).size;
    const gz = gzipSync(readFileSync(join(astroDir, c))).length;
    console.log(`  slip-gaji chunk ${c}: raw ${raw} B, gzip ${gz} B`);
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
