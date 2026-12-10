// RETRO-4: tokenizer sql/yaml/toml + model pohon JSON bersama.
// Murni Node — highlight.ts & tree-model.ts tanpa DOM.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { highlightCode } from '../src/lib/dev-pipeline/highlight.ts';
import {
  buildTree, parsePointer, resolvePointer, ancestorPaths,
  parseGoFields, parseTsFields, sqlClauses,
} from '../src/lib/dev-pipeline/tree-model.ts';

const strip = (html) => html.replace(/<[^>]+>/g, '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

describe('highlightCode sql/yaml/toml (RETRO-4)', () => {
  it('sql: keyword, string, angka, komentar terwarnai; teks utuh', () => {
    const sql = "SELECT id, nama FROM pengguna WHERE aktif = 1 AND kota = 'Jakarta' -- catatan\nORDER BY nama LIMIT 10;";
    const html = highlightCode(sql, 'sql');
    assert.equal(strip(html), sql);
    assert.match(html, /<span class="tok-kw">SELECT<\/span>/);
    assert.match(html, /<span class="tok-kw">FROM<\/span>/);
    assert.match(html, /<span class="tok-str">'Jakarta'<\/span>/);
    assert.match(html, /<span class="tok-num">1<\/span>/);
    assert.match(html, /<span class="tok-com">-- catatan<\/span>/);
  });
  it('sql: keyword kecil & multi-kata (LEFT JOIN, GROUP BY) dikenali', () => {
    const html = highlightCode('select * from t left join u on u.id = t.id group by t.id', 'sql');
    assert.match(html, /tok-kw">select</);
    assert.match(html, /tok-kw">left join</i);
    assert.match(html, /tok-kw">group by</i);
  });
  it('sql: string berisi keyword tidak diwarnai sebagai keyword; escape aman', () => {
    const html = highlightCode("SELECT '<b>from</b>' FROM t", 'sql');
    assert.equal(strip(html), "SELECT '<b>from</b>' FROM t");
    assert.doesNotMatch(html, /<b>/);
    assert.match(html, /tok-str">'&lt;b&gt;from&lt;\/b&gt;'/);
  });
  it('yaml: kunci, string, bool, angka, komentar, penanda dokumen', () => {
    const yaml = '---\nnama: Aris # pemilik\naktif: true\nskor: 9.5\ntema: "gelap"\n- item\n';
    const html = highlightCode(yaml, 'yaml');
    assert.equal(strip(html), yaml);
    assert.match(html, /<span class="tok-key">nama<\/span>/);
    assert.match(html, /<span class="tok-bool">true<\/span>/);
    assert.match(html, /<span class="tok-num">9\.5<\/span>/);
    assert.match(html, /<span class="tok-str">"gelap"<\/span>/);
    assert.match(html, /<span class="tok-com"># pemilik<\/span>/);
  });
  it('toml: tabel, kunci, string, bool, angka, komentar', () => {
    const toml = '# konfigurasi\njudul = "demo"\nversi = 2\naktif = true\n\n[server]\nhost = "localhost"\nport = 8080\n';
    const html = highlightCode(toml, 'toml');
    assert.equal(strip(html), toml);
    assert.match(html, /<span class="tok-key">\[server\]<\/span>/);
    assert.match(html, /<span class="tok-key">judul<\/span>/);
    assert.match(html, /<span class="tok-str">"demo"<\/span>/);
    assert.match(html, /<span class="tok-num">8080<\/span>/);
    assert.match(html, /<span class="tok-bool">true<\/span>/);
    assert.match(html, /<span class="tok-com"># konfigurasi<\/span>/);
  });
  it('json lama tetap: kunci vs string', () => {
    const html = highlightCode('{"a": "b", "n": 1}', 'json');
    assert.match(html, /tok-key">"a"</);
    assert.match(html, /tok-str">"b"/);
  });
});

describe('model pohon JSON (RETRO-4)', () => {
  const data = { nama: 'Aris', '@id': '1', bio: { '#text': 'Halo', '@lang': 'id' }, tag: ['a', 'b'], kosong: null, 'a/b': { '~x': 1 } };
  it('buildTree: path JSON Pointer, badge @attr/#text, hitungan anak', () => {
    const root = buildTree(data);
    assert.equal(root.path, '');
    assert.equal(root.kind, 'object');
    assert.equal(root.count, 6);
    const byKey = Object.fromEntries(root.children.map((c) => [c.key, c]));
    assert.equal(byKey['@id'].badge, '@attr');
    assert.equal(byKey['@id'].path, '/@id');
    assert.equal(byKey.bio.children.find((c) => c.key === '#text').badge, '#text');
    assert.equal(byKey.tag.kind, 'array');
    assert.equal(byKey.tag.children[1].path, '/tag/1');
    assert.equal(byKey.kosong.kind, 'null');
    assert.equal(byKey['a/b'].children[0].path, '/a~1b/~0x');
  });
  it('parsePointer/resolvePointer bolak-balik termasuk escape ~0 ~1', () => {
    assert.deepEqual(parsePointer(''), []);
    assert.deepEqual(parsePointer('/a~1b/~0x'), ['a/b', '~x']);
    assert.equal(resolvePointer(data, '/a~1b/~0x'), 1);
    assert.equal(resolvePointer(data, '/tag/0'), 'a');
    assert.equal(resolvePointer(data, '/tidak/ada'), undefined);
    assert.equal(resolvePointer(data, ''), data);
  });
  it('ancestorPaths untuk membuka node error yang terlipat', () => {
    assert.deepEqual(ancestorPaths('/bio/@lang'), ['', '/bio']);
    assert.deepEqual(ancestorPaths(''), []);
  });
  it('pratinjau nilai daun terpotong aman', () => {
    const root = buildTree({ s: 'x'.repeat(200) });
    assert.ok(root.children[0].preview.length <= 61);
  });
});

describe('tabel field→tipe dari kode hasil (RETRO-4)', () => {
  it('parseGoFields membaca struct + tag json + nomor baris', () => {
    const code = 'package main\n\ntype Root struct {\n\tID int64 `json:"id"`\n\tNama string `json:"nama"`\n\tAlamat struct {\n\t\tKota string `json:"kota"`\n\t} `json:"alamat"`\n\tTerakhirLogin any `json:"terakhirLogin"`\n}\n';
    const rows = parseGoFields(code);
    assert.deepEqual(rows.map((r) => [r.field, r.type]), [
      ['id', 'int64'], ['nama', 'string'], ['kota', 'string'], ['alamat', 'struct'], ['terakhirLogin', 'any'],
    ]);
    assert.equal(rows[0].line, 3);
  });
  it('parseTsFields interface: tipe + batasan opsional/null', () => {
    const code = 'export interface Root {\n  id: number;\n  nama?: string;\n  peran: string[];\n  terakhirLogin: null;\n}\n';
    const rows = parseTsFields(code, 'interface');
    assert.deepEqual(rows.map((r) => r.field), ['id', 'nama', 'peran', 'terakhirLogin']);
    assert.equal(rows[1].constraint, 'opsional');
    assert.equal(rows[3].constraint, 'null');
  });
  it('parseTsFields zod: tipe dasar + rantai batasan', () => {
    const code = 'export const RootSchema = z.object({\n  id: z.number().int(),\n  nama: z.string().min(1),\n  aktif: z.boolean(),\n  peran: z.array(z.string()).min(1),\n});\n';
    const rows = parseTsFields(code, 'zod');
    assert.deepEqual(rows.map((r) => [r.field, r.type, r.constraint]), [
      ['id', 'z.number()', '.int()'], ['nama', 'z.string()', '.min(1)'], ['aktif', 'z.boolean()', ''],
      ['peran', 'z.array(z.string())', '.min(1)'],
    ]);
  });
});

describe('sqlClauses (RETRO-4)', () => {
  it('mendeteksi klausa terformat + baris awalnya', () => {
    const sql = 'SELECT\n  u.id\nFROM pengguna u\nLEFT JOIN pesanan o ON o.user_id = u.id\nWHERE u.aktif = 1\nGROUP BY u.id\nHAVING COUNT(o.id) > 0\nORDER BY u.id\nLIMIT 10;';
    const clauses = sqlClauses(sql);
    assert.deepEqual(clauses.map((c) => c.name),
      ['SELECT', 'FROM', 'LEFT JOIN', 'WHERE', 'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT']);
    assert.equal(clauses[3].line, 4);
  });
  it('keyword di dalam string tidak jadi klausa', () => {
    const clauses = sqlClauses("SELECT 'where from' AS x\nFROM t");
    assert.deepEqual(clauses.map((c) => c.name), ['SELECT', 'FROM']);
  });
});
