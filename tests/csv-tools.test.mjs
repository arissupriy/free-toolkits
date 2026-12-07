// Tes Node Sprint ARC-4 (Kategori 6): trio CSV #91/#92/#93.
// Jalankan: node --test tests/csv-tools.test.mjs
// Mencakup: bukti cakupan escapeFormulae Papa 5.7.1 per varian,
// sanitasi ekspor situs, RFC 4180, deteksi encoding, model Worker
// (anggaran → mode pratinjau), dedupe multi-kolom, skema merger,
// dan parse streaming fixture ≥500k baris dengan waktu terukur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import Papa from 'papaparse';

import {
  PAPA_ESCAPE_FORMULAE_RE, isPlainNumber, cellNeedsSanitize, sanitizeCell, sanitizeRow,
} from '../src/lib/csv-pipeline/sanitize.ts';
import { detectEncoding } from '../src/lib/csv-pipeline/encoding.ts';
import { buildParseConfig, serializeChunk } from '../src/lib/csv-pipeline/serialize.ts';
import { CsvModel } from '../src/lib/csv-pipeline/model.ts';
import { buildKey, createDeduper } from '../src/lib/csv-pipeline/dedupe.ts';
import { planMerge, normalizeHeaderName } from '../src/lib/csv-pipeline/merge-schema.ts';

const parseText = (text, opts = {}) => {
  const rows = [];
  const errors = [];
  Papa.parse(text, {
    ...buildParseConfig({ delimiter: '', encoding: 'UTF-8', header: false }),
    ...opts,
    chunk: (res) => { rows.push(...res.data); errors.push(...res.errors); },
  });
  return { rows, errors };
};

// ---------- Bukti cakupan escapeFormulae Papa 5.7.1 ----------
// Ini menguji PERILAKU PAKET TERPASANG — putusannya adalah dasar
// keputusan lapisan sanitasi situs (lihat sanitize.ts).

const papaExport = (cell) => Papa.unparse([[cell]], { escapeFormulae: true, header: false, newline: '\r\n' });

test('papa escapeFormulae: awalan ASCII = + - @ tertangkap', () => {
  for (const cell of ['=1+1', '+1+1', '-1+1', '@SUM(A1)']) {
    assert.ok(papaExport(cell).includes(`'${cell}`), `Papa harus memberi awalan ' pada ${JSON.stringify(cell)}`);
  }
});

test('papa escapeFormulae: awalan Tab & CR tertangkap', () => {
  for (const cell of ['\t=1+1', '\r=1+1']) {
    assert.ok(papaExport(cell).includes(`'${cell}`), `Papa harus menangkap ${JSON.stringify(cell)}`);
  }
});

test('papa escapeFormulae: varian full-width LOLOS (tidak disanitasi Papa)', () => {
  for (const cell of ['＝1+1', '＋1+1', '－1+1', '＠SUM(A1)']) {
    const out = papaExport(cell);
    assert.ok(!out.includes(`'${cell}`), `Papa TIDAK boleh mengklaim menangkap ${JSON.stringify(cell)} — keluaran: ${JSON.stringify(out)}`);
    assert.ok(!PAPA_ESCAPE_FORMULAE_RE.test(cell));
  }
});

test('papa escapeFormulae: run spasi sebelum = LOLOS dari Papa', () => {
  const cell = '  =1+1';
  assert.ok(!papaExport(cell).includes(`'${cell}`));
});

test('papa escapeFormulae: string numerik sah "-5" ikut diberi awalan (positif palsu Papa)', () => {
  // Seluruh model situs adalah string (dynamicTyping mati), jadi
  // Papa tidak bisa membedakan "-5" angka dari "-5…" formula.
  assert.ok(papaExport('-5').includes(`'-5`));
});

// ---------- Sanitasi ekspor situs ----------

test('sanitasi situs: semua varian OWASP + full-width tertangkap', () => {
  const variants = ['=1+1', '+cmd', '-2+3', '@SUM(A1)', '\t=1+1', '\r@cmd', '＝1+1', '＋1+1', '－1+1', '＠SUM(A1)', '  =1+1', ' \t@cmd'];
  for (const cell of variants) {
    assert.equal(cellNeedsSanitize(cell), true, JSON.stringify(cell));
    assert.equal(sanitizeCell(cell), `'${cell}`);
  }
});

