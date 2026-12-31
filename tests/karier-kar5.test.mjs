// Tes Node Sprint KAR-5: gabung-berkas-lamaran (urutan saran, nomor
// halaman daftar isi fixture, sampul, perakitan PDF + gambar A4 +
// rotasi, klasifikasi error terenkripsi/rusak, anggaran kompres) +
// checklist-dokumen-seleksi (dataset freeze U-6 berlabel sumber,
// progres, kedaluwarsa, tenggat, .ics valid, ekspor teks/PDF) +
// registry/gradien/glyph/pencarian dua jalur.
// Jalankan: node --test tests/karier-kar5.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument } from 'pdf-lib';

import {
  DOC_KINDS, guessKind, suggestedOrder, tocEntries, totalPages,
  estimateBytes, coverBlocks, coverPageCount, classifyPdfError,
  assemblePdf, compressBudgetPerPage, jpegsToPdf,
} from '../src/lib/karier-pipeline/gabung-berkas.ts';
import {
  SELECTIONS, selectionById, progress, expiryState, daysUntil,
  buildIcs, checklistText, checklistBlocks,
} from '../src/lib/karier-pipeline/checklist-seleksi.ts';
import { renderA4Pdf } from '../src/lib/karier-pipeline/a4.ts';
import { TOOL_GRADIENTS, CATEGORY_GRADIENTS } from '../src/lib/categories.ts';
import { GLYPHS } from '../src/lib/glyphs.ts';
import { searchTerms } from '../src/lib/search-terms.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const item = (id, kind, pages = 1, size = 100_000, extra = {}) =>
  ({ id, name: `${kind}-${id}.pdf`, kind, type: 'pdf', pages, size, rotation: 0, ...extra });

test('gabung: urutan saran spec + stabil untuk jenis sama', () => {
  const acak = [item(1, 'ktp'), item(2, 'ijazah'), item(3, 'sertifikat'), item(4, 'surat-lamaran'),
    item(5, 'pas-foto'), item(6, 'cv'), item(7, 'transkrip'), item(8, 'sertifikat'), item(9, 'lainnya')];
  assert.deepEqual(suggestedOrder(acak).map((i) => i.id), [4, 6, 2, 7, 1, 5, 3, 8, 9]);
  assert.deepEqual(DOC_KINDS.map((k) => k.label),
    ['Surat Lamaran', 'CV', 'Ijazah', 'Transkrip', 'KTP', 'Pas Foto', 'Sertifikat', 'Lainnya']);
});

test('gabung: tebak jenis dari nama berkas, bawaan lainnya', () => {
  assert.equal(guessKind('Surat-Lamaran-Budi.pdf'), 'surat-lamaran');
  assert.equal(guessKind('CV_Budi.pdf'), 'cv');
  assert.equal(guessKind('scan-ijazah.jpg'), 'ijazah');
  assert.equal(guessKind('transkrip-nilai.pdf'), 'transkrip');
  assert.equal(guessKind('e-ktp.jpg'), 'ktp');
  assert.equal(guessKind('pasfoto-3x4.jpg'), 'pas-foto');
  assert.equal(guessKind('sertifikat-toefl.pdf'), 'sertifikat');
  assert.equal(guessKind('dokumen-acak.pdf'), 'lainnya');
});

test('gabung: nomor halaman daftar isi fixture + total + error dilewati', () => {
  const items = [item(1, 'surat-lamaran', 1), item(2, 'cv', 2), item(3, 'ijazah', 1),
    item(4, 'ktp', 0, 0, { error: 'rusak' }), item(5, 'sertifikat', 3)];
  const toc = tocEntries(items, 1); // 1 halaman sampul
  assert.deepEqual(toc.map((t) => [t.label, t.startPage, t.pages]), [
    ['Surat Lamaran', 2, 1], ['CV', 3, 2], ['Ijazah', 5, 1], ['Sertifikat', 6, 3],
  ]);
  assert.equal(totalPages(items, 1), 8);
  assert.equal(totalPages(items, 0), 7);
  // Urutan berubah -> nomor dihitung ulang.
  const dibalik = tocEntries([...items].reverse(), 1);
  assert.equal(dibalik[0].label, 'Sertifikat');
  assert.equal(dibalik[0].startPage, 2);
});

