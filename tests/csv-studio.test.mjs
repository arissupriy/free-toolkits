// Tes Node CSV Studio: parse/deteksi delimiter, profil kolom, pembersihan,
// sortir/filter, histogram, agregasi, ekspor tersanitasi, data contoh.
// Jalankan: node --test tests/csv-studio.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  MAX_ROWS, SAMPLE_CSV, detectDelimiter, parseCsv, parseNumber, parseDateValue,
  isMissing, profileColumns, trimCells, dropEmptyRows, dropEmptyColumns,
  dedupeRows, fillMissingValue, fillMissingMedian, normalizeIdNumbers,
  sortRows, filterRows, histogram, numericValues, groupAggregate, toCsv, summarize,
} from '../src/lib/csv-studio.ts';

// ---------- Deteksi delimiter & parse ----------

test('detectDelimiter: koma, titik koma, tab, pipa', () => {
  assert.equal(detectDelimiter('a,b,c\n1,2,3\n4,5,6'), ',');
  assert.equal(detectDelimiter('a;b;c\n1;2;3\n4;5;6'), ';');
  assert.equal(detectDelimiter('a\tb\tc\n1\t2\t3'), '\t');
  assert.equal(detectDelimiter('a|b|c\n1|2|3'), '|');
});

test('detectDelimiter: delimiter di dalam kutip tidak dihitung', () => {
  assert.equal(detectDelimiter('nama;catatan\n"Budi, A.";ok\n"Sari, B.";ok'), ';');
});

test('parseCsv: field berkutip, kutip ganda, newline dalam kutip, CRLF', () => {
  const { headers, rows } = parseCsv('nama,catatan\r\n"Budi, A.","dia berkata ""halo"""\r\nSari,"baris1\nbaris2"\r\n');
  assert.deepEqual(headers, ['nama', 'catatan']);
  assert.deepEqual(rows, [['Budi, A.', 'dia berkata "halo"'], ['Sari', 'baris1\nbaris2']]);
});

test('parseCsv: BOM dibuang, header kosong diberi nama, baris ragged dipadatkan', () => {
  const { headers, rows } = parseCsv('\uFEFFa,,c\n1,2\n3,4,5,6');
  assert.deepEqual(headers, ['a', 'Kolom 2', 'c']);
  assert.deepEqual(rows, [['1', '2', ''], ['3', '4', '5']]);
});

test('parseCsv: tanpa header', () => {
  const { headers, rows, totalRows } = parseCsv('1,2\n3,4', { hasHeader: false });
  assert.deepEqual(headers, ['Kolom 1', 'Kolom 2']);
  assert.equal(rows.length, 2);
  assert.equal(totalRows, 2);
});

test('parseCsv: cap baris jujur — truncated + totalRows, tidak menyimpan lebih', () => {
  const text = 'a\n' + Array.from({ length: 10 }, (_, i) => String(i)).join('\n');
  const res = parseCsv(text, { maxRows: 3 });
  assert.equal(res.rows.length, 3);
  assert.equal(res.totalRows, 10);
  assert.equal(res.truncated, true);
  assert.equal(MAX_ROWS, 200_000);
});

test('parseCsv: teks kosong', () => {
  const res = parseCsv('');
  assert.deepEqual(res.headers, []);
  assert.deepEqual(res.rows, []);
});

// ---------- Angka & tanggal ----------

test('parseNumber format ID: 1.234,56 → 1234.56, 12.500 → 12500, Rp dibuang', () => {
  assert.equal(parseNumber('1.234,56'), 1234.56);
  assert.equal(parseNumber('12.500'), 12500);
  assert.equal(parseNumber('Rp 1.020.000'), 1020000);
  assert.equal(parseNumber('85.000'), 85000);
  assert.equal(parseNumber('-1.234,5'), -1234.5);
  assert.equal(parseNumber('3,14'), 3.14);
  assert.equal(parseNumber('42'), 42);
});

test('parseNumber mode internasional: 1,234.56 → 1234.56, 12.500 → 12.5', () => {
  assert.equal(parseNumber('1,234.56', { idFormat: false }), 1234.56);
  assert.equal(parseNumber('12.500', { idFormat: false }), 12.5);
  assert.equal(parseNumber('1,234', { idFormat: false }), 1234);
});

