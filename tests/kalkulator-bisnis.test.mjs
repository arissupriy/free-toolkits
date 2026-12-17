// Tes Kalkulator Bisnis (Wave C2): BEP, ROI/ROAS, metrik iklan, margin.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  breakEven, labaPada, roiPersen, roas, metrikIklan,
  marginDariMarkup, markupDariMargin, hargaDariMargin, parseAngkaID,
} from '../src/lib/kalkulator-bisnis.ts';

test('break-even warung kopi: unit, rupiah, kontribusi', () => {
  // tetap 6jt, harga 18rb, variabel 9rb -> kontribusi 9rb -> 666,67 unit
  const r = breakEven({ biayaTetap: 6_000_000, harga: 18_000, biayaVariabel: 9_000 });
  assert.equal(r.kontribusi, 9_000);
  assert.equal(r.marginKontribusiPersen, 50);
  assert.ok(Math.abs(r.unitEksak - 666.6667) < 0.001);
  assert.equal(r.unit, 667);
  assert.ok(Math.abs(r.rupiah - 12_000_000) < 1);
  assert.ok(labaPada({ biayaTetap: 6_000_000, harga: 18_000, biayaVariabel: 9_000 }, 667) >= 0);
  assert.ok(labaPada({ biayaTetap: 6_000_000, harga: 18_000, biayaVariabel: 9_000 }, 666) < 0);
});

test('break-even mustahil bila harga <= biaya variabel', () => {
  assert.equal(breakEven({ biayaTetap: 1_000_000, harga: 10_000, biayaVariabel: 10_000 }), null);
  assert.equal(breakEven({ biayaTetap: 1_000_000, harga: 9_000, biayaVariabel: 10_000 }), null);
  assert.equal(breakEven({ biayaTetap: 0, harga: 0, biayaVariabel: 0 }), null);
});

test('ROI dan ROAS', () => {
  assert.equal(roiPersen(10_000_000, 13_500_000), 35);
  assert.equal(roiPersen(10_000_000, 8_000_000), -20);
  assert.equal(roiPersen(0, 5), null);
  assert.equal(roas(2_000_000, 9_000_000), 4.5);
  assert.equal(roas(0, 9_000_000), null);
});

test('metrik iklan lengkap dari corong', () => {
  const m = metrikIklan({ impresi: 100_000, klik: 2_500, konversi: 125, belanja: 1_250_000, pendapatan: 6_250_000 });
  assert.equal(m.ctrPersen, 2.5);
  assert.equal(m.cpm, 12_500);
  assert.equal(m.cpc, 500);
  assert.equal(m.cvrPersen, 5);
  assert.equal(m.cpa, 10_000);
  assert.equal(m.roas, 5);
  assert.equal(m.aov, 50_000);
  const kosong = metrikIklan({ impresi: 0, klik: 0, konversi: 0, belanja: 0, pendapatan: 0 });
  assert.deepEqual(Object.values(kosong), [null, null, null, null, null, null, null]);
});

test('margin <-> markup bolak-balik, harga dari margin', () => {
  assert.equal(marginDariMarkup(100), 50); // markup 100% = margin 50%
  assert.equal(markupDariMargin(50), 100);
  assert.ok(Math.abs(marginDariMarkup(25) - 20) < 1e-9);
  assert.equal(hargaDariMargin(9_000, 50), 18_000);
  assert.equal(markupDariMargin(100), null);
  assert.equal(hargaDariMargin(9_000, 100), null);
});

test('parse angka Indonesia', () => {
  assert.equal(parseAngkaID('Rp1.500.000'), 1_500_000);
  assert.equal(parseAngkaID('2,5jt'), 2_500_000);
  assert.equal(parseAngkaID('750rb'), 750_000);
  assert.equal(parseAngkaID('18000'), 18_000);
  assert.equal(parseAngkaID('bukan angka'), null);
  assert.equal(parseAngkaID(''), null);
});
