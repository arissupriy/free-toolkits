// Tes URL Cleaner & UTM Builder (Wave C1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aturanPelacak, bersihkanUrl, bersihkanMassal, bangunUtm } from '../src/lib/url-cleaner.ts';

test('aturan pelacak: awalan dan persis, peka huruf tidak', () => {
  assert.equal(aturanPelacak('utm_source').pola, 'utm_*');
  assert.equal(aturanPelacak('FBCLID').pola, 'fbclid');
  assert.equal(aturanPelacak('mc_eid').pola, 'mc_*');
  assert.equal(aturanPelacak('q'), null);
  assert.equal(aturanPelacak('refx'), null); // ref persis saja
});

test('bersihkan membuang pelacak, mempertahankan sisanya + urutan', () => {
  const r = bersihkanUrl('https://contoh.id/artikel?id=7&utm_source=ig&fbclid=abc&halaman=2#komentar');
  assert.equal(r.bersih, 'https://contoh.id/artikel?id=7&halaman=2#komentar');
  assert.deepEqual(r.dibuang.map((p) => p.nama), ['utm_source', 'fbclid']);
});

test('toggle pertahankan menyelamatkan parameter pelacak', () => {
  const r = bersihkanUrl('https://a.id/?utm_source=ig&gclid=x', new Set(['utm_source']));
  assert.equal(r.bersih, 'https://a.id/?utm_source=ig');
  assert.equal(r.dibuang.length, 1);
});

test('tanpa skema ditambah https; rusak melempar', () => {
  const r = bersihkanUrl('contoh.id/p?utm_medium=cpc');
  assert.equal(r.bersih, 'https://contoh.id/p');
  assert.equal(r.ditambahSkema, true);
  assert.throws(() => bersihkanUrl('   '), /kosong/);
});

test('massal: baris rusak dilaporkan, yang lain jalan', () => {
  const r = bersihkanMassal([
    'https://a.id/?utm_source=x&id=1',
    '',
    'https://b.id/bersih',
  ].join('\n'));
  assert.equal(r.berhasil, 2);
  assert.equal(r.totalDibuang, 1);
  assert.equal(r.baris[0].bersih, 'https://a.id/?id=1');
});

test('UTM builder: rapi, ganti utm lama, wajib source/medium/campaign', () => {
  const u = bangunUtm({
    url: 'https://toko.id/promo?utm_source=lama&ref=nav',
    source: 'Instagram', medium: 'Social Organic', campaign: 'Lebaran Sale 2026',
    content: 'Banner Atas',
  });
  const parsed = new URL(u);
  assert.equal(parsed.searchParams.get('utm_source'), 'instagram');
  assert.equal(parsed.searchParams.get('utm_medium'), 'social_organic');
  assert.equal(parsed.searchParams.get('utm_campaign'), 'lebaran_sale_2026');
  assert.equal(parsed.searchParams.get('utm_content'), 'banner_atas');
  assert.equal(parsed.searchParams.get('ref'), 'nav');
  assert.throws(() => bangunUtm({ url: 'https://a.id', source: '', medium: 'cpc', campaign: 'x' }),
    /utm_source wajib/);
});