test('parseNumber: bukan angka → null', () => {
  for (const s of ['', 'abc', '12a', '1.2.3,4,5', '--5', '1 000']) {
    assert.equal(parseNumber(s), null, JSON.stringify(s));
  }
});

test('parseDateValue: ISO & Indonesia, tanggal mustahil ditolak', () => {
  assert.equal(parseDateValue('2026-12-17').toISOString().slice(0, 10), '2026-12-17');
  assert.equal(parseDateValue('17/12/2026').toISOString().slice(0, 10), '2026-12-17');
  assert.equal(parseDateValue('02-12-2026').toISOString().slice(0, 10), '2026-12-02');
  assert.equal(parseDateValue('31/02/2026'), null);
  assert.equal(parseDateValue('bukan tanggal'), null);
});

test('isMissing: kosong, strip, N/A, null', () => {
  for (const s of ['', '  ', '-', 'N/A', 'n/a', 'NULL']) assert.equal(isMissing(s), true, s);
  assert.equal(isMissing('0'), false);
});

// ---------- Profil kolom ----------

test('profileColumns: inferensi tipe, missing %, unik, statistik numerik, top', () => {
  const headers = ['Kota', 'Total', 'Tanggal', 'Terbayar'];
  const rows = [
    ['Solo', '1.000', '01/12/2026', 'ya'],
    ['Solo', '2.000', '02/12/2026', 'tidak'],
    ['', '3.000', '03/12/2026', 'ya'],
    ['Bogor', '', '04/12/2026', 'ya'],
  ];
  const [kota, total, tanggal, terbayar] = profileColumns(headers, rows);
  assert.equal(kota.type, 'text');
  assert.equal(kota.missing, 1);
  assert.equal(kota.missingPct, 25);
  assert.equal(kota.unique, 2);
  assert.deepEqual(kota.top[0], { value: 'Solo', count: 2, pct: 50 });

  assert.equal(total.type, 'number');
  assert.equal(total.numeric.min, 1000);
  assert.equal(total.numeric.max, 3000);
  assert.equal(total.numeric.mean, 2000);
  assert.equal(total.numeric.median, 2000);
  assert.equal(total.numeric.sum, 6000);

  assert.equal(tanggal.type, 'date');
  assert.deepEqual(tanggal.dateRange, { min: '2026-12-01', max: '2026-12-04' });
  assert.equal(terbayar.type, 'bool');
});

test('profileColumns: kolom campuran di bawah ambang 90% jadi teks', () => {
  const [p] = profileColumns(['X'], [['1'], ['2'], ['tiga'], ['empat']]);
  assert.equal(p.type, 'text');
  assert.equal(p.numeric, null);
});

// ---------- Pembersihan ----------

const dirty = () => ({
  headers: [' Nama ', 'Kota', 'Kosong'],
  rows: [
    [' Budi  Santoso ', 'Solo', ''],
    ['', '', ''],
    ['Budi Santoso', 'Solo', ''],
    ['Budi Santoso', 'Solo', ''],
    ['Sari', '', ''],
  ],
});

test('trimCells + dropEmptyRows/Columns + dedupeRows', () => {
  let t = trimCells(dirty());
  assert.deepEqual(t.headers, ['Nama', 'Kota', 'Kosong']);
  assert.equal(t.rows[0][0], 'Budi Santoso');
  assert.ok(t.changed >= 2);

  t = dropEmptyRows(t);
  assert.equal(t.changed, 1);
  assert.equal(t.rows.length, 4);

  const noCol = dropEmptyColumns(t);
  assert.deepEqual(noCol.headers, ['Nama', 'Kota']);
  assert.equal(noCol.changed, 1);

  const deduped = dedupeRows(noCol);
  assert.equal(deduped.changed, 2);
  assert.deepEqual(deduped.rows, [['Budi Santoso', 'Solo'], ['Sari', '']]);
});

test('fillMissingValue & fillMissingMedian (hanya kolom numerik)', () => {
  const filled = fillMissingValue({ headers: ['A'], rows: [['x'], [''], ['-']] }, '—');
  assert.deepEqual(filled.rows, [['x'], ['—'], ['—']]);
  assert.equal(filled.changed, 2);

  const med = fillMissingMedian({
    headers: ['Harga', 'Kota'],
    rows: [['10.000'], ['20.000'], [''], ['40.000']],
  });
  // median dari 10000,20000,40000 = 20000, ditulis polos
  assert.equal(med.rows[2][0], '20000');
  assert.equal(med.changed, 1);
});

