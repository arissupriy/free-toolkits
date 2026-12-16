// Tes Node Sprint KAR-3: cv-ats (paginasi + indikator meluber,
// pencocokan kata kunci hadir/hilang, cek format jujur, teks PDF
// terekstrak memuat nama + pengalaman fixture, surat dari profil,
// registry keywords=tags/FAQ/gradien/glyph ter-audit).
// Jalankan: node --test tests/karier-kar3.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  CV_TEMPLATES, templateById, exampleCv, emptyCv,
  cvToBlocks, letterToBlocks, draftLetter, cvPlainText,
  matchKeywords, checkCv, previewPages, indonesianDate,
} from '../src/lib/karier-pipeline/cv-ats.ts';
import { renderA4Pdf } from '../src/lib/karier-pipeline/a4.ts';
import { TOOL_GRADIENTS, CATEGORY_GRADIENTS } from '../src/lib/categories.ts';
import { GLYPHS } from '../src/lib/glyphs.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { jumlahTool } from './helpers/aritmetika.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const klasik = templateById('klasik');

test('cv-ats: contoh terisi 1 halaman di 3 template ATS, visual berlabel bukan-ATS', () => {
  const d = exampleCv();
  assert.equal(CV_TEMPLATES.filter((t) => t.ats).length, 3);
  assert.equal(CV_TEMPLATES.filter((t) => !t.ats).length, 1);
  for (const t of CV_TEMPLATES.filter((x) => x.ats)) {
    assert.equal(previewPages(cvToBlocks(d, t), t).length, 1, t.id);
  }
  assert.match(templateById('visual').note, /Bukan untuk ATS/);
});

test('cv-ats: paginasi — CV sangat panjang meluber ke halaman 2+ (indikator)', () => {
  const d = exampleCv();
  d.experience[0].points = Array.from({ length: 40 }, (_, i) =>
    `Mengelola dokumen dan melayani pelanggan dengan teliti setiap hari kerja nomor ${i}`).join('\n');
  const pages = previewPages(cvToBlocks(d, klasik), klasik);
  assert.ok(pages.length >= 2, `halaman=${pages.length}`);
  const check = checkCv(d, klasik, pages.length).find((c) => c.id === 'halaman');
  assert.match(check.detail, /halaman/);
});

test('cv-ats: urutan kartu pengalaman = urutan tampil di blok', () => {
  const d = exampleCv();
  const before = cvToBlocks(d, klasik).map((b) => b.text ?? '').join('\n');
  assert.ok(before.indexOf('PT Contoh Sejahtera') < before.indexOf('Toko Contoh Mart'));
  d.experience.reverse();
  const after = cvToBlocks(d, klasik).map((b) => b.text ?? '').join('\n');
  assert.ok(after.indexOf('Toko Contoh Mart') < after.indexOf('PT Contoh Sejahtera'));
});

test('cv-ats: kata kunci lowongan hadir/hilang, kata henti dibuang', () => {
  const d = exampleCv();
  const kw = matchKeywords(
    'Dibutuhkan staf administrasi yang mahir Microsoft Excel, pengarsipan, dan layanan pelanggan. Pengalaman administrasi minimal 1 tahun, mampu bekerja dalam tim.',
    cvPlainText(d),
  );
  const by = Object.fromEntries(kw.map((k) => [k.term, k.present]));
  assert.equal(by['administrasi'], true);
  assert.equal(by['excel'], true);
  assert.equal(by['pengarsipan'], true);
  assert.equal(by['mahir'], false);
  assert.equal(by['yang'], undefined);
  assert.equal(by['pengalaman'], undefined); // kata henti lowongan
  assert.ok(kw.length <= 24);
});

test('cv-ats: cek format jujur — kontak kosong & template visual ditandai', () => {
  const kosong = checkCv(emptyCv(), klasik, 1);
  assert.equal(kosong.find((c) => c.id === 'kontak').ok, false);
  assert.equal(kosong.find((c) => c.id === 'ringkasan').ok, false);
  const visual = checkCv(exampleCv(), templateById('visual'), 1);
  assert.equal(visual.find((c) => c.id === 'format').ok, false);
  assert.match(visual.find((c) => c.id === 'format').detail, /bukan untuk ATS/);
  const bagus = checkCv(exampleCv(), klasik, 1);
  assert.ok(bagus.every((c) => c.ok), JSON.stringify(bagus.filter((c) => !c.ok)));
});

test('cv-ats: surat lamaran disusun dari profil yang sama', () => {
  const d = exampleCv();
  Object.assign(d.letter, draftLetter(d));
  assert.match(d.letter.opening, /Staf Administrasi/);
  assert.match(d.letter.opening, /PT Contoh Maju Bersama/);
  assert.match(d.letter.body, /PT Contoh Sejahtera/);
  const text = letterToBlocks(d, klasik).map((b) => b.text ?? '').join('\n');
  assert.match(text, /Sari Contoh Wulandari/); // nama dari profil
  assert.match(text, /0812-3456-7890/); // kontak dari profil
  assert.match(text, /Perihal: Lamaran Pekerjaan/);
  assert.equal(previewPages(letterToBlocks(d, klasik), klasik).length, 1);
});

