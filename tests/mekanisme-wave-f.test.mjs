// Tes mekanisme situs Gelombang F chunk 4 (2026-12-19): Pusat Privasi,
// llms-full.txt, aksi cepat beranda, tabel perbandingan kategori, prioritas
// hero. Angka selalu diturunkan dari registry (helpers/aritmetika).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { jumlahTool, jumlahKategori, sitemapDiharapkan, distAda } from './helpers/aritmetika.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(root, 'dist');
const site = readFileSync(join(root, 'src/lib/site.ts'), 'utf8')
  .match(/export const SITE = '([^']+)'/)?.[1];
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));

test('Pusat Privasi: halaman dist + sitemap + tautan footer/beranda/privasi', { skip: !distAda() }, () => {
  assert.ok(existsSync(join(DIST, 'pusat-privasi/index.html')), 'dist/pusat-privasi harus ada');
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  assert.ok(sitemap.includes(`${site}/pusat-privasi/`), 'pusat-privasi harus di sitemap');
  assert.equal([...sitemap.matchAll(/<loc>/g)].length, sitemapDiharapkan(), 'aritmetika sitemap dinamis');
  const home = readFileSync(join(DIST, 'index.html'), 'utf8');
  assert.ok(home.includes('href="/pusat-privasi/"'), 'beranda harus menaut Pusat Privasi');
  const privasi = readFileSync(join(DIST, 'privasi/index.html'), 'utf8');
  assert.ok(privasi.includes('href="/pusat-privasi/"'), 'Privasi harus menaut Pusat Privasi');
  const pp = readFileSync(join(DIST, 'pusat-privasi/index.html'), 'utf8');
  assert.ok(pp.includes(`${jumlahTool()} tool`), 'angka tool Pusat Privasi dinamis dari registry');
  assert.ok(pp.includes(`${jumlahKategori()} kategori`), 'angka kategori Pusat Privasi dinamis');
  assert.ok(pp.includes('Hapus semua data lokal'), 'tombol hapus semua harus ada');
  assert.ok(pp.includes("connect-src"), 'pernyataan CSP harus dinyatakan');
});

test('llms-full.txt di dist: semua tool, llms.txt menunjuk ke sana', { skip: !distAda() }, () => {
  const full = readFileSync(join(DIST, 'llms-full.txt'), 'utf8');
  const short = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  const links = [...full.matchAll(/^- \[(.+)\]\((https:\/\/[^\s)]+)\):/gm)]
    .filter((m) => /\/tools\/[^/]+\/$/.test(m[2])); // /tools/ mega-indeks bukan tool
  assert.equal(links.length, jumlahTool(), 'llms-full memuat semua tool');
  assert.ok(short.includes(`${site}/llms-full.txt`), 'llms.txt menunjuk llms-full.txt');
  assert.ok(full.length > short.length, 'llms-full lebih panjang dari llms');
});

test('beranda: 12 aksi cepat statis, nol referensi .wasm', { skip: !distAda() }, () => {
  const home = readFileSync(join(DIST, 'index.html'), 'utf8');
  assert.ok(home.includes('Mau ngapain?'), 'seksi aksi cepat harus ada');
  assert.equal([...home.matchAll(/class="qa-chip"/g)].length, 12, 'tepat 12 aksi cepat');
  assert.ok(!/\.wasm|wasm_exec/.test(home), 'beranda tetap nol wasm');
});

test('kategori: tabel perbandingan berlabel+bertanggal di setiap halaman kategori', { skip: !distAda() }, () => {
  const cats = readdirSync(join(DIST, 'kategori'));
  assert.equal(cats.length, jumlahKategori(), 'jumlah halaman kategori = registry');
  for (const c of cats) {
    const html = readFileSync(join(DIST, 'kategori', c, 'index.html'), 'utf8');
    assert.ok(html.includes('Dibanding layanan berbasis unggah'), `${c}: tabel perbandingan hilang`);
    assert.ok(html.includes('19 Desember 2026'), `${c}: label tanggal hilang`);
    assert.ok(html.includes('Layanan unggah (umum)'), `${c}: label kolom umum hilang`);
  }
});

test('sitemap dist: prioritas hero 0.9 mengikuti flag registry', { skip: !distAda() }, () => {
  const xml = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const heroes = registry.filter((t) => t.hero);
  assert.ok(heroes.length >= 9, 'hero tidak boleh menyusut diam-diam');
  // +1 mega-indeks ID; EN: mega-indeks EN + hero yang sudah punya overlay EN.
  const enSlugs = new Set(readdirSync(join(root, 'src/content/tools-en'))
    .filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')));
  const enHeroes = heroes.filter((t) => enSlugs.has(t.slug)).length;
  assert.equal([...xml.matchAll(/<priority>0\.9<\/priority>/g)].length,
    heroes.length + 1 + enHeroes + 1,
    'jumlah prioritas 0.9 = hero ID + mega ID + hero EN + mega EN');
});
