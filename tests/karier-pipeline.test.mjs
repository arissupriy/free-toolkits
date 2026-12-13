// Tes Node fondasi bersama Kategori 13 (Sprint KAR-1):
// src/lib/karier-pipeline/target-kb.ts (binary-search kualitas ke
// jendela min-maks KB, encoder terinjeksi) dan a4.ts (model blok,
// paginasi, render PDF teks pdf-lib; teks terekstrak pdfjs).
// Jalankan: node --test tests/karier-pipeline.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { encodeToWindow, READABILITY_QUALITY } from '../src/lib/karier-pipeline/target-kb.ts';
import { A4, layoutA4, renderA4Pdf, sanitizeWinAnsi } from '../src/lib/karier-pipeline/a4.ts';
import { CATEGORY_GRADIENTS, CATEGORY_INTROS, categorySlug } from '../src/lib/categories.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KB = 1024;

// Encoder fixture deterministik: ukuran naik monoton terhadap
// kualitas dan skala (mirip JPEG/WebP nyata secara kualitatif).
const fixtureEncoder = (baseBytes) => async (quality, scale) => {
  const size = Math.round(baseBytes * scale * scale * (0.15 + 0.85 * quality * quality));
  return { size, payload: { quality, scale, size } };
};

// ===== target-kb =====

test('target-kb: jendela 80-200 KB tercapai pada fixture', async () => {
  const r = await encodeToWindow(fixtureEncoder(900 * KB), { minBytes: 80 * KB, maxBytes: 200 * KB });
  assert.equal(r.status, 'in-window');
  assert.ok(r.size >= 80 * KB && r.size <= 200 * KB, `size=${r.size}`);
  assert.equal(r.payload.size, r.size);
  assert.ok(r.attempts <= 12, `attempts=${r.attempts}`);
});

test('target-kb: kualitas dimaksimalkan di bawah batas atas', async () => {
  // base 300 KB: q=1 -> 300 KB > 200; hasil harus dekat batas atas,
  // bukan berhenti di kualitas rendah yang sekadar masuk jendela.
  const r = await encodeToWindow(fixtureEncoder(300 * KB), { minBytes: 80 * KB, maxBytes: 200 * KB });
  assert.equal(r.status, 'in-window');
  assert.ok(r.size > 180 * KB, `size=${r.size} terlalu jauh dari batas atas`);
});

test('target-kb: mustahil di bawah min dilaporkan, bukan diam-diam', async () => {
  // Gambar mungil: kualitas maksimum pun di bawah 80 KB.
  const r = await encodeToWindow(fixtureEncoder(40 * KB), { minBytes: 80 * KB, maxBytes: 200 * KB });
  assert.equal(r.status, 'below-min');
  assert.ok(r.size < 80 * KB);
  assert.equal(r.quality, 1); // usaha terbesar yang mungkin
  assert.equal(r.scale, 1);
});

test('target-kb: penurunan dimensi bertahap menyelamatkan gambar besar', async () => {
  // base 4 MB: kualitas minimum di skala 1 masih > 200 KB,
  // harus turun skala sampai masuk jendela.
  const r = await encodeToWindow(fixtureEncoder(4 * 1024 * KB), { minBytes: 80 * KB, maxBytes: 200 * KB });
  assert.equal(r.status, 'in-window');
  assert.ok(r.scale < 1, `scale=${r.scale}`);
  assert.ok(r.size >= 80 * KB && r.size <= 200 * KB);
});

test('target-kb: mustahil di atas maks dilaporkan dengan hasil terkecil', async () => {
  const r = await encodeToWindow(fixtureEncoder(60 * 1024 * KB), { minBytes: 80 * KB, maxBytes: 200 * KB });
  assert.equal(r.status, 'above-max');
  assert.ok(r.size > 200 * KB);
  assert.ok(r.scale <= 0.3, `scale=${r.scale} belum turun sampai lantai`);
});

test('target-kb: peringatan keterbacaan saat kualitas di bawah ambang', async () => {
  // Jendela sempit memaksa kualitas rendah.
  const r = await encodeToWindow(fixtureEncoder(900 * KB), { minBytes: 130 * KB, maxBytes: 140 * KB });
  assert.equal(r.status, 'in-window');
  assert.ok(r.quality < READABILITY_QUALITY, `quality=${r.quality}`);
  assert.equal(r.lowQuality, true);
  const ok = await encodeToWindow(fixtureEncoder(210 * KB), { minBytes: 80 * KB, maxBytes: 200 * KB });
  assert.equal(ok.lowQuality, false);
});

test('target-kb: jendela tidak valid ditolak', async () => {
  await assert.rejects(() => encodeToWindow(fixtureEncoder(KB), { minBytes: 200 * KB, maxBytes: 80 * KB }), RangeError);
  await assert.rejects(() => encodeToWindow(fixtureEncoder(KB), { minBytes: 0, maxBytes: 80 * KB }), RangeError);
});

// ===== a4: layout murni =====

const measure = (text, size) => text.length * size * 0.5; // monospace fixture

test('a4: ukuran halaman A4 dalam pt', () => {
  assert.ok(Math.abs(A4.width - 595.28) < 0.1);
  assert.ok(Math.abs(A4.height - 841.89) < 0.1);
});

