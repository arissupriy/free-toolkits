import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hitungPpn, parseRupiah, formatRupiah } from '../src/lib/ppn.ts';

test('non-mewah belum PPN: 12% x 11/12 = efektif 11%', () => {
  const r = hitungPpn(100_000_000, 'belum', 'non-mewah');
  assert.equal(Math.round(r.dpp), 91_666_667);
  assert.equal(Math.round(r.ppn), 11_000_000);
  assert.equal(Math.round(r.total), 111_000_000);
  assert.ok(Math.abs(r.efektif - 11) < 1e-9);
});

test('mewah belum PPN: DPP penuh efektif 12%', () => {
  const r = hitungPpn(100_000_000, 'belum', 'mewah');
  assert.equal(r.dpp, 100_000_000);
  assert.equal(r.ppn, 12_000_000);
  assert.equal(r.total, 112_000_000);
});

test('sudah termasuk PPN dibalik persis (non-mewah & mewah)', () => {
  const a = hitungPpn(111_000_000, 'termasuk', 'non-mewah');
  assert.equal(Math.round(a.hargaJual), 100_000_000);
  assert.equal(Math.round(a.ppn), 11_000_000);
  const b = hitungPpn(112_000_000, 'termasuk', 'mewah');
  assert.equal(Math.round(b.hargaJual), 100_000_000);
  assert.equal(Math.round(b.ppn), 12_000_000);
});

test('tarif kustom + parse/format rupiah', () => {
  const r = hitungPpn(1_000_000, 'belum', 'kustom', 10);
  assert.equal(r.ppn, 100_000);
  assert.equal(parseRupiah('Rp1.500.000'), 1500000);
  assert.equal(parseRupiah('abc'), 0);
  assert.equal(formatRupiah(1500000), 'Rp1.500.000');
  assert.ok(r.langkah.length >= 4);
});