test('sanitasi situs: numerik sah TIDAK rusak', () => {
  const numerics = ['-5', '+3.14', '0', '42', '-0.5', '1e5', '-1.5E-3', '1.234.567,89', '1,234,567.89', '1234,56', ' -5 ', '1000000'];
  for (const cell of numerics) {
    assert.equal(isPlainNumber(cell.trim()), true, JSON.stringify(cell));
    assert.equal(cellNeedsSanitize(cell), false, JSON.stringify(cell));
    assert.equal(sanitizeCell(cell), cell);
  }
});

test('sanitasi situs: teks biasa & formula-lookalike non-numerik', () => {
  assert.equal(cellNeedsSanitize('halo'), false);
  assert.equal(cellNeedsSanitize('a=b'), false);
  assert.equal(cellNeedsSanitize(''), false);
  assert.equal(cellNeedsSanitize('-5+5'), true); // bukan angka polos → formula
  assert.equal(cellNeedsSanitize('+62-812-3456'), true); // mirip telepon tapi berawalan + dan bukan angka polos
  assert.deepEqual(sanitizeRow(['=x', 'aman', '-7']), ["'=x", 'aman', '-7']);
});

test('ekspor tersanitasi: parse ulang tidak menghasilkan sel formula', () => {
  const rows = [['=1+1', 'nama', '＠cmd'], ['-5', '  =SUM(A1)', 'biasa']];
  const text = serializeChunk(rows, { delimiter: ',', withHeader: true, header: ['=hdr', 'kolom', 'ket'] });
  const { rows: back } = parseText(text);
  assert.equal(back[0][0], "'=hdr");
  assert.equal(back[1][0], "'=1+1");
  assert.equal(back[1][2], "'＠cmd");
  assert.equal(back[2][0], '-5'); // numerik utuh
  assert.equal(back[2][1], "'  =SUM(A1)");
  for (const row of back) for (const cell of row) {
    // Invariant ekspor: tidak ada sel hasil yang masih dinilai
    // berbahaya oleh sanitasi situs (yang tersanitasi berawalan ',
    // numerik sah memang tidak disanitasi).
    assert.equal(cellNeedsSanitize(cell), false, `sel lolos sebagai formula: ${JSON.stringify(cell)}`);
  }
});

// ---------- RFC 4180 & deteksi delimiter (Jebakan 11) ----------

test('rfc4180: koma terquote, quote ganda, CRLF, newline dalam field', () => {
  const text = 'nama,alamat,catatan\r\n"Budi, S.","Jl. ""Merdeka"" No. 1","baris satu\nbaris dua"\r\nAni,Bandung,polos\r\n';
  const { rows, errors } = parseText(text);
  assert.equal(errors.filter((e) => e.code !== 'UndetectableDelimiter').length, 0);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[1], ['Budi, S.', 'Jl. "Merdeka" No. 1', 'baris satu\nbaris dua']);
  assert.deepEqual(rows[2], ['Ani', 'Bandung', 'polos']);
});

test('delimiter: titik koma, tab, dan pipa terdeteksi otomatis', () => {
  const semi = parseText('a;b;c\n1;2;3\n4;5;6');
  assert.equal(semi.rows[0].length, 3);
  const tab = parseText('a\tb\tc\n1\t2\t3\n4\t5\t6');
  assert.equal(tab.rows[0].length, 3);
  const pipe = parseText('a|b|c\n1|2|3\n4|5|6');
  assert.equal(pipe.rows[0].length, 3);
  let delim = '';
  Papa.parse('a;b;c\n1;2;3', { delimiter: '', chunk: (r) => { delim = r.meta.delimiter; } });
  assert.equal(delim, ';');
});

// ---------- Encoding ----------

const utf16 = (text, le) => {
  const bytes = [];
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (le) bytes.push(c & 0xff, c >> 8); else bytes.push(c >> 8, c & 0xff);
  }
  return new Uint8Array(bytes);
};

test('encoding: BOM UTF-8 / UTF-16LE / UTF-16BE terdeteksi', () => {
  assert.equal(detectEncoding(new Uint8Array([0xef, 0xbb, 0xbf, 0x61])).encoding, 'UTF-8');
  assert.equal(detectEncoding(new Uint8Array([0xff, 0xfe, 0x61, 0x00])).encoding, 'UTF-16LE');
  assert.equal(detectEncoding(new Uint8Array([0xfe, 0xff, 0x00, 0x61])).encoding, 'UTF-16BE');
});