test('a4: paginasi teks panjang meluber ke halaman berikutnya', () => {
  const para = Array.from({ length: 60 }, (_, i) => `Paragraf nomor ${i + 1} berisi kalimat pengalaman kerja yang cukup panjang untuk membungkus beberapa baris pada lebar A4.`).join('\n\n');
  const pages = layoutA4([{ kind: 'heading', text: 'Riwayat Pengalaman' }, { kind: 'paragraph', text: para }], { measure });
  assert.ok(pages.length >= 2, `pages=${pages.length}`);
  for (const page of pages) {
    for (const line of page.lines) {
      assert.ok(line.y >= A4.margin - 1 && line.y <= A4.height - A4.margin + 1, `y=${line.y} di luar area teks`);
      assert.ok(line.x >= A4.margin - 1);
    }
  }
  const allText = pages.flatMap((p) => p.lines.map((l) => l.text)).join(' ');
  assert.match(allText, /Paragraf nomor 1\b/);
  assert.match(allText, /Paragraf nomor 60\b/);
});

test('a4: kata lebih panjang dari lebar baris dipecah, tidak meluber', () => {
  const long = 'x'.repeat(400);
  const pages = layoutA4([{ kind: 'paragraph', text: long }], { measure });
  const contentWidth = A4.width - 2 * A4.margin;
  for (const line of pages[0].lines) {
    assert.ok(measure(line.text, line.size) <= contentWidth + 1, `baris ${line.text.length} char meluber`);
  }
  assert.equal(pages[0].lines.map((l) => l.text).join(''), long);
});

test('a4: blok kosong menghasilkan satu halaman kosong', () => {
  const pages = layoutA4([], { measure });
  assert.equal(pages.length, 1);
  assert.equal(pages[0].lines.length, 0);
});

test('a4: sanitizeWinAnsi memetakan tanda baca pintar, membuang yang tak terdukung', () => {
  assert.equal(sanitizeWinAnsi('“Halo” — dunia…'), '"Halo" - dunia...');
  assert.equal(sanitizeWinAnsi('emoji 😀 hilang'), 'emoji  hilang');
  assert.equal(sanitizeWinAnsi('KTP élan'), 'KTP élan'); // Latin-1 dipertahankan
});

// ===== a4: render PDF + ekstrak teks pdfjs =====

test('a4: PDF teks asli, terekstrak pdfjs, paginasi nyata', async () => {
  const blocks = [
    { kind: 'heading', text: 'Budi Santoso', align: 'center' },
    { kind: 'paragraph', text: 'Staf administrasi berpengalaman di Jakarta.', align: 'center' },
    { kind: 'rule' },
    { kind: 'heading', text: 'Pengalaman Kerja' },
    ...Array.from({ length: 40 }, (_, i) => ({
      kind: 'paragraph',
      text: `Posisi ${i + 1}: mengelola arsip dan surat-menyurat kantor dengan rapi selama bertahun-tahun.`,
    })),
  ];
  const bytes = await renderA4Pdf(blocks, { pageNumbers: true });
  assert.ok(bytes.length > 1000);
  assert.equal(new TextDecoder().decode(bytes.slice(0, 5)), '%PDF-');

  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: false }).promise;
  assert.ok(doc.numPages >= 2, `numPages=${doc.numPages}`);
  let text = '';
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const vp = page.getViewport({ scale: 1 });
    assert.ok(Math.abs(vp.width - A4.width) < 1 && Math.abs(vp.height - A4.height) < 1);
    const tc = await page.getTextContent();
    text += tc.items.map((it) => it.str).join(' ') + '\n';
  }
  assert.match(text, /Budi Santoso/);
  assert.match(text, /Pengalaman Kerja/);
  assert.match(text, /Posisi 40/);
  assert.match(text, /1 \/ \d+/); // nomor halaman
});

test('a4: font times untuk surat resmi tetap terekstrak', async () => {
  const bytes = await renderA4Pdf(
    [{ kind: 'paragraph', text: 'Dengan hormat, bersama surat ini kami sampaikan permohonan izin.' }],
    { fontFamily: 'times' },
  );
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: false }).promise;
  const tc = await (await doc.getPage(1)).getTextContent();
  assert.match(tc.items.map((it) => it.str).join(' '), /permohonan izin/);
});

// ===== shell kategori =====

test('shell kategori: gradien + intro terdaftar, slug sesuai rencana', () => {
  assert.deepEqual(CATEGORY_GRADIENTS['Karier & Administrasi Indonesia'], ['#0284c7', '#0f766e']);
  assert.equal(categorySlug('Karier & Administrasi Indonesia'), 'karier-administrasi-indonesia');
  const intro = CATEGORY_INTROS['Karier & Administrasi Indonesia'];
  assert.ok(Array.isArray(intro) && intro.length === 2 && intro.every((p) => p.length > 80));
  // Belum ada tool kategori ini di registry (tampil bersama KAR-2).
  const registry = readFileSync(join(root, 'src/content.config.ts'), 'utf8');
  assert.ok(registry.length > 0);
});
