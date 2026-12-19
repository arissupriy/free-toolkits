import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { draftValid, ringkasanDraft } from '../src/lib/pdf-autosave.ts';
const tool = readFileSync(new URL('../src/components/tools/EditPdfTool.astro', import.meta.url), 'utf8');
const privasi = readFileSync(new URL('../src/pages/privasi/index.astro', import.meta.url), 'utf8');
const home = readFileSync(new URL('../src/pages/index.astro', import.meta.url), 'utf8');

test('draftValid menerima draft sah, menolak rusak', () => {
  const sah = { versi: 1, nama: 'a.pdf', buffer: new ArrayBuffer(10),
    elemen: [{}], gambar: [], nilaiForm: {}, ratakan: false,
    halamanAktif: 1, disimpanPada: Date.now() };
  assert.equal(draftValid(sah), true);
  assert.match(ringkasanDraft(sah), /a\.pdf/);
  assert.equal(draftValid(null), false);
  assert.equal(draftValid({ ...sah, versi: 2 }), false);
  assert.equal(draftValid({ ...sah, buffer: new ArrayBuffer(2) }), false);
});
test('edit-pdf: prompt pulihkan, toggle, ganti teks jujur', () => {
  assert.match(tool, /data-ep-pulihkan/);
  assert.match(tool, /data-ep-autosave/);
  assert.match(tool, /Ganti teks \(visual\)/);
  assert.match(tool, /teks lama tetap tertanam/i);
  assert.match(tool, /tanpa reflow/i);
});
test('privasi + hapus riwayat mencakup draft', () => {
  assert.match(privasi, /draft autosave Edit PDF/);
  assert.match(home, /deleteDatabase\('free-toolkits-autosave'\)/);
});