test('encoding: UTF-16LE tanpa BOM terdeteksi dari pola NUL + ter-decode benar', () => {
  const body = utf16('nama;kota\nBudi;Jakarta\nAni;Bandung\nSari;Medan\nRudi;Surabaya\nDewi;Semarang\n', true);
  const det = detectEncoding(body);
  assert.equal(det.encoding, 'UTF-16LE');
  const text = new TextDecoder('utf-16le').decode(body);
  const { rows } = parseText(text);
  assert.deepEqual(rows[1], ['Budi', 'Jakarta']);
});

test('encoding: windows-1252 tanpa BOM terbaca benar', () => {
  // 0x93/0x94 = tanda kutip lengkung di windows-1252; tidak valid UTF-8.
  const bytes = new Uint8Array([0x6e, 0x61, 0x6d, 0x61, 0x0a, 0x93, 0x42, 0x75, 0x64, 0x69, 0x94, 0x0a]);
  const det = detectEncoding(bytes);
  assert.equal(det.encoding, 'windows-1252');
  const text = new TextDecoder('windows-1252').decode(bytes);
  assert.ok(text.includes('“Budi”'));
});

test('encoding: UTF-8 polos tanpa BOM terdeteksi sebagai UTF-8', () => {
  const bytes = new TextEncoder().encode('nama,kota\nBudi,José\n');
  assert.equal(detectEncoding(bytes).encoding, 'UTF-8');
});

// ---------- CsvModel: anggaran → mode pratinjau ----------

test('model: header dikonsumsi, baris data dihitung terpisah', () => {
  const m = new CsvModel({ hasHeader: true, budgetChars: 1e9, previewKeepRows: 5000 });
  m.addChunk([['id', 'nama'], ['1', 'Budi'], ['2', 'Ani']]);
  assert.deepEqual(m.columns, ['id', 'nama']);
  assert.equal(m.totalRows, 2);
  assert.equal(m.storedRows, 2);
  assert.equal(m.preview, false);
});

test('model: anggaran terlampaui → mode pratinjau, total tetap jujur', () => {
  const m = new CsvModel({ hasHeader: true, budgetChars: 60, previewKeepRows: 3 });
  const chunk = [['id', 'v']];
  for (let i = 0; i < 20; i++) chunk.push([String(i), 'abcdefghij']); // 10 char/baris
  m.addChunk(chunk);
  assert.equal(m.preview, true);
  assert.equal(m.totalRows, 20);
  assert.equal(m.storedRows, 3);
});

test('model: cari + filter mengandung/sama/regex + sortir numerik', () => {
  const m = new CsvModel({ hasHeader: true, budgetChars: 1e9, previewKeepRows: 5000 });
  m.addChunk([
    ['id', 'nama', 'skor'],
    ['1', 'Budi', '10'], ['2', 'ani', '2'], ['3', 'BUDI', '30'], ['4', 'Sari', '20'],
  ]);
  assert.equal(m.setView({ search: 'budi', filters: [], sort: null }).total, 2);
  assert.equal(m.setView({ search: '', filters: [{ col: 1, op: 'equals', value: 'ani' }], sort: null }).total, 1);
  assert.equal(m.setView({ search: '', filters: [{ col: 1, op: 'regex', value: '^b' }], sort: null }).total, 2);
  const bad = m.setView({ search: '', filters: [{ col: 1, op: 'regex', value: '([' }], sort: null });
  assert.ok(bad.regexError);
  const sorted = m.setView({ search: '', filters: [], sort: { col: 2, dir: 1 } });
  assert.equal(sorted.total, 4);
  assert.deepEqual(m.window(0, 4).rows.map((r) => r[2]), ['2', '10', '20', '30']); // numerik, bukan leksikal
});

test('model: statistik kolom (kosong + nilai teratas)', () => {
  const m = new CsvModel({ hasHeader: true, budgetChars: 1e9, previewKeepRows: 5000 });
  m.addChunk([['kota'], ['Jakarta'], [''], ['Jakarta'], ['Bandung'], ['Jakarta']]);
  const s = m.columnStats(0);
  assert.equal(s.empty, 1);
  assert.deepEqual(s.top[0], { value: 'Jakarta', count: 3 });
});

// ---------- Dedupe ----------

test('dedupe: kunci multi-kolom hitungan persis (mode value)', () => {
  const rows = [
    ['1', 'Budi', 'Jakarta'],
    ['2', 'Ani', 'Bandung'],
    ['1', 'Budi', 'Jakarta'], // duplikat persis baris 1 pada kunci (0,1)
    ['1', 'budi', 'Jakarta'], // kapital beda → bukan duplikat tanpa ignoreCase
    ['3', 'Budi', 'Jakarta'],
  ];
  const d = createDeduper([0, 1], { trim: false, ignoreCase: false, emptyKey: 'value' });
  assert.deepEqual(rows.map((r) => d.accept(r)), [true, true, false, true, true]);
  assert.equal(d.duplicates, 1);
  const d2 = createDeduper([0, 1], { trim: false, ignoreCase: true, emptyKey: 'value' });
  rows.forEach((r) => d2.accept(r));
  assert.equal(d2.duplicates, 2);
});