test('gabung: meter perkiraan ukuran + target MB membatasi', () => {
  const items = [item(1, 'cv', 1, 2_000_000), item(2, 'ijazah', 1, 3_000_000)];
  assert.equal(estimateBytes(items, false, null), 5_000_000);
  assert.ok(estimateBytes(items, true, null) > 5_000_000);
  assert.equal(estimateBytes(items, true, 2), 2 * 1048576);
});

test('gabung: sampul memuat nama, posisi, daftar isi bernomor', () => {
  const items = [item(1, 'surat-lamaran', 1), item(2, 'cv', 2)];
  const blocks = coverBlocks('Budi Contoh', 'Staf Administrasi', tocEntries(items, 1));
  const text = blocks.map((b) => b.text ?? '').join('\n');
  assert.match(text, /BERKAS LAMARAN/);
  assert.match(text, /Budi Contoh/);
  assert.match(text, /Staf Administrasi/);
  assert.match(text, /1\. {2}Surat Lamaran — hlm\. 2/);
  assert.match(text, /2\. {2}CV — hlm\. 3–4/);
  assert.equal(coverPageCount('Budi Contoh', 'Staf', items), 1);
});

test('gabung: klasifikasi error terenkripsi vs rusak', () => {
  assert.match(classifyPdfError(new Error('Input PDF is encrypted')), /terenkripsi/);
  assert.match(classifyPdfError(Object.assign(new Error('x'), { name: 'PasswordException' })), /terenkripsi/);
  assert.match(classifyPdfError(new Error('Invalid PDF structure')), /rusak atau bukan PDF/);
});

async function fixturePdf(pages) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([595.28, 841.89]);
  return doc.save();
}
// JPEG 1x1 valid.
const JPG_1PX = new Uint8Array(Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AvwH/2Q==',
  'base64',
));

test('gabung: rakit PDF sampul + salin halaman + gambar A4 + rotasi', async () => {
  const surat = item(1, 'surat-lamaran', 1);
  const cv = item(2, 'cv', 2);
  const ktp = { ...item(3, 'ktp', 1), type: 'image', rotation: 90 };
  const bytes = await assemblePdf([
    { item: surat, bytes: await fixturePdf(1) },
    { item: cv, bytes: await fixturePdf(2) },
    { item: ktp, bytes: JPG_1PX, imageType: 'jpg' },
  ], { cover: true, name: 'Budi Contoh', position: 'Staf Administrasi' });
  const out = await PDFDocument.load(bytes);
  assert.equal(out.getPageCount(), 1 + 1 + 2 + 1);
  const imagePage = out.getPage(4);
  assert.ok(Math.abs(imagePage.getWidth() - 595.28) < 1, 'gambar jadi halaman A4');
  // Tanpa sampul: halaman persis jumlah masukan.
  const bare = await assemblePdf([
    { item: cv, bytes: await fixturePdf(2) },
  ], { cover: false, name: '', position: '' });
  assert.equal((await PDFDocument.load(bare)).getPageCount(), 2);
  // Rotasi kartu PDF ditambahkan ke rotasi halaman sumber.
  const rotated = await assemblePdf([
    { item: { ...surat, rotation: 90 }, bytes: await fixturePdf(1) },
  ], { cover: false, name: '', position: '' });
  assert.equal((await PDFDocument.load(rotated)).getPage(0).getRotation().angle, 90);
});

test('gabung: anggaran kompres per halaman + PDF dari JPEG raster', async () => {
  assert.equal(compressBudgetPerPage(5, 10), Math.floor(5 * 1048576 / 10));
  assert.ok(compressBudgetPerPage(0.5, 100) >= 12_000);
  const bytes = await jpegsToPdf([JPG_1PX, JPG_1PX], 'Hasil kompres');
  assert.equal((await PDFDocument.load(bytes)).getPageCount(), 2);
});

