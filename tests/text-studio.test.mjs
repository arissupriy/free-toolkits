import { test } from 'node:test';
import assert from 'node:assert/strict';
import { operasiBaris, ekstrak, kataBerulang, frasaBerulang, visualWhitespace, smartQuotes, luruskanQuotes, statistikTeks } from '../src/lib/text-studio.ts';

test('operasi baris: urut numerik, unik, acak deterministik', () => {
  assert.equal(operasiBaris('item10\nitem2\nitem1', 'urut-az'), 'item1\nitem2\nitem10');
  assert.equal(operasiBaris('a\nb\na', 'unik'), 'a\nb');
  assert.equal(operasiBaris('a\n\n b \n', 'hapus-kosong'), 'a\n b ');
  const acak = operasiBaris('1\n2\n3\n4', 'acak', () => 0);
  assert.deepEqual(acak.split('\n').sort(), ['1', '2', '3', '4']);
  assert.equal(operasiBaris('a\nb', 'balik'), 'b\na');
});
test('ekstrak hashtag/mention/telepon ID/angka/url unik', () => {
  const e = ekstrak('Halo @aris! #promo #promo hubungi 0812-3456-7890 atau +62 813 1111 2222, diskon 50% di https://arc.ai.id/x');
  assert.deepEqual(e.hashtag, ['#promo']);
  assert.deepEqual(e.mention, ['@aris']);
  assert.equal(e.telepon.length, 2);
  assert.ok(e.angka.includes('50%'));
  assert.deepEqual(e.url, ['https://arc.ai.id/x']);
});
test('kata & frasa berulang', () => {
  assert.deepEqual(kataBerulang('kucing makan ikan kucing tidur kucing')[0], { item: 'kucing', jumlah: 3 });
  assert.ok(frasaBerulang('nasi goreng enak nasi goreng enak', 2).some((f) => f.item === 'nasi goreng' && f.jumlah === 2));
});
test('whitespace visual + smart quotes bolak-balik', () => {
  assert.equal(visualWhitespace('a b\tc\nd'), 'a·b→   c¶\nd¶');
  const s = smartQuotes('"Halo," kata dia. Ini \'penting\'... jam 9 - 10 -- selesai');
  assert.ok(s.includes('“Halo,”') && s.includes('‘penting’') && s.includes('…') && s.includes('9–10') && s.includes('—'));
  assert.ok(luruskanQuotes(s).includes('"Halo,"'));
});
test('statistik teks', () => {
  const st = statistikTeks('Satu dua tiga. Empat lima!\n\nParagraf baru di sini.');
  assert.equal(st.kata, 9); assert.equal(st.paragraf, 2); assert.ok(st.kalimat >= 2);
});