test('dedupe: trim & mode skip untuk kunci kosong', () => {
  assert.equal(buildKey(['  Budi '], [0], { trim: true, ignoreCase: false, emptyKey: 'value' }), 'Budi');
  assert.equal(buildKey([''], [0], { trim: false, ignoreCase: false, emptyKey: 'skip' }), null);
  const d = createDeduper([0], { trim: false, ignoreCase: false, emptyKey: 'skip' });
  assert.deepEqual([[''], [''], ['x'], ['x']].map((r) => d.accept(r)), [true, true, true, false]);
});

// ---------- Merger schema ----------

test('merger: union urutan kemunculan pertama + peta indeks benar', () => {
  const plan = planMerge(
    [{ name: 'a.csv', columns: ['id', 'nama', 'kota'] }, { name: 'b.csv', columns: ['nama', 'id', 'email'] }],
    'union', { trim: false, ignoreCase: false },
  );
  assert.deepEqual(plan.columns, ['id', 'nama', 'kota', 'email']);
  assert.deepEqual(plan.maps[0], [0, 1, 2, -1]);
  assert.deepEqual(plan.maps[1], [1, 0, -1, 2]);
  assert.equal(plan.dropped.length, 0);
});

test('merger: intersection membuang + mendaftar kolom tak bersama', () => {
  const plan = planMerge(
    [{ name: 'a.csv', columns: ['id', 'nama', 'kota'] }, { name: 'b.csv', columns: ['nama', 'id', 'email'] }],
    'intersection', { trim: false, ignoreCase: false },
  );
  assert.deepEqual(plan.columns, ['id', 'nama']);
  const droppedCols = plan.dropped.map((d) => `${d.file}:${d.column}`).sort();
  assert.deepEqual(droppedCols, ['a.csv:kota', 'b.csv:email']);
});

test('merger: normalisasi trim+case menyatukan header + melaporkan rename & tabrakan', () => {
  const plan = planMerge(
    [{ name: 'a.csv', columns: [' Nama ', 'ID'] }, { name: 'b.csv', columns: ['nama', 'id'] }],
    'union', { trim: true, ignoreCase: true },
  );
  assert.deepEqual(plan.columns, ['nama', 'id']);
  assert.ok(plan.renames.some((r) => r.file === 'a.csv' && r.from === ' Nama ' && r.to === 'nama'));
  const clash = planMerge(
    [{ name: 'a.csv', columns: ['Nama', 'nama '] }],
    'union', { trim: true, ignoreCase: true },
  );
  assert.deepEqual(clash.columns, ['nama']);
  assert.ok(clash.dropped.some((d) => d.reason.includes('bertubrukan')));
  assert.equal(normalizeHeaderName('  KoTa ', { trim: true, ignoreCase: true }), 'kota');
});

// ---------- Fixture besar: parse streaming ≥500k baris ----------

test('fixture besar: 500k baris streaming via chunk + model, waktu terukur', () => {
  const N = 500_000;
  const parts = ['id,nama,kota,skor\n'];
  for (let i = 0; i < N; i++) parts.push(`${i},Nama ${i},Kota ${i % 50},${i % 100}\n`);
  const text = parts.join('');
  const model = new CsvModel({ hasHeader: true, budgetChars: Number.MAX_SAFE_INTEGER, previewKeepRows: 5000 });
  let rowsSeen = 0;
  const t0 = performance.now();
  Papa.parse(text, {
    ...buildParseConfig({ delimiter: '', encoding: 'UTF-8', header: false }),
    chunk: (res) => { rowsSeen += res.data.length; model.addChunk(res.data, []); },
  });
  const elapsed = performance.now() - t0;
  console.log(`    [fixture] ${N} baris, ${(text.length / 1048576).toFixed(1)} MiB teks, parse+model ${elapsed.toFixed(0)} ms`);
  assert.equal(rowsSeen, N + 1);
  assert.equal(model.totalRows, N);
  assert.equal(model.preview, false);
  assert.ok(elapsed < 60_000, 'parse 500k baris harus jauh di bawah 60 dtk');
});