test('checklist: freeze U-6 — terverifikasi berlabel resmi, PPPK/LPDP generik', () => {
  assert.deepEqual(SELECTIONS.map((s) => s.id), ['cpns', 'pppk', 'snpmb', 'lpdp', 'lamaran-umum', 'skck']);
  for (const id of ['cpns', 'snpmb', 'skck']) {
    const sel = selectionById(id);
    assert.equal(sel.verified, true, id);
    assert.match(sel.sourceUrl, /^https:\/\//, id);
    assert.equal(sel.checkedDate, id === 'snpmb' ? '2026-12-30' : '2026-12-13', id);
  }
  // SNPMB 2027: jadwal + ketentuan peserta resmi tayang; kalimat biaya masih berlabel 2026 (opsi A).
  const snpmb = selectionById('snpmb');
  assert.match(snpmb.season, /UTBK-SNBT 2027/);
  assert.match(snpmb.note, /20–29 Apr 2027/);
  assert.match(snpmb.note, /Ketentuan peserta 2027 sudah tayang resmi/);
  assert.match(snpmb.note, /lulus SNBP 2027\/2026\/2025 tidak dapat mengikuti SNBT 2027/);
  assert.equal(snpmb.items.length, 7);
  assert.match(snpmb.items.find((i) => i.id === 'snpmb-biaya').detail, /masih berlabel UTBK-SNBT 2026/);
  assert.equal(snpmb.validUntil, '2027-04-06');
  for (const id of ['pppk', 'lpdp', 'lamaran-umum']) {
    const sel = selectionById(id);
    assert.equal(sel.verified, false, id);
    assert.match(sel.note + sel.sourceLabel, /generik|Belum|bukan/i, id);
  }
  // Fakta CPNS 2026 terverifikasi resmi ikut dibekukan, bukan daftar lama.
  const cpnsText = selectionById('cpns').items.map((i) => i.title + i.detail).join(' ');
  assert.match(cpnsText, /transkrip/i);
  assert.match(cpnsText, /ijazah tidak perlu diunggah/i);
  assert.match(selectionById('cpns').note, /pas foto dan ijazah tidak lagi wajib diunggah/i);
  assert.match(selectionById('skck').items.map((i) => i.title).join(' '), /4×6 latar merah, 6 lembar/);
  // Setiap butir beraksi menautkan tool yang benar-benar ada.
  const slugs = new Set(readdirSync(join(root, 'src/content/tools')).map((f) => f.replace(/\.json$/, '')));
  for (const sel of SELECTIONS) {
    assert.ok(sel.items.length >= 5, sel.id);
    for (const it of sel.items) {
      if (it.action) assert.ok(slugs.has(it.action.href.replace('/tools/', '').replace('/', '')), it.action.href);
    }
  }
});

test('checklist: progres, kedaluwarsa, hitung mundur tenggat', () => {
  const items = selectionById('cpns').items;
  assert.deepEqual(progress(items, []), { done: 0, total: items.length, pct: 0 });
  const half = progress(items, items.slice(0, 3).map((i) => i.id));
  assert.equal(half.done, 3);
  assert.equal(half.pct, Math.round(3 / items.length * 100));
  assert.equal(expiryState(selectionById('cpns'), '2026-12-13'), 'ok');
  assert.equal(expiryState(selectionById('snpmb'), '2026-12-30'), 'ok');
  assert.equal(expiryState(selectionById('snpmb'), '2027-04-07'), 'expired');
  assert.equal(expiryState(selectionById('pppk'), '2026-12-13'), 'unverified');
  assert.equal(daysUntil('2026-12-21', '2026-12-13'), 8);
  assert.equal(daysUntil('2026-12-13', '2026-12-13'), 0);
  assert.equal(daysUntil('2026-12-10', '2026-12-13'), -3);
});

test('checklist: .ics valid + ekspor teks + blok PDF', async () => {
  const ics = buildIcs({
    title: 'Tenggat CPNS 2026 — checklist dokumen', deadlineISO: '2026-12-21',
    description: 'Sisa: Transkrip; Surat gabungan', uid: 'checklist-cpns-2026-12-21@free-toolkits',
    nowISO: '2026-12-13T02:40:00.000Z',
  });
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261221/);
  assert.match(ics, /DTEND;VALUE=DATE:20261222/);
  assert.match(ics, /TRIGGER:-P1D/);
  assert.match(ics, /END:VCALENDAR\r\n$/);
  const sel = selectionById('skck');
  const checked = new Set([sel.items[0].id]);
  const text = checklistText(sel, sel.items, checked, '2026-12-20');
  assert.match(text, /\[x\] Fotokopi KTP/);
  assert.match(text, /\[ \] Fotokopi Kartu Keluarga/);
  assert.match(text, /skck\.polri\.go\.id/);
  assert.match(text, /pengumuman resmi selalu menjadi acuan utama/);
  const pdf = await renderA4Pdf(checklistBlocks(sel, sel.items, checked, '2026-12-20'));
  assert.equal((await PDFDocument.load(pdf)).getPageCount(), 1);
});

