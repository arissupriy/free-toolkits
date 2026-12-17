// Tes Fancy Text Generator: gaya Unicode + restorer ke teks polos.
// Jalankan: node --test tests/fancy-text.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FANCY_STYLES, gayaById, kePolos, balikUrutan, hitungKarakter, ORNAMEN } from '../src/lib/fancy-text.ts';

test('minimal 24 gaya, id unik', () => {
  assert.ok(FANCY_STYLES.length >= 24, String(FANCY_STYLES.length));
  assert.equal(new Set(FANCY_STYLES.map((s) => s.id)).size, FANCY_STYLES.length);
});

test('bold/italic/monospace/fullwidth persis', () => {
  assert.equal(gayaById('bold').ubah('Abz09'), '𝐀𝐛𝐳𝟎𝟗');
  assert.equal(gayaById('italic').ubah('hH'), 'ℎ𝐻');
  assert.equal(gayaById('monospace').ubah('Az9'), '𝙰𝚣𝟿');
  assert.equal(gayaById('fullwidth').ubah('Az 9!'), 'Ａｚ　９！');
});

test('pengecualian letterlike: script/fraktur/double-struck', () => {
  assert.equal(gayaById('script').ubah('BEFHILMRego'), 'ℬℰℱℋℐℒℳℛℯℊℴ');
  assert.equal(gayaById('fraktur').ubah('CHIRZ'), 'ℭℌℑℜℨ');
  assert.equal(gayaById('double-struck').ubah('CHNPQRZ'), 'ℂℍℕℙℚℝℤ');
});

test('circled/squared/small-caps', () => {
  assert.equal(gayaById('circled').ubah('Aa10'), 'Ⓐⓐ①⓪');
  assert.equal(gayaById('squared').ubah('aB'), '🄰🄱');
  assert.equal(gayaById('small-caps').ubah('Halo'), 'ʜᴀʟᴏ');
});

test('karakter di luar peta dibiarkan (aksen, emoji, tanda baca)', () => {
  assert.equal(gayaById('bold').ubah('é 🎉!'), 'é 🎉!');
});

test('upside-down membalik urutan + bentuk', () => {
  assert.equal(gayaById('upside-down').ubah('Halo'), 'olɐH');
});

test('combining: coret dan garis bawah, spasi bersih', () => {
  assert.equal(gayaById('strikethrough').ubah('ab c'), 'a̶b̶ c̶');
  assert.equal(gayaById('underline').ubah('ab'), 'a̲b̲');
});

test('restorer: round-trip gaya utama kembali polos', () => {
  const asal = 'Halo Dunia 123';
  for (const id of ['bold', 'italic', 'script', 'fraktur', 'double-struck', 'sans-bold', 'monospace', 'fullwidth', 'circled', 'strikethrough', 'underline']) {
    const fancy = gayaById(id).ubah(asal);
    assert.equal(kePolos(fancy).teks, asal, id);
  }
});

test('restorer: small-caps kehilangan kapital (inheren, jujur)', () => {
  assert.equal(kePolos(gayaById('small-caps').ubah('Halo')).teks, 'halo');
});

test('restorer: teks polos tidak berubah, dikenali 0', () => {
  const r = kePolos('Halo biasa saja.');
  assert.equal(r.teks, 'Halo biasa saja.');
  assert.equal(r.dikenali, 0);
});

test('restorer: campuran fancy + polos + emoji', () => {
  const r = kePolos('𝐇𝐚𝐥𝐨 🎉 𝓭𝓾𝓷𝓲𝓪');
  assert.equal(r.teks, 'Halo 🎉 dunia');
  assert.ok(r.dikenali >= 9);
});

test('balikUrutan untuk gaya terbalik', () => {
  const fancy = gayaById('upside-down').ubah('Halo');
  assert.equal(balikUrutan(kePolos(fancy).teks), 'Halo');
});

test('hitungKarakter: grafem emoji keluarga = 1', () => {
  const r = hitungKarakter('a👨‍👩‍👧 b');
  assert.equal(r.grafem, 4);
  assert.equal(r.kata, 2);
  assert.ok(r.codePoint > r.grafem);
});

test('ornamen punya pasangan kiri/kanan', () => {
  assert.ok(ORNAMEN.length >= 4);
  for (const o of ORNAMEN) assert.equal(typeof o.kiri, 'string');
});
