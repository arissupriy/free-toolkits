import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAFTAR_EFEK, OPSI_BAWAAN, terapkanEfek, hexKeRgb } from '../src/lib/efek-gambar.ts';
const buat = (w, h, fn) => {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b] = fn(x, y); const i = (y * w + x) * 4;
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
  }
  return d;
};
test('10 efek terdaftar', () => { assert.equal(DAFTAR_EFEK.length, 10); });
test('duotone memetakan hitam ke warna gelap, putih ke terang', () => {
  const out = terapkanEfek('duotone', buat(2, 1, x => x ? [255, 255, 255] : [0, 0, 0]), 2, 1, OPSI_BAWAAN);
  assert.deepEqual([...out.slice(0, 3)], OPSI_BAWAAN.warnaGelap);
  assert.deepEqual([...out.slice(4, 7)], OPSI_BAWAAN.warnaTerang);
});
test('threshold dan posterize', () => {
  const t = terapkanEfek('threshold', buat(2, 1, x => x ? [200, 200, 200] : [50, 50, 50]), 2, 1, OPSI_BAWAAN);
  assert.equal(t[0], 0); assert.equal(t[4], 255);
  const p = terapkanEfek('posterize', buat(1, 1, () => [100, 100, 100]), 1, 1, { ...OPSI_BAWAAN, level: 5 });
  assert.equal(p[0], 128); // 100 terkuantisasi ke 2*63,75=127,5 -> 128
});
test('edge menyala di batas, sketch gelap di batas', () => {
  const img = buat(6, 6, x => x < 3 ? [0, 0, 0] : [255, 255, 255]);
  const e = terapkanEfek('edge', img, 6, 6, OPSI_BAWAAN);
  const s = terapkanEfek('sketch', img, 6, 6, OPSI_BAWAAN);
  const tengah = (3 * 6 + 2) * 4, jauh = (3 * 6 + 0) * 4;
  assert.ok(e[tengah] > 200); assert.ok(e[jauh] < 10);
  assert.ok(s[tengah] < 60); assert.ok(s[jauh] > 240);
});
test('grain ber-seed deterministik, intensitas 0 = asli', () => {
  const img = buat(8, 8, () => [128, 128, 128]);
  const a = terapkanEfek('grain', img, 8, 8, OPSI_BAWAAN);
  const b = terapkanEfek('grain', img, 8, 8, OPSI_BAWAAN);
  assert.deepEqual([...a], [...b]);
  const nol = terapkanEfek('duotone', img, 8, 8, { ...OPSI_BAWAAN, intensitas: 0 });
  assert.deepEqual([...nol], [...img]);
});
test('halftone gelap = titik besar, vignette sudut lebih gelap', () => {
  const gelap = terapkanEfek('halftone', buat(20, 20, () => [0, 0, 0]), 20, 20, OPSI_BAWAAN);
  const terang = terapkanEfek('halftone', buat(20, 20, () => [255, 255, 255]), 20, 20, OPSI_BAWAAN);
  const rerata = d => d.reduce((a, v, i) => i % 4 === 0 ? a + v : a, 0);
  assert.ok(rerata(gelap) < rerata(terang));
  const v = terapkanEfek('vignette', buat(21, 21, () => [200, 200, 200]), 21, 21, OPSI_BAWAAN);
  assert.ok(v[0] < v[(10 * 21 + 10) * 4]);
  assert.deepEqual(hexKeRgb('#ff8000'), [255, 128, 0]);
});