test('normalizeIdNumbers: 1.234,56 → 1234.56, teks tak disentuh', () => {
  const res = normalizeIdNumbers({
    headers: ['Total', 'Produk'],
    rows: [['1.234,56', 'Kopi 200g'], ['Rp 12.500', 'Gula'], ['42', 'Teh']],
  });
  assert.deepEqual(res.rows, [['1234.56', 'Kopi 200g'], ['12500', 'Gula'], ['42', 'Teh']]);
  assert.equal(res.changed, 2);
});

// ---------- Sortir, filter, grafik, agregasi ----------

test('sortRows: numerik sadar format ID, kosong selalu di bawah', () => {
  const rows = [['9.000'], [''], ['100.000'], ['20.000']];
  assert.deepEqual(sortRows(rows, 0, 1).map((r) => r[0]), ['9.000', '20.000', '100.000', '']);
  assert.deepEqual(sortRows(rows, 0, -1).map((r) => r[0]), ['100.000', '20.000', '9.000', '']);
});

test('filterRows: semua kolom & kolom tertentu, case-insensitive', () => {
  const rows = [['Kopi', 'Solo'], ['Teh', 'Bogor'], ['kopi susu', 'Solo']];
  assert.equal(filterRows(rows, 'KOPI').length, 2);
  assert.equal(filterRows(rows, 'solo', 0).length, 0);
  assert.equal(filterRows(rows, 'solo', 1).length, 2);
  assert.equal(filterRows(rows, '  ').length, 3);
});

