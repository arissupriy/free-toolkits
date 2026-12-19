import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatXml, minifyXml, formatYaml, minifyYaml, xmlKeYaml, yamlKeXml, deteksiFormat } from '../src/lib/xml-yaml.ts';

test('format XML indent + deklarasi + atribut', () => {
  const r = formatXml('<?xml version="1.0"?><toko><buku id="1"><judul>X</judul></buku></toko>');
  assert.ok(r.ok);
  assert.match(r.keluaran, /<\?xml/);
  assert.match(r.keluaran, /\n {2}<buku id="1">/);
  assert.match(r.keluaran, /<judul>X<\/judul>/);
});

test('error XML menunjuk baris yang benar', () => {
  const r = formatXml('<a>\n  <b>\n</a>');
  assert.equal(r.ok, false);
  assert.equal(r.galat.baris, 3);
  assert.match(r.galat.pesan, /tidak cocok/);
  assert.equal(formatXml('<a><b></b>').ok, false);
  assert.equal(formatXml('teks saja').ok, false);
});

test('minify XML + CDATA', () => {
  assert.equal(minifyXml('<a>  <b x="1">halo</b>  </a>').keluaran, '<a><b x="1">halo</b></a>');
  assert.match(formatXml('<a><![CDATA[<bukan tag>]]></a>').keluaran, /&lt;bukan tag&gt;/);
});

test('YAML format/minify + error berbaris', () => {
  const r = formatYaml('nama: toko\nitem:\n    - buku\n    - pena\n');
  assert.ok(r.ok);
  assert.match(r.keluaran, / {2}- buku/);
  assert.match(minifyYaml('a: 1\nb: [1, 2]\n').keluaran, /\{ a: 1/);
  const buruk = formatYaml('a: [1,\n b: }');
  assert.equal(buruk.ok, false);
  assert.ok(buruk.galat.baris >= 1);
});

test('konversi XML<->YAML (@atribut, array) + deteksi', () => {
  const y = xmlKeYaml('<toko><buku id="1">X</buku><buku id="2">Y</buku></toko>');
  assert.ok(y.ok);
  assert.match(y.keluaran, /"@id": '1'|@id: '1'|"@id": "1"/);
  const x = yamlKeXml('toko:\n  buku:\n    - "@id": "1"\n      "#text": X\n');
  assert.match(x.keluaran, /<buku id="1">X<\/buku>/);
  assert.equal(deteksiFormat('  <a/>'), 'xml');
  assert.equal(deteksiFormat('a: 1'), 'yaml');
});
