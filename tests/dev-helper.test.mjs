import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pesanCommit, namaBranch, cariMime, POLA_REGEX, jsonKeSqlInsert, csvKeSqlInsert, daftarKeInClause, bagiSubnet, kembangkanIpv6, ringkasIpv6, parseQuery, bangunQuery, kodeRequest } from '../src/lib/dev-helper.ts';

test('commit + branch', () => {
  assert.equal(pesanCommit('feat', 'Playground', 'Tambah panel konsol.'), 'feat(playground): tambah panel konsol');
  assert.equal(pesanCommit('fix', '', 'perbaiki overflow', true), 'fix!: perbaiki overflow');
  assert.equal(namaBranch('feat', 'Tambah Panel Konsol!', 'FTK-12'), 'feature/ftk-12-tambah-panel-konsol');
});
test('MIME cari ekstensi & tipe', () => {
  assert.deepEqual(cariMime('.png'), [['png', 'image/png']]);
  assert.ok(cariMime('image/').length >= 8);
  assert.equal(cariMime('tidakada').length, 0);
});
test('pola regex cocok contohnya sendiri', () => {
  for (const p of POLA_REGEX) assert.ok(new RegExp(p.pola, 'i').test(p.contoh), p.nama);
});
test('SQL insert JSON/CSV + IN clause, kutip di-escape', () => {
  const sql = jsonKeSqlInsert('[{"nama":"O\'Brien","umur":30},{"nama":"Ani","umur":null,"kota":"Yogya"}]', 'pengguna');
  assert.ok(sql.includes("INSERT INTO pengguna (nama, umur, kota)"));
  assert.ok(sql.includes("'O''Brien', 30, NULL"));
  assert.ok(csvKeSqlInsert('Nama,Stok\nKopi,12', 'produk').includes("('Kopi', 12)"));
  assert.equal(daftarKeInClause('1\n2\ntiga'), "IN (1, 2, 'tiga')");
});
test('subnet splitter /24 -> /26', () => {
  const s = bagiSubnet('192.168.1.0/24', 26);
  assert.equal(s.length, 4);
  assert.equal(s[1].cidr, '192.168.1.64/26');
  assert.equal(s[1].broadcast, '192.168.1.127');
  assert.equal(s[1].jumlahHost, 62);
  assert.throws(() => bagiSubnet('192.168.1.0/24', 20));
});
test('IPv6 kembang + ringkas + mapped', () => {
  assert.equal(kembangkanIpv6('2001:db8::1'), '2001:0db8:0000:0000:0000:0000:0000:0001');
  assert.equal(ringkasIpv6('2001:0db8:0000:0000:0000:ff00:0042:8329'), '2001:db8::ff00:42:8329');
  assert.equal(ringkasIpv6('::ffff:192.168.0.1'), '::ffff:c0a8:1');
  assert.equal(kembangkanIpv6('bukan ip'), null);
});
test('query parse/bangun + kode request 4 gaya', () => {
  assert.deepEqual(parseQuery('https://x.id/cari?q=kopi+pahit&hal=2'), [['q', 'kopi pahit'], ['hal', '2']]);
  assert.equal(bangunQuery([['q', 'a b'], ['', 'x']]), 'q=a+b');
  const o = { metode: 'POST', url: 'https://api.contoh.id/items', header: [['Content-Type', 'application/json']], body: '{"nama":"Kopi"}' };
  assert.ok(kodeRequest(o, 'fetch').includes("method: 'POST'"));
  assert.ok(kodeRequest(o, 'axios').includes('axios({'));
  assert.ok(kodeRequest(o, 'curl').includes("curl -X POST"));
  assert.ok(kodeRequest(o, 'httpie').includes('http POST'));
});
