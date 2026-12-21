// i18n bertahap Part 1: overlay EN valid & lengkap, sitemap alternate,
// dan tidak ada kebocoran Bahasa Indonesia pada halaman EN hasil build.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const enDir = join(root, 'src/content/tools-en');
const enSlugs = readdirSync(enDir).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''));

test('overlay EN: slug ada di registry, field wajib lengkap', () => {
  assert.ok(enSlugs.length >= 18, `overlay EN ${enSlugs.length}`);
  for (const slug of enSlugs) {
    const src = JSON.parse(readFileSync(join(root, `src/content/tools/${slug}.json`), 'utf8'));
    const en = JSON.parse(readFileSync(join(enDir, `${slug}.json`), 'utf8'));
    for (const k of ['title', 'description', 'keywords', 'faq', 'howTo']) {
      assert.ok(en[k], `${slug}: ${k} kosong`);
    }
    assert.equal(en.faq.length, src.faq?.length ?? 0, `${slug}: jumlah FAQ beda dari sumber`);
    assert.equal(en.howTo.length, src.howTo?.length ?? 0, `${slug}: jumlah howTo beda dari sumber`);
    if (src.image?.fields?.length) {
      for (const f of src.image.fields) assert.ok(en.fieldLabels?.[f.name], `${slug}: fieldLabels.${f.name} hilang`);
    }
    if (src.pdf) assert.ok(en.dropLabel, `${slug}: dropLabel hilang`);
  }
});

test('sitemap: URL EN + alternate hreflang pasangan', () => {
  const xml = readFileSync(join(root, 'public/sitemap.xml'), 'utf8');
  for (const slug of enSlugs) {
    assert.ok(xml.includes(`<loc>https://arc.ai.id/en/tools/${slug}/</loc>`), `sitemap EN ${slug}`);
    assert.ok(xml.includes(`hreflang="en" href="https://arc.ai.id/en/tools/${slug}/"`), `alternate EN ${slug}`);
    assert.ok(xml.includes(`hreflang="id" href="https://arc.ai.id/tools/${slug}/"`), `alternate ID ${slug}`);
  }
  assert.ok(xml.includes('<loc>https://arc.ai.id/en/</loc>'));
  assert.ok(xml.includes('hreflang="x-default"'));
});

// Kata Indonesia yang tidak boleh muncul sebagai teks terlihat di EN.
// (Nama kategori/dataset resmi dikecualikan lewat daftar ini yang sempit.)
const LEAK = /\b(Beranda|Kategori|Tentang tool|Cara pakai|Pertanyaan yang sering|Alat Terkait|diunggah|berkas|unggah|Pilih berkas|Jatuhkan|Disematkan|Baru Dipakai|Pustaka Kamu|Jelajahi|Lokal di perangkatmu|Semua Tool|Halaman informasi|Terakhir diperbarui|Kembali|Proses selesai)\b/;

test('dist EN: lang=en, canonical self, hreflang, tanpa kebocoran ID', () => {
  const distEn = join(root, 'dist/en');
  if (!existsSync(distEn)) return; // suite tanpa build: lewati
  const pages = ['index.html', 'tools/index.html', 'about/index.html',
    ...enSlugs.map((s) => `tools/${s}/index.html`)];
  for (const rel of pages) {
    const html = readFileSync(join(distEn, rel), 'utf8');
    assert.ok(html.includes('<html lang="en"'), `${rel}: lang`);
    assert.ok(html.includes(`rel="canonical" href="https://arc.ai.id/en/${rel.replace('index.html', '')}"`), `${rel}: canonical`);
    assert.ok(html.includes('hreflang="id"') && html.includes('hreflang="en"') && html.includes('hreflang="x-default"'), `${rel}: hreflang`);
    const text = html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/\sdata-[a-z0-9-]+="[^"]*"/g, '').replace(/<style[\s\S]*?<\/style>/g, ' ');
    const leak = text.match(LEAK);
    assert.equal(leak, null, `${rel}: kebocoran "${leak?.[0]}"`);
  }
});
