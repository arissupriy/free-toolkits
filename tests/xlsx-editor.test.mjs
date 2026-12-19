// Tes Node Editor Excel XLSX: parse masukan sel, tampilan nilai/format,
// gaya ke CSS, nama sheet, dan roundtrip ExcelJS nyata (rumus + gaya +
// multi-sheet dipertahankan, fullCalcOnLoad).
// Jalankan: node --test tests/xlsx-editor.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  colLetter, parseCellInput, rawCellText, displayCellText, argbToCss,
  styleToCss, validateSheetName, exportName,
} from '../src/lib/xlsx-editor.ts';

test('colLetter: A..Z, AA, AZ, BA', () => {
  assert.equal(colLetter(1), 'A');
  assert.equal(colLetter(26), 'Z');
  assert.equal(colLetter(27), 'AA');
  assert.equal(colLetter(52), 'AZ');
  assert.equal(colLetter(53), 'BA');
});

test('parseCellInput: kosong, rumus, boolean, tanggal, escape apostrof', () => {
  assert.deepEqual(parseCellInput('  '), { kind: 'empty' });
  assert.deepEqual(parseCellInput('=SUM(B2:B5)'), { kind: 'formula', formula: 'SUM(B2:B5)' });
  assert.deepEqual(parseCellInput('TRUE'), { kind: 'boolean', value: true });
  const d = parseCellInput('2026-12-19');
  assert.equal(d.kind, 'date');
  assert.equal(d.value.toISOString().slice(0, 10), '2026-12-19');
  assert.deepEqual(parseCellInput("'00123"), { kind: 'text', value: '00123' });
});

test('parseCellInput: angka polos, Indonesia, kode nol tetap teks', () => {
  assert.deepEqual(parseCellInput('42'), { kind: 'number', value: 42 });
  assert.deepEqual(parseCellInput('3.5'), { kind: 'number', value: 3.5 });
  assert.deepEqual(parseCellInput('1.250.000'), { kind: 'number', value: 1250000 });
  assert.deepEqual(parseCellInput('1.250.000,50'), { kind: 'number', value: 1250000.5 });
  assert.deepEqual(parseCellInput('3,5'), { kind: 'number', value: 3.5 });
  assert.deepEqual(parseCellInput('00123'), { kind: 'text', value: '00123' });
  assert.deepEqual(parseCellInput('Kopi Arabika'), { kind: 'text', value: 'Kopi Arabika' });
});

test('rawCellText + displayCellText: rumus menampilkan nilai tersimpan', () => {
  const f = { formula: 'SUM(B2:B3)', result: 1500 };
  assert.equal(rawCellText(f), '=SUM(B2:B3)');
  assert.equal(displayCellText(f, '#,##0'), '1.500');
  assert.equal(displayCellText({ formula: 'A1*2' }), ''); // tanpa hasil tersimpan
  assert.equal(displayCellText(0.125, '0.00%'), '12,5%');
  assert.equal(displayCellText(1250000, '"Rp"#,##0'), 'Rp1.250.000');
  assert.equal(displayCellText(true), 'TRUE');
  assert.equal(displayCellText(null), '');
  assert.equal(rawCellText({ richText: [{ text: 'Halo ' }, { text: 'dunia' }] }), 'Halo dunia');
});

test('argbToCss + styleToCss', () => {
  assert.equal(argbToCss('FFFF0000'), '#ff0000');
  assert.equal(argbToCss('00FF0000'), null);
  assert.equal(argbToCss(undefined), null);
  const css = styleToCss(
    { bold: true, italic: true, size: 12, color: { argb: 'FF1F4E79' } },
    { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E2F3' } },
    { horizontal: 'center', wrapText: true },
  );
  assert.match(css, /font-weight:700/);
  assert.match(css, /background:#d9e2f3/);
  assert.match(css, /text-align:center/);
});

test('validateSheetName + exportName', () => {
  assert.equal(validateSheetName('Penjualan', ['Data']), null);
  assert.match(validateSheetName('', []), /kosong/);
  assert.match(validateSheetName('a'.repeat(32), []), /31/);
  assert.match(validateSheetName('a/b', []), /tidak boleh/);
  assert.match(validateSheetName('data', ['Data']), /sudah ada/);
  assert.equal(validateSheetName('Data', ['Data'], 'Data'), null);
  assert.equal(exportName('laporan.xlsx'), 'laporan-diedit.xlsx');
  assert.equal(exportName(''), 'workbook-diedit.xlsx');
});

test('roundtrip ExcelJS: multi-sheet, rumus, gaya, fullCalcOnLoad', async () => {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Penjualan');
  ws.getCell('A1').value = 'Produk';
  ws.getCell('A1').font = { bold: true };
  ws.getCell('B2').value = 1000;
  ws.getCell('B3').value = 500;
  ws.getCell('B4').value = { formula: 'SUM(B2:B3)', result: 1500 };
  wb.addWorksheet('Ringkasan').getCell('A1').value = 'Total';
  wb.calcProperties.fullCalcOnLoad = true;
  const buf = await wb.xlsx.writeBuffer();

  const wb2 = new ExcelJS.Workbook();
  await wb2.xlsx.load(buf);
  assert.deepEqual(wb2.worksheets.map((s) => s.name), ['Penjualan', 'Ringkasan']);
  const ws2 = wb2.getWorksheet('Penjualan');
  assert.equal(ws2.getCell('A1').value, 'Produk');
  assert.equal(ws2.getCell('A1').font.bold, true);
  assert.equal(ws2.getCell('B4').value.formula, 'SUM(B2:B3)');
  assert.equal(ws2.getCell('B4').value.result, 1500);
  // Sunting sel + tambah/hapus baris-kolom + sheet, ekspor lagi.
  ws2.getCell('B2').value = 2000;
  ws2.spliceRows(3, 0, ['Sisipan', 7]);
  ws2.spliceColumns(3, 0, ['Baru']);
  const baru = wb2.addWorksheet('Baru');
  baru.getCell('A1').value = 42;
  wb2.removeWorksheet(baru.id);
  const wb3 = new ExcelJS.Workbook();
  await wb3.xlsx.load(await wb2.xlsx.writeBuffer());
  assert.equal(wb3.getWorksheet('Penjualan').getCell('B2').value, 2000);
  assert.equal(wb3.worksheets.length, 2);
});
