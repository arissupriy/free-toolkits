// Tes Node Sprint KAR-6: pembaca-nik (uraian segmen, aturan +40,
// penolakan per segmen, kode wilayah tak dikenal, banding) +
// format-npwp-kk (15/16 digit dua arah, KK wilayah/tanggal) +
// dataset wilayah beku + registry/gradien/glyph/pencarian dua jalur.
// Semua nomor fixture SINTETIS/rekaan.
// Jalankan: node --test tests/karier-kar6.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  parseNik, nikSummaryText, compareNik, parseNpwp, parseKk,
  formatNpwp15, group4444, WILAYAH_META,
} from '../src/lib/karier-pipeline/nik-npwp-kk.ts';
import { TOOL_GRADIENTS, CATEGORY_GRADIENTS } from '../src/lib/categories.ts';
import { GLYPHS } from '../src/lib/glyphs.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { jumlahTool } from './helpers/aritmetika.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const segOf = (r, id) => r.segments.find((s) => s.id === id);

test('dataset wilayah beku: meta Kepmendagri + hitungan resmi', () => {
  assert.equal(WILAYAH_META.frozenAt, '2026-12-13');
  assert.match(WILAYAH_META.legalSource, /300\.2\.2-2138/);
  assert.deepEqual(WILAYAH_META.counts, { provinsi: 38, kabupaten: 416, kota: 98, kecamatan: 7285 });
  const data = JSON.parse(readFileSync(join(root, 'src/data/kode-wilayah.json'), 'utf8'));
  assert.equal(data.provinsi.length, 38);
  assert.equal(data.kabkota.length, 514);
  assert.equal(data.kecamatan.length, 7285);
});

test('NIK sintetis perempuan: wilayah Gambir + aturan +40 terurai', () => {
  const r = parseNik('3171015708450001');
  assert.equal(r.valid, true, r.summary);
  assert.match(segOf(r, 'provinsi').title, /Jakarta/);
  assert.match(segOf(r, 'kabkota').title, /Jakarta Pusat/);
  assert.equal(segOf(r, 'kecamatan').title, 'Gambir');
  assert.deepEqual(r.birth, { day: 17, month: 8, year2: '45', female: true });
  assert.match(segOf(r, 'tanggal').detail, /\+ 40/);
  assert.match(nikSummaryText(r), /bukan cek Dukcapil/);
  assert.ok(!nikSummaryText(r).includes('3171015708450001'), 'salinan tanpa NIK utuh');
});

test('NIK laki-laki + parsial: segmen lengkap terurai, sisanya menunggu', () => {
  const r = parseNik('3171011708450002');
  assert.equal(r.valid, true);
  assert.equal(r.birth.female, false);
  const p = parseNik('3171');
  assert.equal(p.complete, false);
  assert.equal(segOf(p, 'kabkota').state, 'ok');
  assert.equal(segOf(p, 'kecamatan').state, 'waiting');
  assert.match(p.summary, /4 dari 16 digit/);
});

test('NIK janggal ditolak per segmen: bulan 13, tanggal 00/32-40, 31 Feb, urut 0000', () => {
  assert.equal(segOf(parseNik('3171011713450001'), 'bulan').state, 'bad');
  assert.equal(segOf(parseNik('3171010008450001'), 'tanggal').state, 'bad');
  assert.equal(segOf(parseNik('3171013508450001'), 'tanggal').state, 'bad'); // 35 di zona mati 32-40
  assert.equal(segOf(parseNik('3171017208450001'), 'tanggal').state, 'bad');
  const feb = parseNik('3171013102450001');
  assert.equal(segOf(feb, 'tanggal').state, 'bad');
  assert.equal(feb.valid, false);
  assert.equal(segOf(parseNik('3171011708450000'), 'urut').state, 'bad');
  assert.equal(parseNik('3171012902440001').valid, true); // 29 Feb yy kelipatan 4
});

test('kode wilayah tak dikenal dilaporkan, bukan ditebak', () => {
  const r = parseNik('9999991708450001');
  assert.equal(segOf(r, 'provinsi').state, 'bad');
  assert.match(segOf(r, 'provinsi').detail, /tidak ada di dataset/);
  assert.equal(r.valid, false);
});

test('banding dua NIK: tanggal sama/beda + kecamatan', () => {
  const a = parseNik('3171015708450001');
  const b = parseNik('3171011708450002');
  assert.match(compareNik(a, b), /Tanggal lahir kedua NIK sama persis/);
  assert.match(compareNik(a, b), /kode kecamatan sama/);
  assert.match(compareNik(a, parseNik('3201011708450002')), /berbeda/);
});

test('NPWP 15 digit: format bertanda pisah + konversi 16 diawali 0', () => {
  const r = parseNpwp('123456789012345');
  assert.equal(r.kind, '15');
  assert.equal(r.display, '12.345.678.9-012.345');
  assert.equal(r.copies[1].value, '0123456789012345');
  assert.equal(formatNpwp15('12345'), '12.345');
});