test('registry KAR-5: keywords=tags, FAQ 5, seoTitle spec, kategori', () => {
  for (const slug of ['gabung-berkas-lamaran', 'checklist-dokumen-seleksi']) {
    const d = JSON.parse(readFileSync(join(root, 'src/content/tools', slug + '.json'), 'utf8'));
    assert.deepEqual(d.keywords, d.tags, slug);
    assert.equal(d.faq.length, 5, slug);
    assert.equal(d.category, 'Karier & Administrasi Indonesia', slug);
    assert.equal(d.component, slug, slug);
    assert.equal(d.compiler, 'js', slug);
    assert.ok(d.howTo.length >= 3, slug);
  }
  const gabung = JSON.parse(readFileSync(join(root, 'src/content/tools/gabung-berkas-lamaran.json'), 'utf8'));
  assert.equal(gabung.seoTitle, 'Gabung Berkas Lamaran Jadi Satu PDF — Urut, Rapi, Tanpa Upload');
  assert.equal(gabung.title, 'Gabung Berkas Lamaran');
  const cl = JSON.parse(readFileSync(join(root, 'src/content/tools/checklist-dokumen-seleksi.json'), 'utf8'));
  assert.equal(cl.seoTitle, 'Checklist Dokumen CPNS, PPPK, SNPMB — Centang & Pantau Progres');
  assert.equal(cl.title, 'Checklist Dokumen Seleksi');
});

test('gradien + glyph KAR-5 bebas tabrakan dua arah', () => {
  for (const slug of ['gabung-berkas-lamaran', 'checklist-dokumen-seleksi']) {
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

test('pencarian palet: kueri kepala KAR-5 posisi 0', () => {
  assert.equal(paletteSearch('gabung berkas lamaran')[0]?.slug, 'gabung-berkas-lamaran');
  assert.equal(paletteSearch('checklist dokumen')[0]?.slug, 'checklist-dokumen-seleksi');
  assert.equal(paletteSearch('syarat cpns')[0]?.slug, 'checklist-dokumen-seleksi');
});

test('pencarian wasm: kueri kepala KAR-5 posisi 0', async () => {
  const { createRequire } = await import('node:module');
  const { writeFileSync } = await import('node:fs');
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-search-kar5-${process.pid}.cjs`;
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
  assert.equal(search('gabung berkas lamaran')[0]?.id, 'gabung-berkas-lamaran');
  assert.equal(search('checklist dokumen seleksi')[0]?.id, 'checklist-dokumen-seleksi');
  assert.equal(search('syarat cpns')[0]?.id, 'checklist-dokumen-seleksi');
});
