import test from 'node:test';
import assert from 'node:assert/strict';
import { regexEscape, regexSplit, regexExtract, sqlMinify, rot13, stripHtml,
  tambahNomorBaris, hapusNomorBaris, persentil, waktuRelatifId, formatDurasiId,
  durasiKeIso8601, iso8601KeDurasiMs, komisiBertingkat, gajiJamKeTahunan,
  gajiTahunanKeJam, conversionRate, warnaAcak } from '../src/lib/wave-f-modes.ts';

test('regex escape/split/extract', () => {
  assert.equal(regexEscape('a.b*c'), 'a\\.b\\*c');
  assert.deepEqual(regexSplit('a1b22c', '\\d+'), ['a', 'b', 'c']);
  assert.deepEqual(regexExtract('x=1 y=22', '=(\\d+)'), ['1', '22']);
});
test('sql minify menjaga string, buang komentar', () => {
  assert.equal(sqlMinify("SELECT  a, b -- komentar\nFROM t WHERE x = 'a -- b' /* x */ AND y=1"),
    "SELECT a,b FROM t WHERE x='a -- b' AND y=1");
});
test('rot13 bolak-balik, strip html, nomor baris', () => {
  assert.equal(rot13(rot13('Halo Dunia 123')), 'Halo Dunia 123');
  assert.equal(rot13('Halo'), 'Unyb');
  assert.equal(stripHtml('<p>Halo <b>dunia</b></p><script>alert(1)</script>'),
    'Halo dunia');
  assert.equal(hapusNomorBaris(tambahNomorBaris('a\nb')), 'a\nb');
});
test('persentil P50/P90 interpolasi', () => {
  const v = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  assert.equal(persentil(v, 50), 5.5);
  assert.equal(persentil(v, 90), 9.1);
  assert.equal(persentil(v, 10), 1.9);
});
test('waktu relatif, durasi, ISO-8601', () => {
  const kini = 1_700_000_000_000;
  assert.equal(waktuRelatifId(kini - 2 * 3600e3, kini), '2 jam yang lalu');
  assert.equal(waktuRelatifId(kini + 3 * 86400e3, kini), '3 hari lagi');
  assert.equal(formatDurasiId(90061000), '1 hari 1 jam 1 menit');
  assert.equal(durasiKeIso8601(90061000), 'P1DT1H1M1S');
  assert.equal(iso8601KeDurasiMs('P1DT1H1M1S'), 90061000);
  assert.equal(iso8601KeDurasiMs('bukan'), null);
});
test('bisnis: komisi bertingkat, gaji, conversion', () => {
  const k = komisiBertingkat(150_000_000, [
    { batas: 0, persen: 5 }, { batas: 100_000_000, persen: 10 }]);
  assert.equal(k.total, 5_000_000 + 5_000_000);
  assert.equal(gajiJamKeTahunan(50000), 50000 * 40 * 52);
  assert.equal(Math.round(gajiTahunanKeJam(gajiJamKeTahunan(50000))), 50000);
  assert.equal(conversionRate(25, 1000), 2.5);
});
test('warna acak format hex', () => {
  assert.match(warnaAcak(() => 0.5), /^#[0-9a-f]{6}$/);
});