test('NPWP 16 digit: diawali 0 = badan; tanpa 0 = NIK orang pribadi', () => {
  const badan = parseNpwp('0123456789012345');
  assert.equal(badan.kind, '16-nol');
  assert.equal(badan.display, '0123 4567 8901 2345');
  assert.equal(badan.copies.at(-1).value, '12.345.678.9-012.345'); // dua arah
  assert.match(badan.note, /bantuan baca, bukan format resmi/);
  const pribadi = parseNpwp('3171015708450001');
  assert.equal(pribadi.kind, '16-nik');
  assert.match(pribadi.note, /NIK KTP itu sendiri/);
  assert.match(pribadi.note, /PMK 136\/2023/);
});

test('NPWP parsial/kelebihan digit ditandai persis, tanpa digit pemeriksa', () => {
  assert.equal(parseNpwp('123').kind, 'parsial');
  const lebih = parseNpwp('123456789012345678');
  assert.equal(lebih.kind, 'lebih');
  assert.match(lebih.note, /kelebihan 2 digit/);
  assert.equal(group4444('3171011708450001'), '3171 0117 0845 0001');
});

test('KK sintetis: wilayah + tanggal penerbitan + urut; janggal ditolak', () => {
  const r = parseKk('3171011708450001');
  assert.equal(r.valid, true, r.summary);
  assert.equal(r.display, '3171 0117 0845 0001');
  assert.match(segOf(r, 'terbit').title, /17 Agustus/);
  assert.equal(segOf(parseKk('3171013213450001'), 'terbit').state, 'bad');
  assert.equal(segOf(parseKk('9999991708450001'), 'provinsi').state, 'bad');
  assert.match(parseKk('3171').summary, /4 dari 16 digit/);
});

test('privasi konstruksi: nol storage/console/fetch di tool KAR-6', () => {
  for (const f of ['src/components/tools/PembacaNikTool.astro',
    'src/components/tools/FormatNpwpKkTool.astro',
    'src/lib/karier-pipeline/nik-npwp-kk.ts']) {
    const src = readFileSync(join(root, f), 'utf8');
    assert.ok(!/localStorage|sessionStorage|indexedDB|console\.|fetch\(|XMLHttpRequest|sendBeacon/.test(src), f);
  }
});

test('registry KAR-6: keywords=tags spec, FAQ 5, seoTitle, total 246', () => {
  const files = readdirSync(join(root, 'src/content/tools')).filter((f) => f.endsWith('.json'));
  assert.equal(files.length, jumlahTool(), 'total tool dinamis dari registry');
  const nik = JSON.parse(readFileSync(join(root, 'src/content/tools/pembaca-nik.json'), 'utf8'));
  const fk = JSON.parse(readFileSync(join(root, 'src/content/tools/format-npwp-kk.json'), 'utf8'));
  for (const d of [nik, fk]) {
    assert.deepEqual(d.keywords, d.tags);
    assert.equal(d.faq.length, 5);
    assert.equal(d.category, 'Karier & Administrasi Indonesia');
    assert.equal(d.compiler, 'js');
  }
  assert.deepEqual(nik.keywords, ['nik', 'cek nik', 'arti nik', 'struktur nik', 'kode wilayah nik', 'tanggal lahir dari nik', 'nomor ktp']);
  assert.deepEqual(fk.keywords, ['npwp', 'format npwp', 'nomor npwp', 'nomor kk', 'kartu keluarga', '16 digit']);
  assert.equal(nik.seoTitle, 'Pembaca Struktur NIK — Urai Kode Wilayah & Tanggal Lahir (Format Saja)');
  assert.equal(nik.title, 'Pembaca Struktur NIK');
  assert.equal(fk.seoTitle, 'Format NPWP & Nomor KK — Rapikan dan Validasi Digit, Tanpa Upload');
  assert.equal(fk.title, 'Pemformat NPWP & Nomor KK');
});

test('gradien + glyph KAR-6 bebas tabrakan dua arah', () => {
  for (const slug of ['pembaca-nik', 'format-npwp-kk']) {
    assert.ok(GLYPHS[slug]?.length > 40, `glyph ${slug}`);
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

test('pencarian palet: kueri kepala KAR-6 posisi 0', () => {
  assert.equal(paletteSearch('pembaca struktur nik')[0]?.slug, 'pembaca-nik');
  assert.equal(paletteSearch('cek nik')[0]?.slug, 'pembaca-nik');
  assert.equal(paletteSearch('format npwp')[0]?.slug, 'format-npwp-kk');
  assert.equal(paletteSearch('nomor kk')[0]?.slug, 'format-npwp-kk');
});

test('pencarian wasm: kueri kepala KAR-6 posisi 0', async () => {
  const { createRequire } = await import('node:module');
  const { writeFileSync } = await import('node:fs');
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-search-kar6-${process.pid}.cjs`;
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
  assert.equal(search('pembaca struktur nik')[0]?.id, 'pembaca-nik');
  assert.equal(search('cek nik')[0]?.id, 'pembaca-nik');
  assert.equal(search('format npwp')[0]?.id, 'format-npwp-kk');
  assert.equal(search('nomor kk')[0]?.id, 'format-npwp-kk');
});
