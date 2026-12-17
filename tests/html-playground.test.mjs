import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bangunDokumen, amankanPenutup, kodeKeHash, hashKeKode, PRESET } from '../src/lib/html-playground.ts';

test('dokumen: css di head, html di body, shim sebelum js pengguna', () => {
  const d = bangunDokumen({ html: '<p>hai</p>', css: 'p{color:red}', js: 'console.log(1)' });
  assert.ok(d.indexOf('p{color:red}') < d.indexOf('<p>hai</p>'));
  assert.ok(d.indexOf('ftk-playground') < d.indexOf('console.log(1)'));
});
test('penutup script/style di kode pengguna diamankan', () => {
  assert.equal(amankanPenutup('a</script>b', 'script'), 'a<\\/script>b');
  const d = bangunDokumen({ html: '', css: 'x{}</style>', js: 's="</script>"' });
  assert.equal(d.match(/<\/script>/g).length, 2); // shim + js saja
  assert.equal(d.match(/<\/style>/g).length, 1);
});
test('hash berbagi bolak-balik incl. unicode, hash rusak null', () => {
  const kode = { html: '<p>héllo 🌏</p>', css: 'a{}', js: 'let π=3' };
  assert.deepEqual(hashKeKode(kodeKeHash(kode)), kode);
  assert.equal(hashKeKode('!!!bukan-base64!!!'), null);
  assert.equal(hashKeKode(''), null);
});
test('preset lengkap tiga panel', () => {
  assert.ok(PRESET.length >= 4);
  for (const p of PRESET) assert.ok(p.html && p.css && p.js && p.nama);
});