test('cv-ats: tanggal Indonesia', () => {
  assert.equal(indonesianDate(new Date(2026, 11, 12)), '12 Desember 2026');
});

test('cv-ats: teks PDF terekstrak memuat nama + pengalaman fixture', async () => {
  const d = exampleCv();
  const bytes = await renderA4Pdf(cvToBlocks(d, klasik), {
    fontFamily: klasik.fontFamily, margin: klasik.margin, lineHeight: 1.42, title: 'CV fixture',
  });
  assert.ok(bytes.length > 1000 && bytes.length < 60_000, `bytes=${bytes.length}`);
  // Ekstraksi ala pdfjs di Node: pakai pdfjs-dist legacy build.
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: false }).promise;
  let text = '';
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    text += content.items.map((it) => it.str).join(' ');
  }
  assert.equal(doc.numPages, 1);
  assert.match(text, /Sari Contoh Wulandari/);
  assert.match(text, /Staf Administrasi/);
  assert.match(text, /PT Contoh Sejahtera/);
  assert.match(text, /Microsoft Excel/);
});

test('registry KAR-3: cv-ats keywords=tags identik, FAQ spec, kategori benar, total 246', () => {
  const e = JSON.parse(readFileSync(join(root, 'src/content/tools/cv-ats.json'), 'utf8'));
  assert.equal(e.category, 'Karier & Administrasi Indonesia');
  assert.equal(e.compiler, 'js');
  assert.deepEqual(e.keywords, e.tags);
  assert.deepEqual(e.keywords, ['cv ats', 'buat cv', 'cv online', 'surat lamaran', 'surat lamaran kerja', 'template cv', 'cv fresh graduate', 'lamaran kerja']);
  assert.equal(e.seoTitle, 'Buat CV ATS & Surat Lamaran Online Gratis — Tanpa Watermark, Tanpa Upload');
  assert.ok(e.faq.length >= 4);
  for (const f of e.faq) { assert.ok(f.q.length > 10 && f.a.length > 30, f.q); }
  assert.ok(e.howTo.length >= 3);
  assert.ok(GLYPHS['cv-ats'], 'glyph cv-ats');
  const files = readdirSync(join(root, 'src/content/tools')).filter((f) => f.endsWith('.json'));
  assert.equal(files.length, jumlahTool(), 'total tool dinamis dari registry');
});

test('gradien cv-ats bebas tabrakan dua arah vs semua pasangan terdaftar', () => {
  const pair = TOOL_GRADIENTS['cv-ats'];
  assert.ok(pair, 'gradien cv-ats terdaftar');
  const key = pair.join('>');
  const rev = [...pair].reverse().join('>');
  for (const [slug, g] of Object.entries(TOOL_GRADIENTS)) {
    if (slug === 'cv-ats') continue;
    assert.notEqual(g.join('>'), key, `tabrakan searah ${slug}`);
    assert.notEqual(g.join('>'), rev, `tabrakan berbalik ${slug}`);
  }
  for (const [cat, g] of Object.entries(CATEGORY_GRADIENTS)) {
    assert.notEqual(g.join('>'), key, `tabrakan kategori ${cat}`);
    assert.notEqual(g.join('>'), rev, `tabrakan kategori berbalik ${cat}`);
  }
});

test('pencarian palet: "cv ats" dan "surat lamaran" posisi 0 = cv-ats', () => {
  const registry = readdirSync(join(root, 'src/content/tools')).filter((f) => f.endsWith('.json'))
    .map((f) => ({ slug: f.replace(/\.json$/, ''), ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
  const palette = (query) => {
    const q = query.toLowerCase();
    return registry.map((t) => {
      const title = t.title.toLowerCase();
      const score = title.startsWith(q) ? 3 : title.includes(q) ? 2
        : (searchTerms(t.keywords, t.tags).join(' ') + ' ' + t.category).toLowerCase().includes(q) ? 1 : 0;
      return { slug: t.slug, score, title: t.title };
    }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  };
  assert.equal(palette('cv ats')[0]?.slug, 'cv-ats');
  assert.equal(palette('surat lamaran')[0]?.slug, 'cv-ats');
});

test('pencarian wasm: "cv ats" dan "surat lamaran" posisi 0 = cv-ats', async () => {
  const { createRequire } = await import('node:module');
  const { writeFileSync } = await import('node:fs');
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-search-kar3-${process.pid}.cjs`;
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
  assert.equal(search('cv ats')[0]?.id, 'cv-ats');
  assert.equal(search('surat lamaran')[0]?.id, 'cv-ats');
});