test('histogram: bin merata, nilai maks masuk bin terakhir, konstan 1 bin', () => {
  const bins = histogram([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5);
  assert.equal(bins.length, 5);
  assert.equal(bins.reduce((a, b) => a + b.count, 0), 11);
  assert.equal(bins[4].count, 3); // 8, 9, 10
  assert.deepEqual(histogram([7, 7, 7]), [{ from: 7, to: 7, count: 3 }]);
  assert.deepEqual(histogram([]), []);
});

test('groupAggregate: sum/avg/count per kategori, urut menurun', () => {
  const rows = [
    ['Minuman', '1.000'], ['Camilan', '500'], ['Minuman', '3.000'], ['Camilan', ''], ['', '250'],
  ];
  assert.deepEqual(groupAggregate(rows, 0, 1, 'sum'), [
    { key: 'Minuman', value: 4000, count: 2 },
    { key: 'Camilan', value: 500, count: 2 },
    { key: '(kosong)', value: 250, count: 1 },
  ]);
  assert.equal(groupAggregate(rows, 0, 1, 'avg')[0].value, 2000);
  assert.equal(groupAggregate(rows, 0, null, 'count')[0].value, 2);
  assert.deepEqual(numericValues(rows, 1), [1000, 500, 3000, 250]);
});

// ---------- Ekspor & ringkasan ----------

test('toCsv: quoting RFC 4180 + sanitasi formula, angka sah utuh', () => {
  const out = toCsv({
    headers: ['Nama', 'Catatan'],
    rows: [['Budi, A.', '=SUM(A1:A9)'], ['Sari', '-5'], ['Tono', 'dia "halo"'], ['Rina', '  @cmd']],
  });
  const lines = out.split('\r\n');
  assert.equal(lines[0], 'Nama,Catatan');
  assert.equal(lines[1], `"Budi, A.",'=SUM(A1:A9)`);
  assert.equal(lines[2], 'Sari,-5');
  assert.equal(lines[3], 'Tono,"dia ""halo"""');
  assert.equal(lines[4], `Rina,'  @cmd`);
  assert.ok(out.endsWith('\r\n'));
});

test('toCsv: delimiter titik koma', () => {
  assert.equal(toCsv({ headers: ['a', 'b'], rows: [['1', 'x;y']] }, ';'), 'a;b\r\n1;"x;y"\r\n');
});

test('summarize: memuat dimensi, tipe, dan statistik', () => {
  const table = parseCsv(SAMPLE_CSV);
  const text = summarize(table, profileColumns(table.headers, table.rows));
  assert.match(text, /24 baris × 8 kolom/);
  assert.match(text, /Total \(angka\)/);
  assert.match(text, /Kategori \(teks\)/);
});

// ---------- Data contoh UMKM ----------

test('SAMPLE_CSV: delimiter ; terdeteksi, profil & pembersihan masuk akal', () => {
  const table = parseCsv(SAMPLE_CSV);
  assert.equal(table.delimiter, ';');
  assert.equal(table.rows.length, 24);
  assert.deepEqual(table.headers, ['Tanggal', 'Produk', 'Kategori', 'Kota', 'Qty', 'Harga Satuan', 'Total', 'Terbayar']);

  const profiles = profileColumns(table.headers, table.rows);
  const byName = Object.fromEntries(profiles.map((p) => [p.name, p]));
  assert.equal(byName.Tanggal.type, 'date');
  assert.equal(byName.Total.type, 'number');
  assert.equal(byName.Total.numeric.max, 2250000);
  assert.equal(byName.Terbayar.type, 'bool');
  assert.equal(byName.Qty.missing, 1);
  assert.equal(byName.Kota.missing, 1);

  // Ada 1 baris duplikat persis untuk demo dedupe.
  assert.equal(dedupeRows(table).changed, 1);
  // Agregasi per kategori menghasilkan Minuman sebagai teratas.
  const agg = groupAggregate(table.rows, 2, 6, 'sum');
  assert.equal(agg[0].key, 'Minuman');
});

import { splitColumn, mergeColumns, findReplace, renameColumn, pieSlices, CHART_TYPES, AGGREGATE_OPS } from '../src/lib/csv-studio.ts';
test('Wave F: chart 6x5 + operasi kolom', () => {
  const tabel = { headers: ['Kota', 'Nama Lengkap', 'Total'],
    rows: [['Solo', 'Budi Santoso', '100'], ['Solo', 'Ani Wijaya', '300'], ['Jakarta', 'Citra Lestari', '200']] };
  test('6 tipe grafik, 5 agregasi termasuk min/max', () => {
    assert.equal(CHART_TYPES.length, 6);
    assert.deepEqual(AGGREGATE_OPS, ['count', 'sum', 'avg', 'min', 'max']);
    const min = groupAggregate(tabel.rows, 0, 2, 'min', {});
    assert.equal(min.find((x) => x.key === 'Solo').value, 100);
    const max = groupAggregate(tabel.rows, 0, 2, 'max', {});
    assert.equal(max.find((x) => x.key === 'Solo').value, 300);
  });
  test('split lalu merge kolom bolak-balik', () => {
    const pecah = splitColumn(tabel, 1, ' ');
    assert.deepEqual(pecah.headers, ['Kota', 'Nama Lengkap 1', 'Nama Lengkap 2', 'Total']);
    assert.equal(pecah.rows[0][1], 'Budi');
    const gabung = mergeColumns(pecah, 1, 2, ' ', 'Nama Lengkap');
    assert.deepEqual(gabung.headers, tabel.headers);
    assert.equal(gabung.rows[0][1], 'Budi Santoso');
  });
  test('find-replace teks + regex + pola rusak berlabel', () => {
    assert.equal(findReplace(tabel, 0, 'Solo', 'Surakarta').rows[0][0], 'Surakarta');
    assert.equal(findReplace(tabel, 1, '\\s+', '-').changed, 0);
    assert.equal(findReplace(tabel, 1, '\\s+', '-', true).rows[0][1], 'Budi-Santoso');
    assert.throws(() => findReplace(tabel, 0, '(', 'x', true), /tidak sah/);
  });
  test('rename + pie slices persen dan sudut', () => {
    assert.equal(renameColumn(tabel, 2, 'Total (Rp)').headers[2], 'Total (Rp)');
    const s = pieSlices([{ label: 'A', value: 75 }, { label: 'B', value: 25 }, { label: 'C', value: -5 }]);
    assert.equal(s.length, 2);
    assert.equal(s[0].pct, 75);
    assert.ok(Math.abs(s[1].endAngle - (Math.PI * 1.5)) < 1e-9);
  });
});
